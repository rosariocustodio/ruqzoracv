// POST /api/webhook → a EscalePay avisa-nos de pagamentos.
// 1) valida a assinatura  2) ignora o que não interessa  3) regista o pagamento
// por número de telefone, sem duplicar (chave = order_id).
import { assinaturaWebhookValida } from '../seguranca.mjs';
import { planoPorProduto, planoPorValor } from '../planos.mjs';
import { normalizarTelefone } from '../telefone.mjs';
import { obterLoja, TTL } from '../loja.mjs';
import { json, lerTexto, exigirPOST, respostaErro } from '../http.mjs';
import { enviarCompraMeta } from '../meta.mjs';
import { contarNoServidor } from './evento.mjs';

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

    const plano = planoPorProduto(ev.product?.id) || planoPorValor(ev.payment?.amount, ev.payment?.currency);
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

    const loja = obterLoja();
    const novo = await loja.guardarSeNovo(`pag:pedido:${pedido}`, registo, TTL.pagamento);
    // Mesmo num duplicado voltamos a escrever o índice por telefone, caso a
    // primeira tentativa tenha falhado a meio. Usamos o registo original.
    const original = novo ? registo : (await loja.obter(`pag:pedido:${pedido}`)) || registo;
    for (const tel of original.telefones || []) {
      await loja.juntarAoConjunto(`pag:tel:${tel}`, pedido, TTL.pagamento);
    }
    // o link de pagamento leva a sessão do navegador (utm_content): se a EscalePay a devolver, o CV
    // desbloqueia sozinho, seja qual for o número com que a pessoa pagou
    if (original.utm_content && /^[A-Za-z0-9_-]{16,64}$/.test(original.utm_content)) {
      await loja.juntarAoConjunto(`pag:sess:${original.utm_content}`, pedido, TTL.pagamento);
    }
    if (!telefones.length && !original.utm_content) console.warn('[webhook] pagamento sem telefone nem sessão', pedido);

    // avisa a Meta da compra (anúncios); uma falha aqui nunca estraga o pagamento
    if (novo) await enviarCompraMeta(registo);
    // painel do dono: o número verdadeiro de pagamentos (mesmo de quem não volta ao site)
    if (novo && !registo.teste) {
      await contarNoServidor(loja, 'pago_escalepay');
      await contarNoServidor(loja, `pago_escalepay_${plano === 'carta' ? 'carta' : 'cv2'}`);
    }

    return json(200, { ok: true, duplicado: !novo });
  } catch (e) {
    return respostaErro(e);
  }
};
