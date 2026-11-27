// Acesso ao Netlify Blobs (o nosso "caderno" de pagamentos e limites).
// Nos testes trocamos por uma versão em memória.
import { getStore } from '@netlify/blobs';

let fabrica = (nome) => getStore({ name: nome, consistency: 'strong' });

export function obterLoja(nome) {
  return fabrica(nome);
}

/** Só para testes. */
export function usarLojaDeTeste(novaFabrica) {
  fabrica = novaFabrica;
}

/** Loja em memória com a mesma interface que usamos do Netlify Blobs. */
export function criarLojaMemoria() {
  const lojas = new Map();
  return (nome) => {
    if (!lojas.has(nome)) lojas.set(nome, new Map());
    const m = lojas.get(nome);
    let versao = 0;
    return {
      async get(chave, opcoes) {
        if (!m.has(chave)) return null;
        const v = m.get(chave).valor;
        return opcoes?.type === 'json' ? JSON.parse(v) : v;
      },
      async getWithMetadata(chave, opcoes) {
        if (!m.has(chave)) return null;
        const { valor, etag } = m.get(chave);
        return { data: opcoes?.type === 'json' ? JSON.parse(valor) : valor, etag, metadata: {} };
      },
      async setJSON(chave, dados, opcoes = {}) {
        const atual = m.get(chave);
        if (opcoes.onlyIfNew && atual) return { modified: false };
        if (opcoes.onlyIfMatch && (!atual || atual.etag !== opcoes.onlyIfMatch)) return { modified: false };
        const etag = `e${++versao}`;
        m.set(chave, { valor: JSON.stringify(dados), etag });
        return { modified: true, etag };
      },
      async list({ prefix = '' } = {}) {
        return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, etag: m.get(key).etag })), directories: [] };
      },
      async delete(chave) {
        m.delete(chave);
      },
    };
  };
}

/**
 * Incrementa um contador com proteção contra escritas simultâneas.
 * Devolve o novo valor, ou null se o limite já foi atingido.
 */
export async function incrementar(loja, chave, limite, extra = {}) {
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const atual = await loja.getWithMetadata(chave, { type: 'json' });
    const n = atual?.data?.n || 0;
    if (n >= limite) return null;
    const novo = { ...extra, n: n + 1, atualizado: new Date().toISOString() };
    const r = atual
      ? await loja.setJSON(chave, novo, { onlyIfMatch: atual.etag })
      : await loja.setJSON(chave, novo, { onlyIfNew: true });
    if (r.modified) return n + 1;
  }
  throw new Error('Não foi possível atualizar o contador ' + chave);
}

export async function lerContador(loja, chave) {
  const atual = await loja.get(chave, { type: 'json' });
  return atual?.n || 0;
}
