import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sequencia, compilarCV, respostasNovas, noGenero, definirPais, PERGUNTAS } from '../public/assistente.js';

const ids = (R) => sequencia(R).map((p) => p.id + (p.i !== undefined ? p.i : ''));

test('assistente: cargos no masculino e no feminino', () => {
  assert.equal(noGenero('Vendedor(a)', 'Feminino'), 'Vendedora');
  assert.equal(noGenero('Vendedor(a)', 'Masculino'), 'Vendedor');
  assert.equal(noGenero('Técnico(a) de informática', 'Feminino'), 'Técnica de informática');
  assert.equal(noGenero('Empregado(a) de mesa', 'Masculino'), 'Empregado de mesa');
  assert.equal(noGenero('Motorista', 'Feminino'), 'Motorista');
});

test('assistente: quem nunca trabalhou não recebe perguntas de experiência', () => {
  const R = { ...respostasNovas(), temExp: 'Não', nivel: '10.ª classe' };
  const s = ids(R);
  assert.ok(!s.includes('cargo0'));
  assert.ok(!s.includes('curso'), '10.ª classe não pergunta pelo curso');
  assert.equal(s.at(-1), 'final');
});

test('assistente: experiências repetem-se só quando o cliente diz que tem mais (máx. 4)', () => {
  const R = { ...respostasNovas(), temExp: 'Sim', exps: [{ atual: 'Sim', mais: 'Sim', tarefas: [] }, { atual: 'Não', mais: 'Não', tarefas: [] }] };
  const s = ids(R);
  assert.ok(s.includes('cargo1'));
  assert.ok(s.includes('periodo0') && s.includes('periodo1'), 'as datas de cada trabalho num só ecrã');
  assert.ok(!s.includes('inicio0') && !s.includes('atual0') && !s.includes('fim1'), 'sem ecrãs separados para as datas');
  assert.ok(!s.includes('cargo2'));
  R.exps = Array.from({ length: 6 }, () => ({ mais: 'Sim', tarefas: [] }));
  assert.equal(ids(R).filter((x) => x.startsWith('cargo')).length, 4);
});

test('assistente: o CV usa só as respostas (nada inventado)', () => {
  const R = {
    ...respostasNovas(), nome: 'Ana Cossa', genero: 'Feminino', area: 'vendas', objetivo: 'Vendedora', telefone: '84 000 0001', cidade: 'Beira',
    nivel: '12.ª classe', curso: 'Letras', anoForm: '2019', temExp: 'Sim',
    exps: [{ cargo: 'Operadora de caixa', empresa: 'Loja X', inicio: '2020', atual: 'Sim', tarefas: ['Registei vendas e fiz o fecho do caixa'], mais: 'Não' }],
    competencias: ['Excel'], fortes: ['Pontualidade', 'Honestidade'], portugues: 'Nativo', ingles: 'Não falo', linguas: ['Sena'], carta: 'Ligeiros', cursos: [],
  };
  const cv = compilarCV(R, '');
  assert.equal(cv.pessoal.titulo, 'Vendedora');
  assert.equal(cv.pessoal.localidade, 'Beira, Moçambique');
  assert.equal(cv.experiencias[0].fim, 'Atual');
  assert.deepEqual(cv.experiencias[0].tarefas, ['Registei vendas e fiz o fecho do caixa']);
  assert.equal(cv.formacao[0].curso, '12.ª classe (Letras)');
  assert.deepEqual(cv.idiomas.map((i) => i.idioma), ['Português', 'Sena']);
  assert.equal(cv.extras[0].titulo, 'Carta de condução (ligeiros)');
  assert.match(cv.perfil, /^Tenho experiência como operadora de caixa, desde 2020\./);
  assert.match(cv.perfil, /Sou uma pessoa pontual e honesta\./);
  assert.doesNotMatch(cv.perfil, /Pontos fortes/);
  assert.doesNotMatch(cv.perfil.replace('12.ª', '').replace('desde 2020', ''), /\d/, 'o perfil não tem números inventados');
});

