// Carta de candidatura SEM IA: o texto adapta-se às respostas e ao CV, sem inventar nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIPOS, sequenciaCarta, tipoDeCarta, montarCarta } from '../public/cartas.js';
import { htmlCarta } from '../public/cv.js';

const ana = {
  pessoal: { nome: 'Ana Lúcia Macamo', titulo: 'Assistente Administrativa', telefone: '+258 84 123 4567', email: 'ana@email.com', localidade: 'Maputo' },
  experiencias: [
    { cargo: 'Assistente Administrativa', empresa: 'Banco Exemplo', inicio: '2021', fim: 'Atual', tarefas: ['Atendi clientes ao balcão', 'Organizei o arquivo do departamento'] },
    { cargo: 'Rececionista', empresa: 'Hotel Girassol', inicio: '2019', fim: '2021', tarefas: [] },
  ],
  formacao: [{ curso: 'Licenciatura em Administração Pública', instituicao: 'Universidade Eduardo Mondlane', fim: '2019' }],
  competencias: ['Atendimento ao cliente', 'Microsoft Excel'],
  idiomas: [{ idioma: 'Português', nivel: 'Nativo' }, { idioma: 'Inglês', nivel: 'Intermédio' }],
  extras: [{ titulo: 'Carta de condução (ligeiros)' }],
};
const joao = {
  pessoal: { nome: 'João Sitoe', telefone: '84 000 0000', localidade: 'Matola' },
  experiencias: [],
  formacao: [{ curso: '12.ª classe', instituicao: 'Escola Secundária da Matola', fim: '2024' }],
  competencias: [], idiomas: [{ idioma: 'Português', nivel: 'Nativo' }], extras: [{ titulo: 'Curso de Informática' }],
};
const carlos = {
  pessoal: { nome: 'Carlos Manuel', localidade: 'Beira' },
  experiencias: [{ cargo: 'Motorista', empresa: 'Transportes Unidos', inicio: '2015', fim: '2020', tarefas: ['Fiz entregas de mercadoria'] }],
  formacao: [], competencias: [], idiomas: [], extras: [{ titulo: 'Carta de condução (pesados)' }],
};
const base = { vaga: 'Assistente Administrativa', empresa: 'Vodacom', destino: 'Direcção de Recursos Humanos', porque: [], fortes: ['Pontualidade'], disponibilidade: 'Imediata' };
const texto = (c) => c.paragrafos.join('\n');

test('cartas: o tipo de carta muda com a situação (anúncio, primeiro emprego, espontânea, estágio, técnica)', () => {
  assert.equal(tipoDeCarta(ana, { tipo: TIPOS.anuncio }), 'anuncio');
  assert.equal(tipoDeCarta(joao, { tipo: TIPOS.anuncio }), 'primeiro');
  assert.equal(tipoDeCarta(ana, { tipo: TIPOS.espontanea }), 'espontanea');
  assert.equal(tipoDeCarta(ana, { tipo: TIPOS.estagio }), 'estagio');
  assert.equal(tipoDeCarta(carlos, { tipo: TIPOS.anuncio }), 'tecnica');
  assert.match(montarCarta(ana, { ...base, tipo: TIPOS.espontanea }).assunto, /^Candidatura espontânea – /);
  assert.match(montarCarta(ana, { ...base, tipo: TIPOS.estagio }).assunto, /^Pedido de estágio – /);
  // respostas guardadas com os textos antigos continuam a funcionar
  assert.equal(tipoDeCarta(ana, { tipo: 'É para um estágio' }), 'estagio');
  assert.equal(montarCarta(ana, { ...base, tipo: TIPOS.anuncio }).assunto, 'Candidatura à vaga de Assistente Administrativa');
});

test('cartas: perguntas mudam com as respostas (onde viste só para anúncios; género só se o CV não diz)', () => {
  assert.ok(sequenciaCarta({ tipo: TIPOS.anuncio }).includes('onde'));
  assert.ok(!sequenciaCarta({ tipo: TIPOS.espontanea }).includes('onde'));
  assert.ok(sequenciaCarta({}).includes('genero'));
  assert.ok(!sequenciaCarta({}, { generoConhecido: true }).includes('genero'));
});

test('cartas: usa o CV de verdade (cargo, empresa, anos, tarefas) e o género certo', () => {
  const c = montarCarta(ana, { ...base, tipo: TIPOS.anuncio, onde: 'Jornal' }, { genero: 'Feminino' });
  const t = texto(c);
  assert.match(t, /licenciada em Administração Pública/);
  assert.match(t, /anos de experiência profissional\. Actualmente, exerço a função de Assistente Administrativa no Banco Exemplo/);
  assert.match(t, /Nesta função, atendi clientes ao balcão e organizei o arquivo do departamento\. Anteriormente/);
  assert.match(t, /Anteriormente, trabalhei como Rececionista no Hotel Girassol/);
  assert.match(t, /Sou titular de carta de condução \(ligeiros\)/);
  assert.match(t, /Comunico fluentemente em português e tenho conhecimentos intermédios de inglês/);
  assert.match(t, /vaga de Assistente Administrativa na Vodacom, publicada no jornal/);
  assert.equal(c.destinatario, 'Direcção de Recursos Humanos');
  assert.equal(c.empresa, 'Vodacom');
  const m = texto(montarCarta(ana, { ...base, tipo: TIPOS.anuncio }, { genero: 'Masculino' }));
  assert.match(m, /licenciado em/);
});

