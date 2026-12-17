// Leitura de CVs antigos SEM IA: tem de organizar bem e NUNCA inventar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { lerCV, diagnosticar, analisar, textoDoPdf } from '../public/importar.js';
import { compilarCV, calcularFaltam, sequencia } from '../public/assistente.js';

const ler = (f) => readFileSync(new URL(`./cvs/${f}`, import.meta.url), 'utf8');
// (linhas com letras espaçadas, "P A U L O", contam como a palavra "PAULO": é o mesmo texto)
const norma = (t) => String(t).replace(/\u0363/g, 'ª').replace(/◦/g, 'º').split('\n').map((l) => (/^(?:\p{L}\s){2,}\p{L}$/u.test(l.trim()) ? l.replace(/\s/g, '') : l)).join('\n')
  .replace(/[\uE000-\uF8FF]/g, '') // símbolos privados da letra do PDF (não são texto)
  .replace(/\s+@/g, '@') // e-mail partido em duas linhas ("nome051" / "@gmail.com") é o mesmo e-mail
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Todos os textos que o leitor tirou do CV (os que vêm das palavras da pessoa). */
function textosTirados(R) {
  const v = [R.nome, R.telefone, R.email, R.cidade, R.nascimento, R.nacionalidade, R.estadoCivil, R.objetivo, R.perfilImportado, R.curso, R.escola];
  for (const e of R.exps || []) v.push(e.cargo, e.empresa, e.inicio, e.fim, ...(e.tarefas || []));
  v.push(...(R.competencias || []), ...(R.linguas || []), ...(R.cursos || []));
  for (const r of R.refs || []) v.push(r.nome, r.cargo, r.contacto);
  for (const f of R.formacoesExtra || []) v.push(f.instituicao, f.fim);
  return v.filter((x) => x && x !== 'Atual' && x !== 'A frequentar');
}

test('importar: NADA é inventado — tudo o que foi encontrado existe no CV original (todos os CVs de teste, em 12 formatos)', () => {
  for (const f of readdirSync(new URL('./cvs/', import.meta.url))) {
    const texto = ler(f);
    const { R } = lerCV(texto);
    for (const t of textosTirados(R)) {
      // (pontuação e espaços não contam: "ex; Trabalhadores" → "ex-Trabalhadores", "deGestão" → "de Gestão" é o mesmo texto;
      //  um curso "Curso X (2024)" é a linha "2024: Curso X" com o ano no fim; dois telefones vêm juntos com " / ";
      //  o cargo e a empresa de uma referência, em linhas próprias, vêm juntos com " · ")
      const so = (x) => norma(x).replace(/[^\p{L}\p{N}]/gu, '');
      for (const parte of String(t).split(/ \/ | · |\s\((?=(?:19|20)\d{2}\)$)/)) assert.ok(so(texto).includes(so(parte)), `${f}: "${parte}" não está no CV original`);
    }
  }
});

test('importar: CV em "rótulo: valor" (comum em Moçambique)', () => {
  const { R } = lerCV(ler('cv1-chave-valor.txt'));
  assert.equal(R.nome, 'Joaquim Armando Cossa');
  assert.equal(R.telefone, '+258 84 765 4321');
  assert.equal(R.nascimento, '14/05/1994');
  assert.equal(R.estadoCivil, 'Solteiro');
  assert.equal(R.exps.length, 2);
  assert.equal(R.exps[0].cargo, 'Assistente de Contabilidade', 'a experiência mais recente primeiro');
  assert.equal(R.exps[0].atual, 'Sim');
  assert.equal(R.exps[1].empresa, 'Supermercado Central, Lda');
  assert.equal(R.nivel, 'Curso técnico médio');
  assert.equal(R.curso, 'Contabilidade');
  assert.equal(R.formacoesExtra[0].curso, '12.ª classe (Ciências)', 'a outra formação não se perde');
  assert.equal(R.refs[0].contacto, '84 222 3333');
  assert.equal(R.area, 'financas');
});