test('assistente: sem experiência, o perfil fala do primeiro emprego', () => {
  const cv = compilarCV({ ...respostasNovas(), nivel: 'Licenciatura', curso: 'Gestão', anoForm: 'Ainda estou a estudar', temExp: 'Não', objetivo: 'Assistente administrativo' });
  assert.match(cv.perfil, /^Estou a frequentar a Licenciatura em Gestão e procuro o meu primeiro emprego como assistente administrativo\./);
  assert.equal(cv.formacao[0].fim, 'A frequentar');
  assert.equal(cv.experiencias.length, 0);
});

test('assistente: cidades e línguas do país do cliente (pelo IP)', () => {
  const cidades = (R) => PERGUNTAS.cidade.opcoes(R);
  definirPais('MZ');
  assert.ok(cidades({}).includes('Maputo'));
  assert.ok(!cidades({}).includes('Luanda'), 'um moçambicano não vê cidades angolanas');
  assert.ok(PERGUNTAS.linguas.opcoes({}).includes('Changana'));
  assert.ok(!PERGUNTAS.linguas.opcoes({}).includes('Kimbundu'));
  definirPais('AO');
  assert.ok(cidades({}).includes('Luanda'));
  assert.ok(!cidades({}).includes('Maputo'), 'um angolano não vê cidades moçambicanas');
  assert.ok(PERGUNTAS.linguas.opcoes({}).includes('Kimbundu'));
  assert.match(PERGUNTAS.telefone.ph({}), /923/);
  definirPais('US'); // país desconhecido → Moçambique
  assert.ok(cidades({}).includes('Maputo'));
  // o país fica guardado nas respostas quando o cliente responde
  definirPais('AO');
  const R = { ...respostasNovas() };
  PERGUNTAS.cidade.set(R, 'Luanda');
  definirPais('MZ');
  assert.equal(compilarCV(R).pessoal.localidade, 'Luanda, Angola');
  assert.ok(cidades(R).includes('Luanda'), 'depois de começar, a lista não muda de país');
  // cidade escrita à mão: não se adivinha o país
  assert.equal(compilarCV({ ...respostasNovas(), cidade: 'Joanesburgo' }).pessoal.localidade, 'Joanesburgo');
});

test('assistente: dados pessoais opcionais e referências', () => {
  const R = {
    ...respostasNovas(), nome: 'Carlos', genero: 'Masculino', nascimento: '05/07/1995', nacionalidade: 'Moçambicana', estadoCivil: 'Casado', bi: '',
    temRef: 'Sim, quero indicar', refs: [{ nome: 'Eng. Paulo Sitoe', cargo: 'Chefe de armazém', contacto: '84 222 3333', mais: 'Sim' }, { nome: 'Dra. Rosa Cossa', mais: 'Não' }],
  };
  const cv = compilarCV(R);
  assert.equal(cv.pessoal.nascimento, '05/07/1995');
  assert.equal(cv.pessoal.estadoCivil, 'Casado');
  assert.deepEqual(cv.referencias.map((r) => r.nome), ['Eng. Paulo Sitoe', 'Dra. Rosa Cossa']);
  const s = ids(R);
  assert.ok(s.includes('nascimento'));
  assert.ok(!s.includes('bi'), 'o BI não é perguntado (fica só no formulário completo)');
  assert.ok(s.indexOf('nascimento') > s.indexOf('cursos'), 'dados pessoais só no fim, depois dos cursos');
  assert.ok(s.includes('refNome1'), 'segunda referência quando pede mais');
  assert.ok(!s.includes('refNome2'), 'no máximo 2 referências');
  // estado civil no género certo
  assert.ok(PERGUNTAS.estadoCivil.opcoes({ genero: 'Feminino' }).includes('Solteira'));
  // "mediante solicitação" não pergunta nomes
  const R2 = { ...respostasNovas(), temRef: 'Disponíveis mediante solicitação' };
  assert.ok(!ids(R2).includes('refNome0'));
  assert.equal(compilarCV(R2).referenciasDisponiveis, true);
  // data de nascimento: só formatos válidos
  assert.equal(PERGUNTAS.nascimento.valida('12/03/1998'), '');
  assert.notEqual(PERGUNTAS.nascimento.valida('ontem'), '');
});

