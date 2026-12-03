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

test('assistente: 5 estilos para escolher, o recomendado primeiro e os fixos (Azul Executivo e ATS Moderno) sempre lá', async () => {
  const { modelosParaEscolher, MAX_ESTILOS } = await import('../public/assistente.js');
  const { MODELOS_FIXOS } = await import('../public/cv.js');
  assert.equal(MAX_ESTILOS, 5);
  assert.deepEqual(MODELOS_FIXOS, ['azul', 'atsmoderno']);
  const fin = modelosParaEscolher({ area: 'financas' });
  assert.equal(fin[0], 'azul', 'Azul Executivo recomendado para finanças');
  assert.ok(fin.length <= 5);
  assert.equal(new Set(fin).size, fin.length, 'sem repetidos');
  assert.equal(modelosParaEscolher({ area: 'tecnico' })[0], 'telha', 'Telha e Linho para técnicos');
  assert.equal(modelosParaEscolher({ area: 'educacao_saude' })[0], 'ardosia', 'Ardósia com Oval para saúde');
  assert.equal(modelosParaEscolher({ area: 'vendas' })[0], 'terracota', 'Terracota para comércio');
  assert.equal(modelosParaEscolher({ area: 'administracao' })[0], 'petroleo', 'Petróleo e Cobre para administração');
  const vistos = new Set();
  for (const area of ['vendas', 'hotelaria', 'educacao_saude', 'financas', 'tecnico', 'informatica', 'administracao', 'logistica', undefined]) {
    const ids = modelosParaEscolher({ area });
    assert.equal(ids.length, 5, String(area));
    assert.equal(new Set(ids).size, 5, `${area}: sem repetidos`);
    assert.ok(ids.includes('azul'), `${area}: Azul Executivo é fixo`);
    assert.equal(ids[4], 'atsmoderno', `${area}: ATS Moderno é fixo e fica em último`);
    ids.forEach((x) => vistos.add(x));
  }
  assert.ok(vistos.size > 5, 'os outros lugares mudam com a área');
});

test('assistente: começa pelo trabalho que procura; o nome e os contactos só depois das competências', () => {
  const s = ids({ ...respostasNovas(), temExp: 'Não' });
  assert.deepEqual(s.slice(0, 3), ['area', 'genero', 'objetivo'], 'não pede o nome logo ao início');
  assert.ok(s.indexOf('nome') > s.indexOf('competencias'), 'nome depois das competências');
  assert.deepEqual(s.slice(s.indexOf('nome'), s.indexOf('nome') + 4), ['nome', 'telefone', 'email', 'cidade']);
  assert.ok(s.indexOf('nascimento') > s.indexOf('cidade'), 'dados pessoais opcionais no fim');
});