test('importar: CV com títulos e balas', () => {
  const { R } = lerCV(ler('cv2-livre.txt'));
  assert.equal(R.nome, 'Maria Fernanda Sitoe');
  assert.equal(R.objetivo, 'Enfermeira Geral');
  assert.equal(R.exps[0].empresa, 'Hospital Central da Beira');
  assert.deepEqual(R.exps[0].tarefas, ['Cuidados a doentes internados', 'Administração de medicamentos e vacinas']);
  assert.equal(R.temRef, 'Disponíveis mediante solicitação');
  assert.equal(R.area, 'educacao_saude');
  assert.match(R.perfilImportado, /^Enfermeira com 6 anos/);
  // o perfil importado (palavras da própria pessoa) é o que vai para o CV
  assert.match(compilarCV(R).perfil, /^Enfermeira com 6 anos/);
});

test('importar: CV desarrumado, escrito em frases', () => {
  const { R } = lerCV(ler('cv3-desarrumado.txt'));
  assert.equal(R.nome, 'Carlos Manuel');
  assert.equal(R.cidade, 'Matola');
  assert.equal(R.exps.length, 2);
  assert.equal(R.exps[1].empresa, 'Transportes Unidos');
  assert.equal(R.exps[1].fim, '2020');
  assert.equal(R.exps[0].atual, 'Sim', '"desde 2021" = ainda trabalha lá');
  assert.equal(R.nivel, '10.ª classe');
  assert.equal(R.carta, 'Pesados');
});

test('importar: CV tipo Word (datas por cima, secções em maiúsculas)', () => {
  const { R } = lerCV(ler('cv4-word.txt'));
  assert.equal(R.exps[0].cargo, 'Assistente Administrativa');
  assert.equal(R.exps[0].empresa, 'Banco Exemplo');
  assert.equal(R.exps[0].inicio, '2021');
  assert.equal(R.exps[1].empresa, 'Hotel Girassol');
  assert.deepEqual(R.competencias, ['Word', 'Excel', 'PowerPoint', 'Internet']);
  assert.equal(R.ingles, 'Avançado');
  assert.deepEqual(R.linguas, ['Macua']);
  assert.equal(R.cursos.length, 2);
});

test('importar: cada resposta encontrada fica marcada para a pessoa confirmar', () => {
  const { R } = lerCV(ler('cv2-livre.txt'));
  for (const k of ['nome', 'telefone', 'email', 'cidade', 'cargo0', 'empresa0', 'periodo0', 'tarefas0', 'nivel', 'competencias']) {
    assert.ok(R._import.includes(k), `falta marcar ${k}`);
  }
  assert.ok(!R._import.includes('genero'), 'o que não está no CV não é marcado (é perguntado)');
});

test('diagnóstico sem IA: só factos (o que tem e o que falta) e uma nota', () => {
  const t3 = ler('cv3-desarrumado.txt');
  const d3 = diagnosticar(t3, lerCV(t3).R);
  assert.ok(d3.falta.some((x) => /E-mail/.test(x)));
  assert.ok(d3.falta.some((x) => /Perfil/.test(x)));
  assert.ok(d3.nota < 8);
  const t2 = ler('cv2-livre.txt');
  const d2 = diagnosticar(t2, lerCV(t2).R);
  assert.ok(d2.nota >= 8);
  assert.ok(d2.encontrado.includes('Perfil profissional'));
  // tarefas sem verbo de ação → sugestão (não é inventar: é uma regra de escrita)
  assert.ok(d2.melhorar.some((x) => /verbo de ação/.test(x)));
});

test('análise 0–100: nota real, por categorias, e o "depois" só sobe pelo que o modelo resolve', () => {
  const notas = {};
  for (const f of readdirSync(new URL('./cvs/', import.meta.url))) {
    const texto = ler(f);
    const { R } = lerCV(texto);
    const a = analisar(texto, R);
    const d = analisar(texto, R, { depois: true });
    notas[f] = a.nota;
    assert.ok(a.nota >= 0 && a.nota <= 100, f);
    assert.ok(d.nota >= a.nota, `${f}: depois (${d.nota}) nunca abaixo do antes (${a.nota})`);
    assert.equal(a.verificacoes, a.categorias.reduce((s, c) => s + c.itens.length, 0), 'o número de verificações mostrado é o real');
    // no "depois", só mudam os pontos que o modelo resolve; o conteúdo em falta continua em falta
    const antes = a.categorias.flatMap((c) => c.itens);
    d.categorias.flatMap((c) => c.itens).forEach((x, i) => {
      if (!x.organiza) assert.equal(x.ok, antes[i].ok, `${f}: "${x.texto}" não pode mudar sem a pessoa o completar`);
    });
  }
  assert.ok(notas['cv2-livre.txt'] > notas['cv3-desarrumado.txt'], 'um CV completo tem nota maior do que um desarrumado');
  // o CV desarrumado: falta e-mail e perfil, e isso aparece
  const t3 = ler('cv3-desarrumado.txt');
  const itens3 = analisar(t3, lerCV(t3).R).categorias.flatMap((c) => c.itens);
  assert.ok(itens3.some((x) => !x.ok && /e-mail/i.test(x.texto)));
  assert.ok(itens3.some((x) => !x.ok && /perfil/i.test(x.texto)));
  assert.equal(itens3.filter((x) => /perfil/i.test(x.texto)).length, 1, 'sem perfil: penaliza uma vez, não duas');
});

