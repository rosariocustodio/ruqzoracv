import { createHmac, timingSafeEqual } from 'node:crypto';
import { ErroHttp } from './http.mjs';

// ---------- comparações seguras ----------
export function iguaisSeguro(a, b) {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(String(b ?? ''));
  if (x.length !== y.length || x.length === 0) return false;
  return timingSafeEqual(x, y);
}

export function hmacHex(segredo, texto) {
  return createHmac('sha256', segredo).update(texto).digest('hex');
}

/**
 * Valida o webhook da EscalePay. Aceita:
 *  - X-EscalePay-Signature: HMAC-SHA256 (hex) do corpo, com o Secret Token
 *    (aceita também o formato "sha256=<hex>")
 *  - X-Webhook-Secret: o próprio segredo em texto (como na documentação)
 */
export function assinaturaWebhookValida(corpo, headers, segredo) {
  if (!segredo) return false;
  const assinatura = String(headers.get('x-escalepay-signature') || '').trim().toLowerCase().replace(/^sha256=/, '');
  if (assinatura && iguaisSeguro(assinatura, hmacHex(segredo, corpo))) return true;
  const textoSegredo = headers.get('x-webhook-secret');
  if (textoSegredo && iguaisSeguro(textoSegredo.trim(), segredo)) return true;
  return false;
}

// ---------- token de sessão paga ----------
// Formato: base64url(JSON) + "." + HMAC(APP_SECRET). É como um bilhete
// carimbado: só o nosso servidor sabe fazer o carimbo.

// pedido do dono: o acesso pago (descarregar, editar, IA) dura 7 dias; depois recomeça
export const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias

function segredoApp() {
  const s = process.env.APP_SECRET || '';
  // Erro claro (e não o genérico "Ocorreu um erro no servidor"): o dono vê logo o que falta configurar.
  if (s.length < 16) throw new ErroHttp(500, 'O site ainda não está totalmente configurado: falta a variável APP_SECRET na Vercel (mínimo 16 caracteres). Fala connosco pelo WhatsApp.', 'config');
  return s;
}

export function criarToken({ sessao, plano, pedido }, agora = Date.now()) {
  const dados = { s: sessao, p: plano, o: pedido, exp: agora + VALIDADE_MS };
  const corpo = Buffer.from(JSON.stringify(dados)).toString('base64url');
  return `${corpo}.${hmacHex(segredoApp(), corpo)}`;
}

/** Devolve { sessao, plano, pedido, exp } ou null se o token for inválido/expirado. */
export function lerToken(token, agora = Date.now()) {
  if (typeof token !== 'string' || token.length > 1000) return null;
  const [corpo, assinatura] = token.split('.');
  if (!corpo || !assinatura) return null;
  if (!iguaisSeguro(assinatura, hmacHex(segredoApp(), corpo))) return null;
  try {
    const d = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8'));
    if (!d || typeof d.exp !== 'number' || d.exp < agora) return null;
    return { sessao: d.s, plano: d.p, pedido: d.o, exp: d.exp };
  } catch {
    return null;
  }
}

/** Identificador de sessão gerado no navegador: 16 a 64 letras/números/-/_ */
export function sessaoValida(s) {
  return typeof s === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(s);
}

/** "Impressão digital" do IP, para não guardarmos o IP verdadeiro. */
export function hashIP(ip) {
  return hmacHex(process.env.APP_SECRET || 'sem-segredo', String(ip || 'desconhecido')).slice(0, 32);
}
