// Leitura de CVs antigos SEM IA: tem de organizar bem e NUNCA inventar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { lerCV, diagnosticar } from '../public/importar.js';
import { compilarCV } from '../public/assistente.js';

const ler = (f) => readFileSync(new URL(`./cvs/${f}`, import.meta.url), 'utf8');
const norma = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Todos os textos que o leitor tirou do CV (os que vêm das palavras da pessoa). */
function textosTirados(R) {
  const v = [R.nome, R.telefone, R.email, R.cidade, R.nascimento, R.nacionalidade, R.estadoCivil, R.objetivo, R.perfilImportado, R.curso, R.escola];
  for (const e of R.exps || []) v.push(e.cargo, e.empresa, e.inicio, e.fim, ...(e.tarefas || []));
  v.push(...(R.competencias || []), ...(R.linguas || []), ...(R.cursos || []));
  for (const r of R.refs || []) v.push(r.nome, r.cargo, r.contacto);
  for (const f of R.formacoesExtra || []) v.push(f.instituicao, f.fim);
  return v.filter((x) => x && x !== 'Atual' && x !== 'A frequentar');
}

test('importar: NADA é inventado — tudo o que foi encontrado existe no CV original (4 CVs reais)', () => {
  for (const f of readdirSync(new URL('./cvs/', import.meta.url))) {
    const texto = ler(f);
    const { R } = lerCV(texto);
    for (const t of textosTirados(R)) {
      assert.ok(norma(texto).includes(norma(t)), `${f}: "${t}" não está no CV original`);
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
