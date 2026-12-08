// Pequenas ajudas para responder e ler pedidos com limites de tamanho.

export class ErroHttp extends Error {
  constructor(status, mensagem, codigo) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo || 'erro';
  }
}

export function json(status, dados, extra = {}) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}

export function respostaErro(e) {
  if (e instanceof ErroHttp) return json(e.status, { erro: e.message, codigo: e.codigo });
  console.error('[erro interno]', e);
  return json(500, { erro: 'Ocorreu um erro no servidor. Tenta de novo daqui a pouco.', codigo: 'interno' });
}

/** Lê o corpo como texto, recusando pedidos maiores que `maxBytes`. */
export async function lerTexto(req, maxBytes) {
  const declarado = Number(req.headers.get('content-length') || 0);
  if (declarado > maxBytes) throw new ErroHttp(413, 'Pedido demasiado grande.', 'grande');
  const texto = await req.text();
  if (Buffer.byteLength(texto, 'utf8') > maxBytes) throw new ErroHttp(413, 'Pedido demasiado grande.', 'grande');
  return texto;
}

export async function lerJSON(req, maxBytes) {
  const texto = await lerTexto(req, maxBytes);
  try {
    const dados = JSON.parse(texto);
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Error();
    return dados;
  } catch {
    throw new ErroHttp(400, 'Pedido inválido.', 'invalido');
  }
}

export function exigirPOST(req) {
  if (req.method !== 'POST') throw new ErroHttp(405, 'Método não permitido.', 'metodo');
}

export function ipDoPedido(req, context) {
  return (
    context?.ip ||
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'desconhecido'
  );
}

/**
 * Resposta "longa": começa a responder logo (status 200) e vai mandando
 * espaços a cada 3 s enquanto a IA trabalha. Assim a ligação não fica
 * "parada" (proxies e telemóveis podem cortar ligações silenciosas).
 * O JSON final vem no fim; espaços antes do JSON não estragam o JSON.parse.
 * Erros dentro do trabalho chegam como { erro, codigo }.
 */
export function respostaLonga(trabalho) {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      ctrl.enqueue(enc.encode(' '));
      const batida = setInterval(() => {
        try { ctrl.enqueue(enc.encode(' ')); } catch { /* já fechado */ }
      }, 3000);
      let resultado;
      try {
        resultado = await trabalho();
      } catch (e) {
        if (e instanceof ErroHttp) resultado = { erro: e.message, codigo: e.codigo };
        else {
          console.error('[erro IA]', e);
          resultado = { erro: 'A IA não conseguiu responder agora. Tenta de novo (não gastou nenhum uso).', codigo: 'ia' };
        }
      } finally {
        clearInterval(batida);
      }
      ctrl.enqueue(enc.encode(JSON.stringify(resultado)));
      ctrl.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
