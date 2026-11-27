// POST /api/webhook → a EscalePay avisa-nos de pagamentos.
// 1) valida a assinatura  2) ignora o que não interessa  3) regista o pagamento
// por número de telefone, sem duplicar (chave = order_id).
import { assinaturaWebhookValida } from '../lib/seguranca.mjs';
import { planoPorProduto } from '../lib/planos.mjs';
import { normalizarTelefone } from '../lib/telefone.mjs';
import { obterLoja } from '../lib/loja.mjs';
import { json, lerTexto, exigirPOST, respostaErro } from '../lib/http.mjs';

export default async (req) => {
  try {
    exigirPOST(req);
    const segredo = process.env.WEBHOOK_SECRET || '';
    if (!segredo) {
      console.error('[webhook] WEBHOOK_SECRET não está configurado');
      return json(500, { erro: 'configuração em falta' });
    }
    const corpo = await lerTexto(req, 64 * 1024);
    if (!assinaturaWebhookValida(corpo, req.headers, segredo)) {
      console.warn('[webhook] assinatura inválida');
      return json(401, { erro: 'assinatura inválida' });
    }

    let ev;
    try {
      ev = JSON.parse(corpo);
    } catch {
      return json(400, { erro: 'JSON inválido' });
    }

    if (ev?.event !== 'payment_confirmed') return json(200, { ok: true, ignorado: 'evento ' + String(ev?.event).slice(0, 40) });
    if (ev.test === true && process.env.ALLOW_TEST !== '1') return json(200, { ok: true, ignorado: 'teste' });

    const pedido = String(ev.order_id ?? '');
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(pedido)) return json(400, { erro: 'order_id inválido' });

    const plano = planoPorProduto(ev.product?.id);
    if (!plano) {
      console.warn('[webhook] produto desconhecido', ev.product?.id, pedido);
      return json(200, { ok: true, ignorado: 'produto desconhecido' });
    }

    const c = ev.customer || {};
    const telefones = [...new Set([c.customer_phone, c.customer_whatsapp, c.phone].map(normalizarTelefone).filter(Boolean))];
    const utm = ev.utm_content ?? ev.utm?.utm_content ?? ev.utms?.utm_content ?? ev.tracking?.utm_content ?? null;

    const registo = {
      pedido,
      plano,
      telefones,
      produto: String(ev.product?.id ?? ''),
      valor: Number(ev.payment?.amount) || 0,
      moeda: String(ev.payment?.currency ?? ''),
      metodo: String(ev.payment?.method ?? ''),
      teste: ev.test === true,
      utm_content: utm ? String(utm).slice(0, 80) : null,
      recebido_em: Date.now(),
    };

    const loja = obterLoja('pagamentos');
    const r = await loja.setJSON(`pedido/${pedido}`, registo, { onlyIfNew: true });
    // Mesmo num duplicado voltamos a escrever o índice por telefone, caso a
    // primeira tentativa tenha falhado a meio. Usamos o registo original.
    const original = r.modified ? registo : (await loja.get(`pedido/${pedido}`, { type: 'json' })) || registo;
    for (const tel of original.telefones || []) {
      await loja.setJSON(`tel/${tel}/${pedido}`, original);
    }
    if (!telefones.length) console.warn('[webhook] pagamento sem telefone', pedido);

    return json(200, { ok: true, duplicado: !r.modified });
  } catch (e) {
    return respostaErro(e);
  }
};

export const config = { path: '/api/webhook' };