test('assistente: perfil natural só com qualidades do tipo "com …"', () => {
  const cv = compilarCV({ ...respostasNovas(), fortes: ['Trabalho em equipa', 'Liderança'] });
  assert.equal(cv.perfil, 'Sou uma pessoa com facilidade em trabalhar em equipa e com espírito de liderança.');
});

test('assistente: datas do trabalho num ecrã; nacionalidade e Português já escolhidos', () => {
  const R = { ...respostasNovas(), temExp: 'Sim' };
  PERGUNTAS.periodo.set(R, { inicio: '2018', fim: 'Atual' }, 0);
  assert.equal(R.exps[0].atual, 'Sim');
  PERGUNTAS.periodo.set(R, { inicio: '2015', fim: '2018' }, 1);
  assert.equal(R.exps[1].fim, '2018');
  assert.equal(R.exps[1].atual, 'Não');
  definirPais('MZ');
  assert.equal(PERGUNTAS.nacionalidade.get({}), 'Moçambicana');
  definirPais('AO');
  assert.equal(PERGUNTAS.nacionalidade.get({}), 'Angolana');
  definirPais('MZ');
  assert.equal(PERGUNTAS.portugues.get({}), 'Nativo');
  // a pré-escolha não entra no CV sem a pessoa confirmar
  assert.equal(compilarCV({ ...respostasNovas() }).pessoal.nacionalidade, '');
});

test('assistente: 8 estilos para escolher, conforme o que é mais importante (impressionar / sistemas automáticos / os dois)', async () => {
  const { modelosParaEscolher, fraseEstilos, MAX_ESTILOS } = await import('../public/assistente.js');
  const { MODELOS, MODELOS_FIXOS } = await import('../public/cv.js');
  const ats = new Set(MODELOS.filter((m) => m.ats).map((m) => m.id));
  assert.equal(MAX_ESTILOS, 8);
  assert.deepEqual(MODELOS_FIXOS, ['azul', 'petroleo', 'atsmoderno']);
  assert.equal(modelosParaEscolher({ area: 'financas' })[0], 'azul', 'Azul Executivo recomendado para finanças');
  assert.equal(modelosParaEscolher({ area: 'tecnico' })[0], 'telha', 'Telha e Linho para técnicos');
  assert.equal(modelosParaEscolher({ area: 'educacao_saude' })[0], 'ardosia', 'Ardósia com Oval para saúde');
  assert.equal(modelosParaEscolher({ area: 'vendas' })[0], 'terracota', 'Terracota para comércio');
  assert.equal(modelosParaEscolher({ area: 'administracao' })[0], 'petroleo', 'Petróleo e Cobre para administração');
  // o exemplo combinado com o dono (Vendas, impressionar)
  assert.deepEqual(modelosParaEscolher({ area: 'vendas', foco: 'recrutadores' }), ['terracota', 'azul', 'petroleo', 'verdeagua', 'moderno', 'carvao', 'telha', 'ardosia']);
  const vistos = new Set();
  for (const area of ['vendas', 'hotelaria', 'educacao_saude', 'financas', 'tecnico', 'informatica', 'administracao', 'logistica', undefined]) {
    for (const foco of ['recrutadores', 'ats', 'ambos', undefined]) {
      const ids = modelosParaEscolher({ area, foco });
      const n = `${area}/${foco}`;
      assert.equal(ids.length, 8, n);
      assert.equal(new Set(ids).size, 8, `${n}: sem repetidos`);
      assert.ok(ids.includes('azul'), `${n}: o Azul Executivo está sempre lá`);
      assert.ok(ids.includes('petroleo'), `${n}: o Petróleo e Cobre está sempre lá (pedido do dono)`);
      const nAts = ids.filter((x) => ats.has(x)).length;
      if (foco === 'recrutadores') assert.equal(nAts, 0, `${n}: impressionar = só estilos com design`);
      if (foco === 'ats') assert.deepEqual(ids.slice(0, 3), ['atsmoderno', 'atsclassico', 'atsorganizado'], `${n}: os 3 ATS primeiro`);
      if (foco === 'ats') assert.equal(nAts, 3);
      if (foco === 'ambos' || foco === undefined) assert.deepEqual(ids.slice(6), ['atsmoderno', 'atsclassico'], `${n}: 6 com design + 2 ATS`);
      ids.forEach((x) => vistos.add(x));
    }
  }
  assert.ok(vistos.size > 8, 'os estilos mudam com a área');
  assert.match(fraseEstilos({ foco: 'ats' }), /3 primeiros são os mais seguros/);
  assert.match(fraseEstilos({ foco: 'recrutadores' }), /impressionar/);
});

