// POST /api/verificar { sessao, telefone, plano }
// "Este número já pagou?" Se sim, reclama o pagamento para esta sessão
// (uma única vez) e devolve um token assinado.
import { PLANOS, cobre, modoTeste } from '../planos.mjs';
import { normalizarTelefone } from '../telefone.mjs';
import { sessaoValida, criarToken, VALIDADE_MS } from '../seguranca.mjs';
import { obterLoja, TTL } from '../loja.mjs';
import { json, lerJSON, exigirPOST, respostaErro, ErroHttp } from '../http.mjs';

const JANELA_MS = 6 * 60 * 60 * 1000; // pagamentos das últimas 6 horas

export default async (req) => {
  try {
    exigirPOST(req);
    const { sessao, telefone, plano, teste } = await lerJSON(req, 2048);
    if (!sessaoValida(sessao)) throw new ErroHttp(400, 'Sessão inválida. Recarrega a página.', 'sessao');
    if (!PLANOS[plano]) throw new ErroHttp(400, 'Plano inválido.', 'plano');
    // Modo de teste: desbloqueia sem pagamento (só enquanto modoTeste() estiver ligado).
    if (teste) {
      if (!modoTeste()) throw new ErroHttp(403, 'O modo de teste está desligado.', 'teste');
      return sucesso(sessao, { plano, pedido: `teste-${sessao}` });
    }
    // o número é opcional: primeiro procuram-se os pagamentos feitos a partir deste navegador
    // (a sessão vai no link de pagamento e a EscalePay devolve-a no aviso), depois os deste número
    const tel = telefone ? normalizarTelefone(telefone) : '';
    if (telefone && !tel) throw new ErroHttp(400, 'Número de telefone inválido.', 'telefone');

    const loja = obterLoja();
    const daSessao = new Set(await loja.membros(`pag:sess:${sessao}`));
    const pedidos = [...new Set([...daSessao, ...(tel ? await loja.membros(`pag:tel:${tel}`) : [])])];
    if (!pedidos.length) return json(200, { pago: false, motivo: 'nao_encontrado' });
    const registos = (await Promise.all(pedidos.slice(0, 20).map((id) => loja.obter(`pag:pedido:${id}`)))).filter(Boolean);
    const agora = Date.now();

    // 1) Esta sessão já tinha reclamado um destes pagamentos? Devolve o token outra vez,
    //    mas a contar desde o dia em que foi reclamado: passados 7 dias, o acesso terminou.
    for (const r of registos) {
      const dono = await loja.obter(`pag:recl:${r.pedido}`);
      if (dono?.sessao !== sessao) continue;
      const desde = Number(dono.em) || Number(r.recebido_em) || agora;
      if (agora - desde > VALIDADE_MS) return json(200, { pago: false, motivo: 'expirado', mensagem: MSG_EXPIRADO });
      return sucesso(sessao, r, desde);
    }

    // 2) Procura um pagamento recente, que cubra o plano e ainda livre.
    //    Preferimos o plano mais barato que serve e o pagamento mais antigo.
    const candidatos = registos
      .filter((r) => (daSessao.has(r.pedido) || agora - r.recebido_em <= JANELA_MS) && cobre(r.plano, plano))
      .sort((a, b) => PLANOS[a.plano].nivel - PLANOS[b.plano].nivel || a.recebido_em - b.recebido_em);

    for (const r of candidatos) {
      if (await loja.guardarSeNovo(`pag:recl:${r.pedido}`, { sessao, em: agora }, TTL.pagamento)) return sucesso(sessao, r);
    }

    if (candidatos.length) return json(200, { pago: false, motivo: 'usado', mensagem: 'Este pagamento já foi usado noutro CV.' });
    const recentes = registos.filter((r) => daSessao.has(r.pedido) || agora - r.recebido_em <= JANELA_MS);
    if (recentes.length) return json(200, { pago: false, motivo: 'plano_inferior', mensagem: 'Encontrámos o teu pagamento, mas de um plano mais barato do que o escolhido.' });
    return json(200, { pago: false, motivo: 'nao_encontrado' });
  } catch (e) {
    return respostaErro(e);
  }
};

const MSG_EXPIRADO = 'Os 7 dias de acesso deste pagamento terminaram. Para descarregar outra vez, faz um novo pagamento.';

function sucesso(sessao, r, desde = Date.now()) {
  const token = criarToken({ sessao, plano: r.plano, pedido: r.pedido }, desde);
  return json(200, { pago: true, token, plano: r.plano });
}