test('análise: experiência listada da mais antiga para a mais recente é detetada e resolvida pelo modelo', () => {
  const texto = 'Rui Tembe\n84 123 4567\nEXPERIÊNCIA\n2015 - 2017 Vendedor, Loja A\n- Atendi clientes\n2018 - Atual Caixa, Loja B\n- Registei vendas\nFORMAÇÃO\n12.ª classe, Escola Secundária X, 2014';
  const { R } = lerCV(texto);
  const item = (a) => a.categorias.flatMap((c) => c.itens).find((x) => /recente|antiga/.test(x.texto));
  assert.equal(item(analisar(texto, R)).ok, false);
  assert.equal(item(analisar(texto, R, { depois: true })).ok, true);
});

test('análise: o mesmo CV dá SEMPRE a mesma nota e os mesmos pontos (sem sorte, sem IA)', () => {
  for (const f of readdirSync(new URL('./cvs/', import.meta.url))) {
    const texto = ler(f);
    const a = JSON.stringify(analisar(texto, lerCV(texto).R));
    for (let i = 0; i < 5; i++) assert.equal(JSON.stringify(analisar(texto, lerCV(texto).R)), a, f);
  }
});

test('importar: CV de 2 colunas (Word/Canva) — nome a meio do texto, título com letras espaçadas', () => {
  const texto = ler('cv5-duas-colunas.txt');
  const { R } = lerCV(texto);
  assert.equal(R.nome, 'Joana Mabunda', 'o nome é encontrado mesmo com a barra lateral lida primeiro');
  assert.equal(R.objetivo, 'Gestora de Loja', 'o título vem do cargo, não das letras espaçadas');
  assert.equal(R.escola, 'Universidade Eduardo Mondlane', 'a escola sem o ano agarrado');
  assert.equal(R.anoForm, '2015');
  assert.equal(R.exps[0].empresa, 'Shoprite Maputo');
  assert.equal(R.exps[1].fim, '2020');
  assert.equal(R.formacoesExtra[0].curso, '12.ª classe', '"12.ª classe" (com ponto) não se perde');
  const a = analisar(texto, R);
  const falhas = a.categorias.flatMap((c) => c.itens).filter((x) => !x.ok).map((x) => x.texto);
  assert.ok(!falhas.some((x) => /formatos diferentes/.test(x)), '"Março 2020 – Presente" é um só formato');
  assert.ok(!falhas.some((x) => /Nome/.test(x)));
  assert.ok(a.nota >= 95, `um CV completo e bem feito tem nota alta (${a.nota})`);
  // o CV "depois" leva o nome verdadeiro (nunca "O teu nome")
  assert.equal(compilarCV(R).pessoal.nome, 'Joana Mabunda');
});

test('importar: competências em "Título" não são confundidas com o nome', () => {
  const { R } = lerCV('CONTACTOS\n84 123 4567\nCOMPETÊNCIAS\nMicrosoft Excel\nTrabalho em Equipa\nIDIOMAS\nPortuguês Nativo\nCarlos Alberto Nhantumbo\nPERFIL\nMotorista com 5 anos de experiência em transporte de mercadorias.');
  assert.equal(R.nome, 'Carlos Alberto Nhantumbo');
});

test('importar: níveis escritos de várias formas (12.ª, 12ª, 12a, 10.ª, 7ª classe)', () => {
  for (const [t, n] of [['12.ª classe', '12.ª classe'], ['12ª classe', '12.ª classe'], ['12a classe', '12.ª classe'], ['10.ª classe', '10.ª classe'], ['7ª classe', '7.ª classe']]) {
    assert.equal(lerCV(`Ana Maria\nFORMAÇÃO\n${t}, Escola Primária X`).R.nivel, n, t);
  }
});