test('assistente: começa pelo trabalho que procura; o nome e os contactos só depois das competências', () => {
  const s = ids({ ...respostasNovas(), temExp: 'Não' });
  assert.deepEqual(s.slice(0, 3), ['area', 'genero', 'objetivo'], 'não pede o nome logo ao início');
  assert.deepEqual(s.slice(-2), ['foco', 'final'], '"O que é mais importante?" mesmo antes dos estilos');
  assert.ok(s.indexOf('nome') > s.indexOf('competencias'), 'nome depois das competências');
  assert.deepEqual(s.slice(s.indexOf('nome'), s.indexOf('nome') + 4), ['nome', 'telefone', 'email', 'cidade']);
  assert.ok(s.indexOf('nascimento') > s.indexOf('cidade'), 'dados pessoais opcionais no fim');
});

test('assistente: "Já tens um CV?" no início e "O que é mais importante?" no fim; quem quer passar nos sistemas automáticos vê o ATS primeiro', async () => {
  const { modelosParaEscolher, modeloRecomendado, MAX_ESTILOS } = await import('../public/assistente.js');
  // quem vem de um CV lido não volta a ser perguntado
  const lido = ids({ ...respostasNovas(), _import: ['nome'], area: 'vendas' });
  assert.ok(!lido.includes('temCV'));
  assert.deepEqual(lido.slice(-2), ['foco', 'final'], 'quem vem de um CV lido também escolhe, mesmo antes dos estilos');
  // quem já tinha começado antes de as perguntas existirem não volta para trás
  const antigo = ids({ ...respostasNovas(), area: 'vendas', nivel: '12.ª classe' });
  assert.equal(antigo[0], 'area');
  assert.deepEqual(antigo.slice(-2), ['foco', 'final'], 'quem já tinha começado também a vê, no fim');
  // ATS primeiro (e recomendado), sem repetir, 5 estilos
  const ats = modelosParaEscolher({ area: 'vendas', foco: 'ats' });
  assert.equal(ats[0], 'atsmoderno');
  assert.equal(modeloRecomendado({ area: 'vendas', foco: 'ats' }), 'atsmoderno');
  assert.equal(new Set(ats).size, MAX_ESTILOS);
  assert.ok(ats.includes('azul'), 'o Azul Executivo continua lá');
  // nas outras respostas o recomendado é o da área
  for (const foco of ['recrutadores', 'ambos', undefined]) {
    assert.equal(modelosParaEscolher({ area: 'vendas', foco })[0], 'terracota');
    assert.equal(modeloRecomendado({ area: 'vendas', foco }), 'terracota');
  }
});