test('cartas: primeiro emprego fala da formação e não inventa experiência', () => {
  const t = texto(montarCarta(joao, { ...base, vaga: 'Caixa', empresa: 'Shoprite', tipo: TIPOS.anuncio }, { genero: 'Masculino' }));
  assert.match(t, /Concluí a 12\.ª classe na Escola Secundária da Matola/);
  assert.match(t, /Complementei a minha formação com o Curso de Informática/);
  assert.match(t, /início do meu percurso profissional/);
  assert.doesNotMatch(t, /anos de experiência|Actualmente trabalho/);
});

test('cartas: carta técnica é curta e direta (sem "porque esta empresa")', () => {
  const c = montarCarta(carlos, { ...base, vaga: 'Motorista', empresa: 'Cervejas de Moçambique', tipo: TIPOS.anuncio, porque: ['É uma empresa de referência'] });
  assert.match(texto(c), /experiência como Motorista/);
  assert.doesNotMatch(texto(c), /Escolhi candidatar-me/);
});

test('cartas: o que não foi respondido não aparece (nada inventado) e o mesmo pedido dá a mesma carta', () => {
  const r = { tipo: TIPOS.anuncio, vaga: 'Rececionista', empresa: 'Hotel Polana', fortes: [], porque: [], resultado: '', disponibilidade: '' };
  const c = montarCarta(ana, r, { genero: 'Feminino' });
  assert.doesNotMatch(texto(c), /nomeadamente|Distingo-me|No meu percurso,|O meu interesse|undefined|null/);
  assert.deepEqual(montarCarta(ana, r, { genero: 'Feminino' }), c);
  // os números do texto vêm todos do CV (anos calculados a partir das datas) ou das respostas
  const numeros = texto(c).match(/\d+/g) || [];
  for (const n of numeros) assert.ok(['5', '6'].includes(n) || JSON.stringify(ana).includes(n), `número ${n} sem origem`);
});

test('cartas: modelo tradicional com remetente, destinatário, assunto e assinatura; texto escapado', () => {
  const c = montarCarta({ ...ana, pessoal: { ...ana.pessoal, nome: 'Ana <b>X</b>' } }, { ...base, tipo: TIPOS.anuncio, empresa: '<script>x</script>' });
  const h = htmlCarta({ ...ana, pessoal: { ...ana.pessoal, nome: 'Ana <b>X</b>' } }, c, { data: 'Maputo, 1 de dezembro de 2026' });
  assert.ok(h.includes('cv-carta-tradicional'));
  assert.ok(h.includes('À Direcção de Recursos Humanos'));
  assert.ok(h.includes('Candidatura à vaga de Assistente Administrativa'));
  assert.ok(!h.includes('<script>') && !h.includes('<b>X'));
  assert.ok(h.includes('ct-assinatura'));
});

test('cartas: pontos fortes — expressões comuns em minúscula, nomes de programas como estão', () => {
  const t = texto(montarCarta(ana, { ...base, tipo: TIPOS.anuncio, fortes: ['Word', 'Atendimento ao cliente', 'Microsoft Excel'] }));
  assert.match(t, /Disponho de competências relevantes para esta função, nomeadamente em Word, atendimento ao cliente e Microsoft Excel\./);
});