test('melhorar: só pergunta o que falta no CV (ligado aos pontos negativos)', () => {
  const f3 = calcularFaltam(lerCV(ler('cv3-desarrumado.txt')).R);
  for (const k of ['email', 'fortes', 'competencias', 'genero']) assert.ok(f3.ids.includes(k), `cv3 devia perguntar ${k}`);
  for (const k of ['telefone', 'cidade', 'nivel', 'temExp']) assert.ok(!f3.ids.includes(k), `cv3 já tem ${k}: não pergunta`);
  assert.ok(f3.ids.includes('tarefas0'), 'o trabalho sem tarefas (Clínica São José) é perguntado');
  // um CV completo quase não tem perguntas
  const R5 = lerCV(ler('cv5-duas-colunas.txt')).R;
  const f5 = calcularFaltam(R5);
  assert.ok(f5.ids.length <= 2, `CV completo: poucas perguntas (${f5.ids.join(', ')})`);
  // CV sem experiência: pergunta tudo da experiência
  const f0 = calcularFaltam(lerCV('Ana Maria Cossa\n84 123 4567\nFORMAÇÃO\n12.ª classe, Escola X, 2020').R);
  assert.ok(f0.expTodas && f0.ids.includes('temExp'));
  // todas as perguntas pedidas existem na sequência (nada fica perdido)
  const R3 = lerCV(ler('cv3-desarrumado.txt')).R;
  const chaves = sequencia(R3).map((p) => `${p.id}${p.i ?? ''}`);
  for (const k of f3.ids.filter((k) => k !== 'curso')) assert.ok(chaves.includes(k), `${k} está na sequência`);
});

// Texto REAL tirado pelo site (pdf.js / mammoth) de CVs nos formatos mais comuns.
const FORMATOS = {
  'cv6-tabela.txt': { nome: 'Fátima Abdul Ussene', exps: [['Enfermeira', 'Hospital Central de Nampula', '2019', 'Sim'], ['Estagiária de Enfermagem', 'Centro de Saúde de Namicopo', '2018', 'Não']], nivel: 'Curso técnico médio', escola: 'Instituto de Ciências de Saúde de Nampula' },
  'cv7-europass.txt': { nome: 'Hélder Jorge Sitoe', exps: [['Técnico de Informática', 'Vodacom Moçambique', '2020', 'Sim'], ['Assistente de TI', 'Millennium BIM', '2017', 'Não']], nivel: 'Licenciatura', tarefas0: 2, ingles: 'Intermédio' },
  'cv8-canva.txt': { nome: 'Paulo Chauque', exps: [['Contabilista', 'Auditores Associados, Lda', '2021', 'Não'], ['Assistente de Contabilidade', 'Comercial Matola, SA', '2019', 'Não']], nivel: 'Licenciatura', tarefas0: 2, objetivo: 'Contabilista' },
  'cv9-word-simples.txt': { nome: 'Rosa Mário Tembe', exps: [['Recepcionista', 'Hotel Polana', '2020', 'Sim'], ['Caixa', 'Spar Maputo', '2018', 'Não']], nivel: '12.ª classe', tarefas0: 2 },
  'cv10-docx.txt': { nome: 'Celeste Armando Nhaca', exps: [['Vendedora', 'Mcel', '2021', 'Sim'], ['Promotora', 'Coca-Cola Sabco', '2019', 'Não']], nivel: 'Curso técnico médio', objetivo: 'Vendedora' },
  'cv11-longo.txt': { nome: 'António José Macuácua', exps: [['Gestor de Logística', 'Cornelder de Moçambique', '2020', 'Sim'], ['Supervisor de Armazém', 'CFM Beira', '2016', 'Não'], ['Fiel de Armazém', 'Mozal', '2013', 'Não'], ['Motorista', 'Transportes Lalgy', '2010', 'Não']], nivel: 'Licenciatura', tarefas0: 4 }, // (6 trabalhos: o mais recente fica com 4 tarefas)
};
for (const [f, esp] of Object.entries(FORMATOS)) {
  test(`formatos reais: ${f} — nome, cada trabalho (cargo, empresa, datas) e formação`, () => {
    const { R } = lerCV(ler(f));
    assert.equal(R.nome, esp.nome);
    assert.deepEqual(R.exps.map((e) => [e.cargo, e.empresa, e.inicio, e.atual]), esp.exps);
    assert.equal(R.nivel, esp.nivel);
    if (esp.escola) assert.equal(R.escola, esp.escola);
    if (esp.tarefas0) assert.equal(R.exps[0].tarefas.length, esp.tarefas0, 'tarefas sem bolinhas não viram cargos');
    if (esp.objetivo) assert.equal(R.objetivo, esp.objetivo);
    if (esp.ingles) assert.equal(R.ingles, esp.ingles);
    assert.ok(!/\d{2}\/\d{4}/.test(R.objetivo || ''), 'o objetivo nunca é uma data');
  });
}