test('assistente: quem nunca trabalhou responde a atividades e disponibilidade (só o que escolheu vai para o CV)', async () => {
  const { fraseDisponibilidade } = await import('../public/assistente.js');
  const { htmlCV, tituloExtras, MODELOS } = await import('../public/cv.js');
  const { montarCarta, TIPOS } = await import('../public/cartas.js');
  const R = { ...respostasNovas(), area: 'vendas', genero: 'Feminino', objetivo: 'Operadora de caixa', nivel: '12.ª classe', escola: 'Escola Secundária da Matola', anoForm: '2023', temExp: 'Não',
    fortes: ['Pontualidade'], cursos: ['Curso de Excel'], atividades: ['Voluntariado em ações comunitárias', 'Desporto de equipa'], disponibilidade: ['Imediata', 'Trabalhar por turnos', 'Trabalhar aos fins de semana', 'Fazer deslocações'], nome: 'Ana' };
  const seq = ids(R);
  assert.ok(seq.indexOf('atividades') > seq.indexOf('cursos') && seq.indexOf('disponibilidade') === seq.indexOf('atividades') + 1, 'depois dos cursos');
  assert.ok(!ids({ ...R, temExp: 'Sim' }).includes('atividades') && !ids({ ...R, temExp: 'Sim' }).includes('disponibilidade'), 'quem trabalhou não recebe estas perguntas');
  const cv = compilarCV(R);
  assert.deepEqual(cv.extras.map((x) => x.titulo), ['Curso de Excel', 'Voluntariado em ações comunitárias', 'Desporto de equipa']);
  assert.match(cv.perfil, /Tenho disponibilidade imediata\. Posso trabalhar por turnos e aos fins de semana, bem como fazer deslocações\./);
  // se a pessoa voltar atrás e disser que já trabalhou, estas respostas deixam de contar
  const cvSim = compilarCV({ ...R, temExp: 'Sim' });
  assert.ok(!cvSim.extras.some((x) => x.tipo === 'atividade') && !/disponibilidade|Posso trabalhar/.test(cvSim.perfil));
  // saltar = nada no CV
  const cvNada = compilarCV({ ...R, atividades: [], disponibilidade: [] });
  assert.ok(!cvNada.extras.some((x) => x.tipo === 'atividade') && !/disponibilidade|Posso trabalhar/.test(cvNada.perfil));
  // frases sem "e … e …" seguidos
  assert.equal(fraseDisponibilidade(['Imediata']), 'Tenho disponibilidade imediata.');
  assert.equal(fraseDisponibilidade(['Fazer deslocações']), 'Tenho disponibilidade para deslocações.');
  assert.equal(fraseDisponibilidade(['Imediata', 'Fazer deslocações']), 'Tenho disponibilidade imediata e para deslocações.');
  assert.equal(fraseDisponibilidade(['Trabalhar aos fins de semana']), 'Posso trabalhar aos fins de semana.');
  assert.equal(fraseDisponibilidade([]), '');
  // título da secção: atividades nunca debaixo de "Certificações", em nenhum modelo
  assert.equal(tituloExtras(cv, 'Certificações'), 'Cursos e outras atividades');
  assert.equal(tituloExtras({ extras: cv.extras.filter((x) => x.tipo === 'atividade') }, 'Certificações'), 'Atividades e projetos');
  assert.equal(tituloExtras(cvNada, 'Certificações'), 'Certificações');
  for (const m of MODELOS) {
    const h = htmlCV(cv, { modelo: m.id });
    assert.ok(h.includes('Voluntariado em ações comunitárias'), `${m.id}: atividade no CV`);
    assert.ok(!/Certifica/i.test(h), `${m.id}: atividades não ficam em "Certificações"`);
  }
  // a carta não trata uma atividade como curso ("Frequentei ainda o Voluntariado…")
  const t = montarCarta(cv, { tipo: TIPOS.anuncio, vaga: 'Caixa', empresa: 'Shoprite', fortes: [], porque: [], disponibilidade: 'Imediata' }, { genero: 'Feminino' }).paragrafos.join(' ');
  assert.match(t, /Curso de Excel/);
  assert.doesNotMatch(t, /Voluntariado|Desporto/);
});