test('cartas: CV com muitos trabalhos SEM datas, pedido de estágio — sem frases de principiante nem pontuação partida', () => {
  const moises = {
    pessoal: { nome: 'Armando José Cossa', localidade: 'Distrito Municipal KaMubukwana, Maputo' },
    experiencias: [
      { cargo: 'Professor', empresa: 'Escola Secundária da Polana', inicio: '', fim: '', tarefas: ['Em regime de contrato quatro anos'] },
      { cargo: 'Monitor de cursos de Formação Sindical a nível nacional;', empresa: '', tarefas: [] },
      { cargo: 'Chefe de Repartição de Recursos Humanos', empresa: 'Direcção Municipal de Saneamento', tarefas: [] },
    ],
    formacao: [{ curso: 'Mestrado em Gestão de Recursos Humanos e Liderança', instituicao: 'Universidade Técnica de Moçambique', fim: '2023' }],
    competencias: [], extras: [],
    idiomas: [{ idioma: 'Português', nivel: 'Fluente' }, { idioma: 'Changana', nivel: 'Fluente' }, { idioma: 'Inglês', nivel: 'Básico' }],
  };
  const t = texto(montarCarta(moises, { tipo: TIPOS.estagio, vaga: 'Recursos Humanos', empresa: 'Ruqzora', fortes: ['Word', 'Faturação', 'Organização'], porque: ['A área em que quero crescer'], disponibilidade: 'Imediata' }, { genero: 'Masculino' }));
  assert.match(t, /realizar um estágio na Ruqzora, na área de Recursos Humanos\./);
  assert.match(t, /Sou mestre em Gestão de Recursos Humanos e Liderança pela Universidade Técnica de Moçambique e tenho experiência profissional\./);
  assert.match(t, /desempenhei funções como Professor na Escola Secundária da Polana, Monitor de cursos de Formação Sindical a nível nacional e Chefe de Repartição/);
  assert.doesNotMatch(t, /Actualmente|início do meu percurso|;\.|;,|Em regime/, 'sem datas não se diz que trabalha lá agora; quem tem experiência não é principiante');
  assert.match(t, /nomeadamente em Word e faturação\. Distingo-me ainda pela organização\./);
  assert.match(t, /Comunico fluentemente em português e changana e tenho conhecimentos básicos de inglês\./);
  assert.match(t, /(O meu interesse pela Ruqzora deve-se|Escolhi candidatar-me à Ruqzora devido|A Ruqzora desperta o meu interesse devido) à possibilidade de crescer/);
  assert.match(t, /Este estágio permitir-me-ia/);
  // só português: não há frase de línguas (é óbvio)
  assert.doesNotMatch(texto(montarCarta(joao, { ...base, tipo: TIPOS.anuncio })), /Comunico|falo/i);
});

test('cartas: linguagem formal — sem "por favor", sem chavões, sem repetições, grafia antiga no texto fixo', () => {
  const cvs = [[ana, 'Feminino'], [joao, 'Masculino'], [carlos, 'Masculino']];
  const tipos = [TIPOS.anuncio, TIPOS.espontanea, TIPOS.estagio];
  const empresas = ['Vodacom', 'Shoprite', 'Banco Millennium BIM', 'Hotel Polana', 'Instituto Nacional de Estatística'];
  for (const [cv, genero] of cvs) for (const tipo of tipos) for (const empresa of empresas) {
    const r = { ...base, tipo, empresa, vaga: 'Assistente', onde: 'Jornal', fortes: ['Organização', 'Pontualidade', 'Word'], porque: ['É uma empresa de referência'], resultado: '', disponibilidade: 'Imediata' };
    const t = texto(montarCarta(cv, r, { genero }));
    assert.doesNotMatch(t, /por favor|dedicad[ao] e comprometid[ao]|pessoa (dedicada|esforçada)|muito (feliz|grato)|adoraria|sonho|undefined|null|\.\.|,\.|;\./i, t);
    assert.doesNotMatch(t, /\b(atual|atualmente|objetivo|direção)\b/i, 'texto fixo com a grafia antiga: ' + t);
    assert.ok((t.match(/vossa equipa/g) || []).length <= 1, t);
    assert.ok((t.match(/\bPossuo\b/g) || []).length <= 1, 'não repetir "Possuo": ' + t);
    assert.ok((t.match(/Tomei conhecimento|Venho por este meio/g) || []).length <= 1, t);
  }
});

test('assinatura: nome escrito à mão + linha + nome por extenso, sem contactos; cartas a combinar para os modelos da Curriculum Certo', () => {
  const cv = { pessoal: { nome: 'Joana Maria Tembe', titulo: 'Recepcionista', telefone: '84 111 2233', email: 'joana@exemplo.co.mz', localidade: 'Maputo' }, formacao: [{ curso: '12.ª classe', instituicao: 'Escola X', fim: '2018' }], experiencias: [], competencias: [], idiomas: [], extras: [] };
  const carta = { empresa: 'Empresa Y', assunto: 'Candidatura', saudacao: 'Exmos. Senhores,', paragrafos: ['Texto.'], despedida: 'Com os melhores cumprimentos,' };
  for (const modelo of ['azul', 'petroleo', 'ardosia', 'terracota', 'carvao', 'telha', 'verdeagua', 'atsmoderno', 'moderno']) {
    const h = htmlCarta(cv, carta, { aCombinar: true, modelo });
    assert.match(h, /class="assin-rubrica">Joana Tembe</, `${modelo}: rubrica com primeiro e último nome`);
    assert.match(h, /assin-linha/, `${modelo}: linha da assinatura`);
    assert.match(h, /class="assin-nome">Joana Maria Tembe</, `${modelo}: nome por extenso`);
    const fim = h.slice(h.indexOf('class="cv-q assinatura'));
    assert.doesNotMatch(fim, /84 111 2233|joana@exemplo/, `${modelo}: a assinatura não leva contactos`);
  }
  for (const modelo of ['petroleo', 'ardosia', 'terracota']) assert.match(htmlCarta(cv, carta, { aCombinar: true, modelo }), new RegExp(`cv-carta-${modelo}`), `${modelo}: carta a combinar própria`);
  const trad = htmlCarta(cv, carta, { modelo: 'azul' });
  assert.match(trad, /cv-carta-tradicional/);
  assert.match(trad, /assin-rubrica/, 'a tradicional também leva a assinatura');
});