test('competências: vírgulas dentro de parênteses não partem a competência', () => {
  assert.deepEqual(lerCV(ler('cv6-tabela.txt')).R.competencias, ['Informática na óptica do utilizador (Word, Excel)']);
});

// CV real enviado pelo dono (dados trocados por inventados): 2 colunas, títulos em letras espaçadas
// com pares colados ("DA D O S P E S S OA I S"), e-mail e nome partidos em 2 linhas, trabalho sem datas.
test('CV real de 2 colunas: títulos espaçados, e-mail e nome partidos, "Ensino Médio", referências com cargo', () => {
  const texto = ler('cv12-colunas-fora-de-ordem.txt');
  const { R } = lerCV(texto);
  assert.equal(R.nome, 'Dário Armindo Cossa');
  assert.equal(R.email, 'darioarmindocossa051@gmail.com');
  assert.equal(R.cidade, 'Bairro Ferroviário');
  assert.equal(R.nascimento, '03/02/1998');
  assert.equal(R.exps.length, 1, 'as tarefas sem bolinhas não viram trabalhos');
  assert.equal(R.exps[0].empresa, 'Café Central');
  assert.equal(R.exps[0].tarefas.length, 4);
  assert.equal(R.nivel, 'Ensino Médio', 'nível fora da lista: as palavras da pessoa');
  assert.deepEqual(R.cursos, ['Curso de Inglês', 'Curso de Informática', 'Curso de Marcenaria']);
  assert.equal(R.portugues, 'Fluente');
  assert.equal(R.ingles, undefined, '"Nível de curso" não é inventado como Básico: é perguntado');
  assert.deepEqual(R.refs.map((r) => [r.nome, r.cargo]), [['Joaquim Exemplo Mabote', 'Gerente'], ['Lúcia Exemplo Nhantumbo', 'Sub-gerente']]);
  assert.ok(R.competencias.length >= 7);
  // o "melhorar" pergunta exatamente o que falta
  const f = calcularFaltam(R);
  for (const k of ['periodo0', 'escola', 'anoForm', 'ingles']) assert.ok(f.ids.includes(k), `devia perguntar ${k}`);
  for (const k of ['email', 'telefone', 'cidade', 'nivel', 'competencias', 'fortes', 'tarefas0']) assert.ok(!f.ids.includes(k), `não devia perguntar ${k}`);
});

test('PDF: texto lido pela posição — barra lateral primeiro e tarefas no sítio certo, mesmo guardadas no fim', () => {
  // simula um PDF de 2 colunas cujo programa guardou as tarefas DEPOIS das referências
  const it = (s, x, y) => ({ str: s, transform: [1, 0, 0, 10, x, y], width: s.length * 5 });
  const itens = [
    it('CONTACTOS', 20, 800), it('84 000 1111', 20, 780), it('COMPETÊNCIAS', 20, 740), it('Vendas', 20, 720), it('Excel', 20, 700), it('Word', 20, 680), it('LÍNGUAS', 20, 640), it('Português', 20, 620),
    it('EXPERIÊNCIA', 220, 800), it('Vendedor', 220, 780), it('Loja X', 220, 765), it('REFERÊNCIAS', 220, 600), it('Ana Exemplo', 220, 585),
    it('Atendi clientes', 220, 750), it('Fechei o caixa', 220, 735), // guardadas no fim, mas estão por baixo de "Loja X"
  ];
  const linhas = textoDoPdf(itens, 595).split('\n');
  assert.deepEqual(linhas.slice(0, 3), ['CONTACTOS', '84 000 1111', 'COMPETÊNCIAS'], 'a barra lateral inteira primeiro');
  const i = linhas.indexOf('Loja X');
  assert.deepEqual(linhas.slice(i, i + 3), ['Loja X', 'Atendi clientes', 'Fechei o caixa'], 'as tarefas logo a seguir à empresa');
  // tabela (linhas alinhadas dos dois lados): continua linha a linha, com " | " entre colunas
  const tabela = [it('Nome:', 40, 800), it('Ana Exemplo', 250, 800), it('Telefone:', 40, 780), it('84 000 1111', 250, 780), it('Cidade:', 40, 760), it('Maputo', 250, 760),
    it('Estado:', 40, 740), it('Solteira', 250, 740), it('Área:', 40, 720), it('Vendas', 250, 720), it('Língua:', 40, 700), it('Português', 250, 700)];
  assert.equal(textoDoPdf(tabela, 595).split('\n')[0], 'Nome: | Ana Exemplo');
});