test('assistente: a pergunta das atividades faz sentido para cada pessoa (estuda ou já terminou, nível de estudos)', async () => {
  const { opcoesAtividades } = await import('../public/assistente.js');
  const P = PERGUNTAS.atividades;
  const estuda = { nivel: '12.ª classe', anoForm: 'Ainda estou a estudar', temExp: 'Não' };
  const terminou = { nivel: '12.ª classe', anoForm: '2015', temExp: 'Não' };
  const licenciado = { nivel: 'Licenciatura', anoForm: '2020', temExp: 'Não' };
  assert.equal(P.pergunta(estuda), 'Além dos estudos, participas em alguma destas atividades?');
  assert.equal(P.pergunta(terminou), 'Já participaste em alguma destas atividades?');
  assert.match(P.ajuda(estuda), /sem experiência de trabalho.*fazes ou já fizeste\./);
  assert.match(P.ajuda(terminou), /sem emprego formal.*Escolhe só o que fizeste\./);
  // ninguém lê "aulas" se já terminou os estudos
  for (const R of [terminou, licenciado]) assert.doesNotMatch(P.pergunta(R) + P.ajuda(R), /aulas/i);
  // quem estuda vê primeiro as atividades dos estudos; quem terminou, as gerais
  assert.equal(opcoesAtividades(estuda)[0], 'Projetos escolares');
  assert.equal(opcoesAtividades(terminou)[0], 'Voluntariado em ações comunitárias');
  // ensino superior: "Projetos académicos", nunca "escolares"
  assert.ok(opcoesAtividades(licenciado).includes('Projetos académicos') && !opcoesAtividades(licenciado).includes('Projetos escolares'));
  // sem formação indicada: só as gerais
  assert.ok(!opcoesAtividades({ temExp: 'Não' }).some((o) => /escolar|académic|estudantes|colegas/.test(o)));
  assert.equal(new Set(opcoesAtividades(estuda)).size, opcoesAtividades(estuda).length, 'sem opções repetidas');
});

test('línguas: cada língua escolhida tem a sua pergunta de nível, que vai para o CV', async () => {
  const { calcularFaltam } = await import('../public/assistente.js');
  const R = { temExp: 'Não', portugues: 'Nativo', ingles: 'Básico', linguas: ['Changana', 'Macua'] };
  const s = sequencia(R);
  const niveis = s.filter((p) => p.id === 'nivelLingua');
  assert.deepEqual(niveis.map((p) => p.i), [0, 1]);
  assert.ok(s.findIndex((p) => p.id === 'nivelLingua') > s.findIndex((p) => p.id === 'linguas'), 'logo a seguir a "Falas outras línguas?"');
  assert.match(PERGUNTAS.nivelLingua.pergunta(R, 1), /Macua/);
  PERGUNTAS.nivelLingua.set(R, 'Fluente', 0);
  PERGUNTAS.nivelLingua.set(R, 'Nativo', 1);
  const cv = compilarCV(R);
  assert.deepEqual(cv.idiomas.map((x) => `${x.idioma}:${x.nivel}`), ['Português:Nativo', 'Inglês:Básico', 'Changana:Fluente', 'Macua:Nativo']);
  // no modo "melhorar", só se pergunta o nível das línguas que vieram sem nível
  const lido = { linguas: ['Changana', 'Macua'], nivelLinguas: { Changana: 'Fluente' } };
  const ids = calcularFaltam(lido).ids;
  assert.ok(ids.includes('nivelLingua1'));
  assert.ok(!ids.includes('nivelLingua0'));
});

test('referências: não aceita a própria pessoa (nome ou contacto) como referência', async () => {
  const { mesmoNome } = await import('../public/assistente.js');
  const R = { nome: 'Rosário Custódio Paulino', telefone: '84 123 4567', email: 'eu@mail.com' };
  assert.ok(mesmoNome('Rosario Custodio Paulino', R.nome), 'sem acentos');
  assert.ok(mesmoNome('rosário paulino', R.nome), 'sem o nome do meio');
  assert.ok(!mesmoNome('Dr. João Machava', R.nome));
  assert.ok(!mesmoNome('Rosário Machava', R.nome), 'só o primeiro nome igual não conta');
  assert.match(PERGUNTAS.refNome.valida('Rosario Custodio Paulino', R), /outra pessoa/);
  assert.equal(PERGUNTAS.refNome.valida('Dr. João Machava', R), '');
  assert.match(PERGUNTAS.refContacto.valida('+258 841234567', R), /próprio contacto/);
  assert.match(PERGUNTAS.refContacto.valida('EU@mail.com', R), /próprio contacto/);
  assert.equal(PERGUNTAS.refContacto.valida('84 999 0000', R), '');
});

