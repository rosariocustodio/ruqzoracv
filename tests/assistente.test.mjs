import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sequencia, compilarCV, respostasNovas, noGenero } from '../public/assistente.js';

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
  assert.ok(!s.includes('fim0'), 'quem ainda trabalha lá não é perguntado quando saiu');
  assert.ok(s.includes('fim1'));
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
  assert.match(cv.perfil, /experiência como operadora de caixa/);
  assert.match(cv.perfil, /pontualidade e honestidade/);
  assert.doesNotMatch(cv.perfil.replace('12.ª', ''), /\d/, 'o perfil não tem números inventados');
});

test('assistente: sem experiência, o perfil fala do primeiro emprego', () => {
  const cv = compilarCV({ ...respostasNovas(), nivel: 'Licenciatura', curso: 'Gestão', anoForm: 'Ainda estou a estudar', temExp: 'Não', objetivo: 'Assistente administrativo' });
  assert.match(cv.perfil, /^Estou a frequentar a Licenciatura em Gestão e procuro o meu primeiro emprego\./);
  assert.equal(cv.formacao[0].fim, 'A frequentar');
  assert.equal(cv.experiencias.length, 0);
});