test('carateres de uso privado do PDF (ex.: um "(" desenhado com um símbolo próprio) não aparecem no CV', () => {
  const { R } = lerCV('Ana Maria Cossa\nEXPERIÊNCIA PROFISSIONAL\nEmpregado de Mesa \uE081Servente) | 4 anos\nCafé Exemplo');
  assert.equal(R.exps[0].cargo, 'Empregado de Mesa Servente');
  const it = (s, x) => ({ str: s, transform: [1, 0, 0, 10, x, 700], width: 40 });
  assert.equal(textoDoPdf([it('Cargo \uE081X)', 40)], 595), 'Cargo X)');
});

test('CV do Word sem datas (Moçambique): trabalhos em lista, tabela de línguas, Bacharelato e classes como estão escritos', () => {
  const texto = ler('cv13-docx-sem-datas.txt');
  const { R } = lerCV(texto);
  const cv = compilarCV(R);
  assert.equal(R.nome, 'Armando José Cossa');
  assert.equal(R.telefone, '841110000 / 821110000', 'os dois números da pessoa');
  assert.equal(R.nascimento, '12 de Março de 1965', 'data por extenso fica como está');
  assert.equal(R.bi, undefined, 'o BI não é importado (dado sensível)');
  // 7 trabalhos, um por linha, pela ordem da pessoa (sem datas não sabemos qual é o mais recente)
  assert.equal(cv.experiencias.length, 7);
  assert.deepEqual(cv.experiencias.map((e) => e.cargo), ['Professor', 'Coordenador do projecto de Assistência a ex-Trabalhadores Migrantes OTM/OIT', 'Monitor de cursos de Formação Sindical a nível nacional',
    'Facilitador de estudo colectivo da legislação', 'Facilitador de estudos colectivos das Posturas Municipais', 'Coordenador e monitor da área de formação', 'Chefe de Repartição de Recursos Humanos']);
  assert.equal(cv.experiencias[0].empresa, 'Escola Secundária da Polana');
  assert.deepEqual(cv.experiencias[0].tarefas, ['Em regime de contrato quatro anos']);
  assert.equal(cv.experiencias[3].empresa, 'Conselho Municipal do Maputo, Direcção Municipal de Saneamento e Limpeza');
  assert.ok(!JSON.stringify(cv.experiencias).match(/Idioma|Fluente|Línguas|;/), 'nada da tabela de línguas nem ";" nas experiências');
  assert.ok(!R.objetivo && !cv.pessoal.titulo, 'sem datas o objetivo não é adivinhado: é perguntado');
  // formação: cada nível com as palavras da pessoa, escola sem a cidade colada
  assert.deepEqual(cv.formacao.map((f) => f.curso), ['Mestrado em Gestão de Recursos Humanos e Liderança', 'Licenciatura em Administração Pública', 'Bacharelato em Administração Pública',
    '11ª Classe, Nível Médio do Ensino Geral (Antigo Sistema)', '9ª Classe, Nível Básico do Ensino Geral']);
  assert.equal(cv.formacao[3].instituicao, 'Escola Secundária Exemplo Um');
  assert.equal(cv.formacao[0].fim, '2023');
  // línguas lidas da tabela "Idioma / Fala / Escrita"
  assert.deepEqual(cv.idiomas.map((i) => `${i.idioma}:${i.nivel}`), ['Português:Fluente', 'Inglês:Básico', 'Changana:Fluente', 'Ronga:Fluente']);
  assert.ok(cv.competencias.includes('Espírito de equipa') && cv.competencias.length === 6);
  assert.equal(cv.extras.length, 11, 'todos os cursos e certificados');
  assert.ok(cv.extras.some((x) => x.titulo === 'Curso de Metodologia de Ensino pela Universidade Pedagógica do Maputo (2024)'));
  assert.ok(cv.extras.some((x) => x.titulo.includes('formação sobre Planificação')), 'palavras coladas do Word separadas');
});