test('aviso dos detalhes: curto e sem prometer IA; o topo da página já não tem "antes e depois"', async () => {
  const { readFile } = await import('node:fs/promises');
  const { AVISO_DETALHES } = await import('../public/assistente.js');
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('id="antes-depois"'), 'pedido do dono: topo simples');
  assert.doesNotMatch(AVISO_DETALHES, /inteligência artificial|\bIA\b/);
  assert.match(AVISO_DETALHES, /Quanto mais detalhes deres, melhor fica o teu CV/);
  assert.ok(AVISO_DETALHES.length < 100, 'aviso curto (pedido do dono: pouca informação)');
  assert.match(PERGUNTAS.tarefas.phOutro, /^Ex\.: atendia clientes, organizava o stock e fazia o fecho da caixa$/);
});

test('Petróleo e Cobre: abre na cor do CV do dono (#17383f), no CV e na carta a combinar', async () => {
  const { htmlCV, htmlCarta, CORES } = await import('../public/cv.js');
  const cv = { pessoal: { nome: 'Ana Sitoe' }, experiencias: [], formacao: [], competencias: [], idiomas: [], extras: [], referencias: [] };
  assert.match(htmlCV(cv, { modelo: 'petroleo', cor: CORES[0] }), /--cor:#17383f/);
  assert.match(htmlCarta(cv, { texto: 'Olá' }, { modelo: 'petroleo', aCombinar: true, cor: CORES[0] }), /--cor:#17383f/);
});

// Pedido do dono (dez. 2026): a "nota do CV" fica escondida até haver IA — o "Criar" começa logo no trabalho
// que a pessoa procura, sem "Já tens um CV?"; com a nota ligada (localStorage 'cvcerto-nota' = '1') volta tudo.
test('nota escondida: sem "Já tens um CV?"; com a nota ligada a pergunta volta a ser a 1.ª', async () => {
  const { notaAtiva, sequencia } = await import('../public/assistente.js');
  assert.equal(notaAtiva(), false);
  assert.equal(sequencia({ ...respostasNovas() })[0].id, 'area');
  const antes = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => (k === 'cvcerto-nota' ? '1' : null) };
  try {
    assert.equal(notaAtiva(), true);
    assert.equal(sequencia({ ...respostasNovas() })[0].id, 'temCV');
  } finally { globalThis.localStorage = antes; }
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const m of html.matchAll(/<a[^>]*href="#melhorar"[^>]*>/g)) assert.match(m[0], /data-so-nota hidden/, m[0]);
  assert.ok(!/nota do teu CV/i.test(html.match(/<meta name="description"[^>]*>/)[0]));
});

// Bug visto pelo dono no CV do Lucas (dez. 2026): no Telha e Linho aparecia "2019 – 2019"; um só ano mostra "2019".
test('um trabalho de um só ano mostra "2019" (e não "2019 – 2019") em todos os modelos', async () => {
  const C = await import('../public/cv.js');
  const R = { ...respostasNovas(), nome: 'Ana Teste', area: 'vendas', temExp: 'Sim',
    exps: [{ cargo: 'Vendedora', empresa: 'Loja X', inicio: '2019', fim: '2019', atual: 'Não', tarefas: ['Atender clientes'], mais: 'Não' }] };
  const cv = compilarCV(R);
  for (const m of C.MODELOS) {
    const txt = C.htmlCV(cv, { modelo: m.id }).replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    assert.ok(!/2019 – 2019/.test(txt), m.id);
  }
});

