// Códigos de desbloqueio (pagamento por e-Mola confirmado à mão pelo dono).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { preparar, post, lerResposta } from './ajuda.mjs';
import codigo, { limparCodigo, novoCodigo } from '../servidor/rotas/codigo.mjs';
import validar from '../servidor/rotas/validar.mjs';
import config from '../servidor/rotas/config.mjs';

const SENHA = 'senha-do-dono-123';
const pedir = async (dados, ip = '1.1.1.1') => {
  const r = await codigo(new Request('http://local/api/codigo', { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip }, body: JSON.stringify(dados) }));
  return { status: r.status, ...(await lerResposta(r)) };
};

beforeEach(() => { preparar(); process.env.ADMIN_SENHA = SENHA; });

test('códigos: formato, letras que não se confundem e leitura tolerante', () => {
  for (let i = 0; i < 50; i++) assert.match(novoCodigo(), /^CV-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(limparCodigo('cv 7k4p q2xx'), 'CV-7K4P-Q2XX');
  assert.equal(limparCodigo('7K4PQ2XX'), 'CV-7K4P-Q2XX');
  assert.equal(limparCodigo('abc'), '');
});

test('códigos: só o dono gera (senha), o cliente usa uma vez e recebe acesso ao plano pago', async () => {
  assert.equal((await pedir({ acao: 'gerar', senha: 'errada', plano: 'carta' })).status, 401);
  const g = await pedir({ acao: 'gerar', senha: SENHA, plano: 'carta' });
  assert.equal(g.ok, true);
  assert.equal(g.preco, 199);
  const u = await pedir({ acao: 'usar', codigo: g.codigo.toLowerCase(), sessao: 'sessaoClienteA123456789' });
  assert.equal(u.pago, true);
  assert.equal(u.plano, 'carta');
  const v = await lerResposta(await validar(post('/api/validar', { token: u.token })));
  assert.equal(v.carta, true, 'o token serve para descarregar o CV e a carta');
  // a mesma sessão pode voltar a pedir; outra sessão não
  assert.equal((await pedir({ acao: 'usar', codigo: g.codigo, sessao: 'sessaoClienteA123456789' })).pago, true);
  const outra = await pedir({ acao: 'usar', codigo: g.codigo, sessao: 'sessaoClienteB123456789' });
  assert.equal(outra.status, 409);
  // passados 7 dias desde que foi usado, o código já não dá acesso (tudo recomeça)
  const { obterLoja } = await import('../servidor/loja.mjs');
  await obterLoja().guardar(`cod:recl:${g.codigo}`, { sessao: 'sessaoClienteA123456789', em: Date.now() - 8 * 24 * 3600 * 1000 }, 3600);
  assert.equal((await pedir({ acao: 'usar', codigo: g.codigo, sessao: 'sessaoClienteA123456789' })).status, 410);
  // a lista do dono mostra-o como usado
  const l = await pedir({ acao: 'listar', senha: SENHA });
  assert.equal(l.lista[0].codigo, g.codigo);
  assert.ok(l.lista[0].usado);
  assert.equal((await pedir({ acao: 'listar', senha: 'x' })).status, 401);
});

test('códigos: inventados não funcionam e muitas tentativas erradas bloqueiam o IP', async () => {
  const r = await pedir({ acao: 'usar', codigo: 'CV-AAAA-BBBB', sessao: 'sessaoClienteC123456789' }, '9.9.9.9');
  assert.equal(r.status, 404);
  for (let i = 0; i < 25; i++) await pedir({ acao: 'usar', codigo: `CV-AAAA-${String(i).padStart(4, 'X')}`, sessao: 'sessaoClienteC123456789' }, '9.9.9.9');
  const g = await pedir({ acao: 'gerar', senha: SENHA, plano: 'cv2' });
  const bloq = await pedir({ acao: 'usar', codigo: g.codigo, sessao: 'sessaoClienteC123456789' }, '9.9.9.9');
  assert.equal(bloq.status, 429, 'mesmo um código certo é recusado depois de demasiados erros');
  assert.equal((await pedir({ acao: 'usar', codigo: g.codigo, sessao: 'sessaoClienteD123456789' }, '2.2.2.2')).pago, true);
});

test('códigos: sem ADMIN_SENHA configurada, ninguém gera códigos; o número e-Mola vem no /api/config', async () => {
  delete process.env.ADMIN_SENHA;
  const r = await pedir({ acao: 'gerar', senha: '', plano: 'cv2' });
  assert.equal(r.status, 500);
  assert.match(r.erro, /ADMIN_SENHA/);
  const c = await lerResposta(await config(new Request('http://local/api/config')));
  assert.equal(c.emola.numero, '871768651');
  assert.equal(c.emola.nome, 'Rosario');
});

test('conta de amostra: só o dono (senha) recebe o token de demonstração, que desbloqueia CV + Carta', async () => {
  assert.equal((await pedir({ acao: 'demo', senha: 'errada', sessao: 'sessaoDemoDemo123456789' })).status, 401);
  assert.equal((await pedir({ acao: 'demo', senha: SENHA, sessao: 'x' })).status, 400);
  const d = await pedir({ acao: 'demo', senha: SENHA, sessao: 'sessaoDemoDemo123456789' });
  assert.equal(d.ok, true);
  const v = await lerResposta(await validar(post('/api/validar', { token: d.token })));
  assert.equal(v.carta, true);
});

test('funil: só o dono vê os números do percurso, somados pelos dias pedidos', async () => {
  const { default: evento } = await import('../servidor/rotas/evento.mjs');
  for (const etapa of ['whats_feito', 'whats_feito', 'analisou_cv']) {
    assert.equal((await evento(post('/api/evento', { etapa }))).status, 200);
  }
  assert.equal((await evento(post('/api/evento', { etapa: 'inventado' }))).status, 400);
  assert.equal((await codigo(post('/api/codigo', { acao: 'funil', senha: 'errada' }))).status, 401);
  const r = await lerResposta(await codigo(post('/api/codigo', { acao: 'funil', senha: SENHA, dias: 7 })));
  assert.equal(r.dias, 7);
  assert.equal(r.totais.whats_feito, 2);
  assert.equal(r.totais.analisou_cv, 1);
  assert.equal(r.totais.pagou, 0);
});

test('painel: "Códigos e-Mola usados" conta cada código uma só vez (pelo servidor)', async () => {
  const g = await pedir({ acao: 'gerar', senha: SENHA, plano: 'cv2' });
  for (let i = 0; i < 3; i++) assert.equal((await pedir({ acao: 'usar', codigo: g.codigo, sessao: 'sessaoPainelPainel12345' })).pago, true);
  const r = await pedir({ acao: 'funil', senha: SENHA, dias: 1 });
  assert.equal(r.totais.codigo_usado, 1, 'voltar a pedir o acesso não conta como novo pagamento');
  assert.equal(r.totais.pago_escalepay, 0);
});