// Bug reportado pelo dono: um CV feito no próprio site (Azul com foto, barra lateral à esquerda) foi lido com o
// nome da escola no lugar do nome, o título errado e "Negócio próprio" como tarefa. Os PDFs em tests/pdfs/ são
// os pedaços de texto (pdf.js) de um CV INVENTADO desenhado em todos os modelos, com e sem foto.
test('CVs feitos no próprio site (todos os modelos, com e sem foto): nome, título, escola e empresas certos', () => {
  const pasta = new URL('./pdfs/', import.meta.url);
  const ficheiros = readdirSync(pasta).filter((f) => f.endsWith('.json'));
  assert.ok(ficheiros.length >= 30);
  for (const f of ficheiros) {
    const paginas = JSON.parse(readFileSync(new URL(f, pasta), 'utf8'));
    const texto = paginas.map((p) => textoDoPdf(p.itens, p.largura)).join('\n');
    const { R } = lerCV(texto);
    assert.equal(R.nome, 'Tomás Armando Sitoe', `${f}: nome`);
    assert.equal(R.objetivo, 'Programador', `${f}: título`);
    assert.equal(R.escola, 'Instituto Superior Mutasa', `${f}: escola`);
    assert.equal(R.nacionalidade, 'Moçambicana', `${f}: nacionalidade`);
    assert.equal(R.estadoCivil, 'Solteiro', `${f}: estado civil`);
    const exps = R.exps.map((e) => `${e.cargo} @ ${e.empresa}`).sort();
    assert.deepEqual(exps, ['Operador de caixa @ Trabalho por conta própria', 'Programador @ Negócio próprio'], `${f}: experiência`);
    assert.ok(R.exps.every((e) => !e.tarefas.some((t) => /pr[oó]pri/i.test(t))), `${f}: a empresa não é tarefa`);
    const cv = compilarCV(R);
    assert.equal(cv.formacao[0].curso, 'Curso Técnico Médio de Economia', `${f}: curso`);
  }
});

// CVs de demonstração do dono (dados FICTÍCIOS): um trabalho sem datas no meio dos outros não pode desaparecer.
test('importar: Word desorganizado — trabalho sem datas no meio, "na empresa X", outro curso na formação', () => {
  const { R } = lerCV(ler('cv14-word-trabalho-sem-datas.txt'));
  assert.equal(R.nome, 'Albertina Joaquim Mabunda');
  const exps = R.exps.map((e) => `${e.cargo} @ ${e.empresa} ${e.inicio || '-'}`);
  assert.deepEqual(exps, ['Assistente Administrativa @ Transportes Rápidos Lda 2021', 'Caixa @ Supermercado Bom Preço 2016', 'Recepcionista @ Clínica Vida Nova -']);
  assert.deepEqual(R.exps[2].tarefas, ['atender telefone, marcar consultas, arquivo de fichas dos pacientes']);
  assert.ok(R.exps[1].tarefas.every((t) => !/Recepcionista/.test(t)));
  assert.ok(R.formacoesExtra.some((f) => f.curso === 'Curso de Secretariado e Gestão de Escritório' && f.instituicao === 'Instituto Médio Comercial'));
});

test('importar: modelo com iniciais no círculo e "Empresa · datas" debaixo do cargo', () => {
  const { R } = lerCV(ler('cv15-modelo-iniciais-ponto.txt'));
  assert.equal(R.nome, 'Edson Carlos Nhampossa');
  assert.equal(R.objetivo, 'Técnico de Informática');
  assert.equal(R.escola, 'Instituto Industrial e Comercial da Beira');
  const exps = R.exps.map((e) => `${e.cargo} @ ${e.empresa} ${e.inicio || '-'}-${e.atual === 'Sim' ? 'Atual' : e.fim || '-'}`);
  assert.deepEqual(exps, ['Técnico de Suporte @ NetCasa Serviços 2021-Atual', 'Ajudante de loja @ Loja de Telemóveis Conecta 2017-2019', 'Técnico de informática (estágio) @ Escola Comunitária Esperança ---']);
});

