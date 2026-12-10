// Modelos ATS: sem cor, sem foto, uma coluna; cada secção só aparece se houver informação.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlCV, htmlCarta, MODELOS } from '../public/cv.js';
import { modelosParaEscolher } from '../public/assistente.js';

const ATS = ['atsclassico', 'atsmoderno', 'atsorganizado'];
const FOTO = 'data:image/jpeg;base64,AAAA';
const cv = {
  pessoal: { nome: 'Ana <b>Exemplo</b>', titulo: 'Assistente', telefone: '84 000 0000', email: 'ana@exemplo.com', localidade: 'Maputo', nascimento: '01/01/1990', foto: FOTO },
  perfil: 'Perfil da Ana.',
  experiencias: [{ cargo: 'Assistente', empresa: 'Empresa X', inicio: '2020', fim: 'Atual', tarefas: ['Atendi clientes'] }],
  formacao: [{ curso: 'Licenciatura em Gestão', instituicao: 'Universidade Y', fim: '2019' }],
  competencias: ['Atendimento ao cliente', 'Microsoft Excel', 'Primavera ERP', 'Gestão de arquivo'],
  idiomas: [{ idioma: 'Português', nivel: 'Nativo' }],
  extras: [], referencias: [], referenciasDisponiveis: true,
};
const texto = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('ATS: existem 3 modelos, marcados como ATS', () => {
  for (const id of ATS) assert.ok(MODELOS.find((m) => m.id === id)?.ats, id);
});

for (const id of ATS) {
  test(`ATS ${id}: sem foto, sem cor, texto escapado e secções certas`, () => {
    const h = htmlCV(cv, { modelo: id, cor: '#ff0000' });
    assert.ok(!h.includes('<img'), 'sem foto, mesmo que a pessoa tenha posto uma');
    assert.ok(!/#ff0000/i.test(h), 'a cor escolhida não entra nos modelos ATS');
    assert.ok(h.includes('Ana &lt;b&gt;Exemplo&lt;/b&gt;'), 'nome escapado');
    const t = texto(h);
    // os programas passam para "Informática"; as outras competências ficam nas competências
    assert.match(t, /Informática/);
    for (const c of ['Microsoft Excel', 'Primavera ERP', 'Atendimento ao cliente', 'Gestão de arquivo']) assert.ok(t.includes(c), `não se perdeu: ${c}`);
    assert.match(t, /Data de nascimento: 01\/01\/1990/, 'dados pessoais em "Informações adicionais"');
    assert.match(t, /Disponíveis mediante solicitação/);
    // sem cursos, sem secção de cursos (nada de secções vazias)
    assert.doesNotMatch(t, /Cursos e certificações/);
    assert.ok(/data-respiro-max/.test(h), 'espaço entre secções limitado (nada de CV "esticado")');
  });
  test(`ATS ${id}: CV quase vazio não mostra secções vazias`, () => {
    const t = texto(htmlCV({ pessoal: { nome: 'Rui' }, experiencias: [], formacao: [], competencias: [], idiomas: [], extras: [], referencias: [] }, { modelo: id }));
    for (const s of ['Experiência', 'Formação', 'Competências', 'Idiomas', 'Informática', 'Referências']) assert.ok(!t.includes(s), `sem "${s}" vazio`);
  });
  test(`ATS ${id}: carta a combinar, sem cor nem foto`, () => {
    const h = htmlCarta(cv, { empresa: 'Empresa X', paragrafos: ['Texto.'] }, { modelo: id, data: 'Maputo, 1 de janeiro', aCombinar: true });
    assert.ok(h.includes('cv-carta-ats') && !h.includes('<img'));
  });
}

test('estilos para escolher: os ATS só aparecem a quem não pediu "impressionar"', () => {
  for (const area of ['vendas', 'administracao', 'tecnico', 'informatica', 'educacao_saude', undefined]) {
    assert.equal(modelosParaEscolher({ area, foco: 'recrutadores' }).filter((x) => x.startsWith('ats')).length, 0, String(area));
    assert.equal(modelosParaEscolher({ area, foco: 'ats' })[0], 'atsmoderno', String(area));
    assert.equal(modelosParaEscolher({ area }).filter((x) => x.startsWith('ats')).length, 2, String(area));
  }
});

test('carta de condução vai para os dados pessoais (não é um curso) e cursos só com nome ficam em lista leve', async () => {
  const { htmlCV, conducaoNosDados, MODELOS } = await import('../public/cv.js');
  const cv = {
    pessoal: { nome: 'Teste' }, perfil: '', experiencias: [], formacao: [], competencias: [], idiomas: [],
    extras: [{ titulo: 'Carta de condução (ligeiros)' }, { titulo: 'Curso de Inglês' }, { titulo: 'Curso de Contabilidade', entidade: 'Escola X', ano: '2022' }],
  };
  const c = conducaoNosDados(cv);
  assert.equal(c.pessoal.conducao, 'Ligeiros');
  assert.deepEqual(c.extras.map((x) => x.titulo), ['Curso de Inglês', 'Curso de Contabilidade']);
  assert.equal(cv.extras.length, 3, 'o CV guardado não muda (a carta de candidatura lê-a dali)');
  for (const m of MODELOS) {
    const h = htmlCV(cv, { modelo: m.id });
    assert.match(h, /Carta de condução/, m.id);
    assert.match(h, /Ligeiros/, m.id);
    assert.doesNotMatch(h, /Carta de condução \(ligeiros\)/, m.id);
    assert.doesNotMatch(h, /Cursos e outras atividades/, `${m.id}: sem atividades não se fala em "atividades"`);
  }
});
