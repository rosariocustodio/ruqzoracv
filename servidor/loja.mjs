// O nosso "caderno" no servidor: Upstash Redis (ligado pela Vercel).
// Guarda SÓ registos de pagamentos e contadores de limites. Nunca dados do CV.
// Fala com o Redis pela API REST (sem bibliotecas extra).
// Nos testes usamos uma versão em memória com as mesmas funções.

function ligacao() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Base de dados (Upstash Redis) não está ligada ao projeto na Vercel.');
  return { url: url.replace(/\/$/, ''), token };
}

async function redis(...comando) {
  const { url, token } = ligacao();
  const r = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(comando),
    signal: AbortSignal.timeout(8000),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok || dados.error) throw new Error(`Redis ${comando[0]} falhou: ${dados.error || r.status}`);
  return dados.result;
}

const lerJSON = (v) => {
  if (v == null) return null;
  try { return JSON.parse(v); } catch { return null; }
};

export const lojaRedis = {
  async obter(chave) {
    return lerJSON(await redis('GET', chave));
  },
  async guardar(chave, valor, ttl) {
    await redis('SET', chave, JSON.stringify(valor), 'EX', String(ttl));
  },
  /** Guarda só se a chave ainda não existir. Devolve true se guardou. */
  async guardarSeNovo(chave, valor, ttl) {
    return (await redis('SET', chave, JSON.stringify(valor), 'NX', 'EX', String(ttl))) === 'OK';
  },
  async juntarAoConjunto(chave, membro, ttl) {
    await redis('SADD', chave, membro);
    await redis('EXPIRE', chave, String(ttl));
  },
  async membros(chave) {
    return (await redis('SMEMBERS', chave)) || [];
  },
  async lerNumero(chave) {
    return Number(await redis('GET', chave)) || 0;
  },
  /** Vários contadores num só pedido (MGET). */
  async lerNumeros(chaves) {
    if (!chaves.length) return [];
    return ((await redis('MGET', ...chaves)) || []).map((v) => Number(v) || 0);
  },
  /** Soma 1 sem passar do limite. Devolve o novo valor, ou null se o limite já foi atingido. */
  async incrementar(chave, limite, ttl) {
    const n = Number(await redis('INCR', chave));
    if (n === 1) await redis('EXPIRE', chave, String(ttl));
    if (n > limite) {
      await redis('DECR', chave);
      return null;
    }
    return n;
  },
};

export function criarLojaMemoria() {
  const m = new Map();
  return {
    async obter(chave) { return m.has(chave) ? JSON.parse(m.get(chave)) : null; },
    async guardar(chave, valor) { m.set(chave, JSON.stringify(valor)); },
    async guardarSeNovo(chave, valor) {
      if (m.has(chave)) return false;
      m.set(chave, JSON.stringify(valor));
      return true;
    },
    async juntarAoConjunto(chave, membro) {
      if (!m.has(chave)) m.set(chave, new Set());
      m.get(chave).add(membro);
    },
    async membros(chave) { return [...(m.get(chave) || [])]; },
    async lerNumero(chave) { return Number(m.get(chave)) || 0; },
    async lerNumeros(chaves) { return chaves.map((c) => Number(m.get(c)) || 0); },
    async incrementar(chave, limite) {
      const n = (Number(m.get(chave)) || 0) + 1;
      if (n > limite) return null;
      m.set(chave, String(n));
      return n;
    },
  };
}

let loja = lojaRedis;
export function obterLoja() {
  return loja;
}
/** Só para testes e para o servidor local. */
export function usarLojaDeTeste(nova) {
  loja = nova;
}

// Tempos de vida dos registos (em segundos)
export const TTL = {
  pagamento: 90 * 24 * 3600, // 90 dias
  diagnostico: 2 * 24 * 3600, // 2 dias
  usosIA: 30 * 24 * 3600, // 30 dias (o token só dura 7)
};