// Bug do dono (dez. 2026): um CV longo com tabelas de 2 colunas saía com metade dos trabalhos perdidos
// ("Cargo | Empresa | 2011" com um só ano), o perfil cortado a meio ("de comunic"), "COMPETÊNCIAS
// COMPORTAMENTAIS" como competência, "Monitoria, Avaliação…" partida em 3, o nível de Inglês perdido
// ("Inglês" / "(Intermédio)."), os cursos perdidos ("A • B • C") e as referências trocadas entre si.
test('importar: CV longo com tabelas de 2 colunas (competências e referências), um só ano e perfil comprido', () => {
  const { R } = lerCV(ler('cv16-tabelas-duas-colunas.txt'));
  assert.equal(R.nome, 'Tomás Alberto Cumbe');
  assert.equal(R.objetivo, 'Gestor de relações com a comunidade');
  assert.ok(R.perfilImportado.endsWith('financiados por doadores.'), R.perfilImportado.slice(-40));
  const exps = [...R.exps, ...R.expsExtra].map((e) => `${e.cargo} @ ${e.empresa} ${e.inicio}-${e.atual === 'Não' || !e.atual ? e.fim : 'Atual'}`);
  assert.deepEqual(exps, [
    'Oficial de Projeto @ Associação MUVA 2015-2025',
    'Coordenador Comunitário @ Fundação Futebol Mais 2015-2020',
    'Oficial de Projeto @ Food for the Hungry (Associação FH) 2019-2019',
    'Assistente de Campo @ Programa Mundial Alimentar (PMA) 2016-2016',
    'Consultor de Projeto @ CICMAT 2013-2014',
    'Coordenador de Campo @ COWI Moçambique 2011-2011',
    'Assistente de Investigação @ Centro de Investigação sobre Governação e Desenvolvimento 2009-2011',
    'Supervisor de Investigação e Assistente de Investigação @ Centro de Investigação sobre Governação e Desenvolvimento 2010-2010',
  ]);
  // a tarefa partida depois de "ONGs," fica inteira; as conquistas não se misturam com as tarefas
  assert.ok(R.exps[0].tarefas.includes('Desenvolver e manter relacionamentos estratégicos com instituições governamentais, ONGs, Organizações de Base Comunitária (OBCs), líderes tradicionais e outros stakeholders de relevo'));
  assert.ok([...R.exps, ...R.expsExtra].every((e) => e.tarefas.every((t) => !/^(Estabelecimento|Identificação) de/.test(t))));
  assert.equal(R.competencias.length, 14);
  assert.ok(R.competencias.includes('Monitoria, Avaliação, Responsabilização (MEAL)'));
  assert.ok(R.competencias.every((c) => !/^COMPET/.test(c)));
  assert.equal(R.competencias[0], 'Relações com a Comunidade & Engajamento');
  assert.equal(R.competencias[7], 'Liderança e Gestão de Equipas'); // a 2.ª coluna vem depois da 1.ª
  assert.equal(R.ingles, 'Intermédio');
  assert.deepEqual(R.linguas, ['Changana', 'Macua', 'Sena', 'Ndau']);
  assert.deepEqual(R.cursos, ['Monitoria e Avaliação de Projetos Humanitários', 'Agricultura de Conservação', 'Poupança e Crédito Rotativo', 'Serviços Climáticos Integrados na Agricultura']);
  assert.equal(R.escola, 'Universidade Eduardo Mondlane');
  assert.deepEqual(R.refs.map((r) => `${r.nome} | ${r.cargo} | ${r.contacto}`), [
    'Paulo Mabunda | Gestor de Projeto · Associação MUVA | 84 555 1001',
    'Rita Nhantumbo | Investigadora & Antropóloga · COWI Moçambique | 82 555 1002',
  ]);
});

test('importar: com mais de 4 trabalhos, os mais antigos ficam mais curtos (para caber em 2 páginas)', () => {
  const { R } = lerCV(ler('cv16-tabelas-duas-colunas.txt'));
  assert.deepEqual([...R.exps, ...R.expsExtra].map((e) => e.tarefas.length), [4, 4, 3, 3, 2, 2, 2, 2]);
  // com 4 trabalhos ou menos nada muda (até 5 tarefas)
  const { R: R2 } = lerCV(ler('cv11-longo.txt'));
  if (R2.exps.length + R2.expsExtra.length <= 4) assert.ok(R2.exps.every((e) => e.tarefas.length <= 5));
});
