// Testa o cliente do Upstash Redis (servidor/loja.mjs) contra um Redis falso
// que responde como a API REST do Upstash, e as entradas da Vercel em api/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { lojaRedis, usarLojaDeTeste } from '../servidor/loja.mjs';
import { preparar, evento, post } from './ajuda.mjs';

const dados = new Map();
const comandos = [];
const fetchOriginal = globalThis.fetch;

function executar([cmd, chave, ...resto]) {
  switch (cmd) {
    case 'GET': return typeof dados.get(chave) === 'string' ? dados.get(chave) : null;
    case 'SET': {
      if (resto.includes('NX') && dados.has(chave)) return null;
      dados.set(chave, resto[0]);
      return 'OK';
    }
    case 'SADD': { if (!dados.has(chave)) dados.set(chave, new Set()); const s = dados.get(chave); const n = s.has(resto[0]) ? 0 : 1; s.add(resto[0]); return n; }
    case 'SMEMBERS': return [...(dados.get(chave) || [])];
    case 'EXPIRE': return dados.has(chave) ? 1 : 0;
    case 'INCR': { const n = (Number(dados.get(chave)) || 0) + 1; dados.set(chave, String(n)); return n; }
    case 'DECR': { const n = (Number(dados.get(chave)) || 0) - 1; dados.set(chave, String(n)); return n; }
    default: throw new Error('comando não suportado ' + cmd);
  }
}

before(() => {
  globalThis.fetch = async (url, opcoes) => {
    if (!String(url).startsWith('https://redis.falso')) return fetchOriginal(url, opcoes);
    assert.equal(opcoes.headers.authorization, 'Bearer token-falso');
    const cmd = JSON.parse(opcoes.body);
    comandos.push(cmd);
    return new Response(JSON.stringify({ result: executar(cmd) }));
  };
});
after(() => { globalThis.fetch = fetchOriginal; });

test('Upstash: guardarSeNovo, conjuntos e contador com limite', async () => {
  process.env.KV_REST_API_URL = 'https://redis.falso/';
  process.env.KV_REST_API_TOKEN = 'token-falso';
  assert.equal(await lojaRedis.guardarSeNovo('a', { x: 1 }, 60), true);
  assert.equal(await lojaRedis.guardarSeNovo('a', { x: 2 }, 60), false);
  assert.deepEqual(await lojaRedis.obter('a'), { x: 1 });
  assert.equal(await lojaRedis.obter('nada'), null);
  await lojaRedis.juntarAoConjunto('c', 'p1', 60);
  await lojaRedis.juntarAoConjunto('c', 'p1', 60);
  assert.deepEqual(await lojaRedis.membros('c'), ['p1']);
  assert.equal(await lojaRedis.incrementar('n', 2, 60), 1);
  assert.equal(await lojaRedis.incrementar('n', 2, 60), 2);
  assert.equal(await lojaRedis.incrementar('n', 2, 60), null);
  assert.equal(await lojaRedis.lerNumero('n'), 2);
  assert.ok(comandos.some((c) => c[0] === 'SET' && c.includes('NX') && c.includes('EX')));
});

test('Vercel: webhook → verificar funciona de ponta a ponta com o Upstash', async () => {
  preparar();
  usarLojaDeTeste(lojaRedis);
  process.env.KV_REST_API_URL = 'https://redis.falso';
  process.env.KV_REST_API_TOKEN = 'token-falso';
  const webhook = await import('../api/webhook.mjs');
  const verificar = await import('../api/verificar.mjs');
  const config = await import('../api/config.mjs');
  assert.equal(typeof config.GET, 'function');

  const corpo = JSON.stringify(evento({ order_id: 'REDIS1' }));
  const assinatura = createHmac('sha256', process.env.WEBHOOK_SECRET).update(corpo).digest('hex');
  const r = await webhook.POST(new Request('http://x/api/webhook', { method: 'POST', headers: { 'x-escalepay-signature': assinatura }, body: corpo }));
  assert.equal(r.status, 200);
  const v = await (await verificar.POST(post('/api/verificar', { sessao: 'sessaoRedisAAAAAAAAAAA', telefone: '840000001', plano: 'cv1' }))).json();
  assert.equal(v.pago, true);
  const outra = await (await verificar.POST(post('/api/verificar', { sessao: 'sessaoRedisBBBBBBBBBBB', telefone: '840000001', plano: 'cv1' }))).json();
  assert.equal(outra.motivo, 'usado');
});

test('Upstash: sem variáveis da base de dados, dá um erro claro', async () => {
  delete process.env.KV_REST_API_URL;
  delete process.env.UPSTASH_REDIS_REST_URL;
  await assert.rejects(lojaRedis.obter('x'), /Upstash Redis/);
});
