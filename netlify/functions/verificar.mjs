// POST /api/verificar { sessao, telefone, plano }
// "Este número já pagou?" Se sim, reclama o pagamento para esta sessão
// (uma única vez) e devolve um token assinado.
import { PLANOS, cobre } from '../lib/planos.mjs';
import { normalizarTelefone } from '../lib/telefone.mjs';
import { sessaoValida, criarToken } from '../lib/seguranca.mjs';
import { obterLoja } from '../lib/loja.mjs';
import { json, lerJSON, exigirPOST, respostaErro, ErroHttp } from '../lib/http.mjs';

const JANELA_MS = 6 * 60 * 60 * 1000; // pagamentos das últimas 6 horas

export default async (req) => {
  try {
    exigirPOST(req);
    const { sessao, telefone, plano } = await lerJSON(req, 2048);
    if (!sessaoValida(sessao)) throw new ErroHttp(400, 'Sessão inválida. Recarrega a página.', 'sessao');
    if (!PLANOS[plano]) throw new ErroHttp(400, 'Plano inválido.', 'plano');
    const tel = normalizarTelefone(telefone);
    if (!tel) throw new ErroHttp(400, 'Número de telefone inválido.', 'telefone');

    const loja = obterLoja('pagamentos');
    const { blobs } = await loja.list({ prefix: `tel/${tel}/` });
    const registos = (await Promise.all(blobs.map((b) => loja.get(b.key, { type: 'json' })))).filter(Boolean);
    const agora = Date.now();

    // 1) Esta sessão já tinha reclamado um destes pagamentos? Devolve o token outra vez.
    for (const r of registos) {
      const dono = await loja.get(`reclamado/${r.pedido}`, { type: 'json' });
      if (dono?.sessao === sessao) return sucesso(sessao, r);
    }

    // 2) Procura um pagamento recente, que cubra o plano e ainda livre.
    //    Preferimos o plano mais barato que serve e o pagamento mais antigo.
    const candidatos = registos
      .filter((r) => agora - r.recebido_em <= JANELA_MS && cobre(r.plano, plano))
      .sort((a, b) => PLANOS[a.plano].nivel - PLANOS[b.plano].nivel || a.recebido_em - b.recebido_em);

    for (const r of candidatos) {
      const res = await loja.setJSON(`reclamado/${r.pedido}`, { sessao, em: agora }, { onlyIfNew: true });
      if (res.modified) return sucesso(sessao, r);
    }

    if (candidatos.length) return json(200, { pago: false, motivo: 'usado', mensagem: 'Este pagamento já foi usado noutro CV.' });
    const recentes = registos.filter((r) => agora - r.recebido_em <= JANELA_MS);
    if (recentes.length) return json(200, { pago: false, motivo: 'plano_inferior', mensagem: 'Encontrámos um pagamento deste número, mas de um plano mais barato do que o escolhido.' });
    return json(200, { pago: false, motivo: 'nao_encontrado' });
  } catch (e) {
    return respostaErro(e);
  }
};

function sucesso(sessao, r) {
  const token = criarToken({ sessao, plano: r.plano, pedido: r.pedido });
  return json(200, { pago: true, token, plano: r.plano });
}

export const config = { path: '/api/verificar' };