// Pedido do dono (dez. 2026: "desarrumações"): no desenho, nome com maiúsculas certas e telefones formatados.
test('nome e telefone arrumados no desenho (o CV guardado não muda)', async () => {
  const C = await import('../public/cv.js');
  assert.equal(C.nomeBonito('rosario custodio'), 'Rosario Custodio');
  assert.equal(C.nomeBonito('ANA DA SILVA DOS SANTOS'), 'Ana da Silva dos Santos');
  assert.equal(C.nomeBonito('Ana McDonald'), 'Ana McDonald');
  assert.equal(C.nomeBonito('maria-josé'), 'Maria-José');
  assert.equal(C.telefoneBonito('852085974'), '+258 85 208 5974');
  assert.equal(C.telefoneBonito('+258 84 449 0705'), '+258 84 449 0705');
  assert.equal(C.telefoneBonito('87 449 0705 / 843613273'), '+258 87 449 0705 / +258 84 361 3273');
  assert.equal(C.telefoneBonito('923456789'), '+244 923 456 789');
  assert.equal(C.telefoneBonito('12345'), '12345');
  const cv = compilarCV({ ...respostasNovas(), nome: 'rosario custodio', telefone: '852085974', email: 'rosario@gmail.com', area: 'vendas' });
  for (const m of C.MODELOS) {
    const h = C.htmlCV(cv, { modelo: m.id });
    assert.ok(/Rosario|ROSARIO/.test(h) && !/rosario custodio/.test(h.replace(/rosario@/g, '')), m.id);
    assert.ok(h.includes('+258 85 208 5974'), m.id + ' telefone');
    assert.ok(!h.includes('@<wbr>'), m.id + ' e-mail partido');
  }
  assert.equal(cv.pessoal.nome, 'rosario custodio', 'o CV guardado fica como a pessoa escreveu');
});

// Pedido do dono (dez. 2026, com imagem): sem foto, a pré-visualização mostra um círculo discreto com as iniciais.
test('iniciais para o lugar da foto', async () => {
  const { iniciais } = await import('../public/cv.js');
  assert.equal(iniciais('Marta Exemplo Sitoe'), 'MS');
  assert.equal(iniciais('ana da silva'), 'AS');
  assert.equal(iniciais('Élio'), 'É');
  assert.equal(iniciais('  '), '');
});

// Visto ao testar (dez. 2026): "Tenho experiência como assistente Financeira" — o cargo fica todo em minúsculas.
test('perfil: cargo em minúsculas no meio da frase, siglas ficam', () => {
  const cv = compilarCV({ ...respostasNovas(), temExp: 'Sim', exps: [{ cargo: 'Assistente Financeira', empresa: 'X', inicio: '2022', atual: 'Sim', tarefas: [], mais: 'Sim' }, { cargo: 'Técnico de TI', empresa: 'Y', inicio: '2019', fim: '2021', tarefas: [], mais: 'Não' }] });
  assert.match(cv.perfil, /como assistente financeira e técnico de TI, desde 2019\./);
});

// Fase 3 (pedido do dono, dez. 2026): aviso quando a escola não combina com o nível; mais competências.
test('aviso: escola que não combina com o nível (só avisa)', async () => {
  const { avisoEscola } = await import('../public/assistente.js');
  assert.match(avisoEscola('7.ª classe', 'Instituto Superior Mutasa'), /escola primária ou secundária/);
  assert.match(avisoEscola('12.ª classe', 'Universidade Eduardo Mondlane'), /Confirma/);
  assert.match(avisoEscola('Licenciatura', 'Escola Primária Completa de Mutasa'), /universidade/);
  assert.equal(avisoEscola('12.ª classe', 'Escola Secundária da Polana'), '');
  assert.equal(avisoEscola('Licenciatura', 'Universidade Pedagógica'), '');
  assert.equal(avisoEscola('Curso técnico médio', 'Instituto Industrial de Maputo'), '');
  assert.equal(avisoEscola('', 'Universidade X'), '');
  assert.equal(PERGUNTAS.competencias.minSugerido, 4);
});
