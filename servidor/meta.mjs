// API de Conversões da Meta: o servidor avisa a Meta de cada compra confirmada pela EscalePay.
// Só vai o necessário: valor, moeda, nº do pedido (para não contar a dobrar com o Pixel) e o
// telefone/país em hash SHA-256 (a Meta nunca recebe o número em claro). Nada do CV.
// Só corre se houver o segredo META_CAPI_TOKEN (painel da Cloudflare/Vercel).
import { createHash } from 'node:crypto';

export const PIXEL_PADRAO = '30230295476574838';
const hash = (t) => createHash('sha256').update(String(t).trim().toLowerCase()).digest('hex');

export async function enviarCompraMeta(registo, { url = 'https://cvcerto.site/' } = {}) {
  const token = process.env.META_CAPI_TOKEN;
  if (!token || registo.teste) return false;
  const pixel = process.env.META_PIXEL_ID || PIXEL_PADRAO;
  const kz = /^(AOA|KZ)$/i.test(registo.moeda || '');
  const tel = registo.telefones || [];
  const pais = tel.some((t) => t.startsWith('244')) || kz ? 'ao' : 'mz';
  const corpo = {
    data: [{
      event_name: 'Purchase',
      event_time: Math.floor((registo.recebido_em || Date.now()) / 1000),
      event_id: registo.pedido,
      action_source: 'website',
      event_source_url: url,
      user_data: { ph: tel.map(hash), country: [hash(pais)] },
      custom_data: { value: Number(registo.valor) || 0, currency: kz ? 'AOA' : 'MZN', content_name: registo.plano },
    }],
  };
  if (process.env.META_TEST_CODE) corpo.test_event_code = process.env.META_TEST_CODE;
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.warn('[meta] resposta', r.status, (await r.text()).slice(0, 300));
    return r.ok;
  } catch (e) {
    console.warn('[meta] falhou', e?.message);
    return false;
  }
}
