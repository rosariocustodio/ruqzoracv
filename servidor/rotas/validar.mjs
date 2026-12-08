// POST /api/validar { token } → confirma no servidor que o pagamento é verdadeiro
// antes de o navegador gerar um PDF sem marca de água.
// O token dura 7 dias (pedido do dono): depois disso o PDF já não se descarrega e é preciso pagar de novo.
import { lerToken } from '../seguranca.mjs';
import { PLANOS, modoTeste } from '../planos.mjs';
import { json, lerJSON, exigirPOST, respostaErro, ErroHttp } from '../http.mjs';


export default async (req) => {
  try {
    exigirPOST(req);
    const { token } = await lerJSON(req, 2048);
    const t = lerToken(token);
    // desbloqueios do modo de teste deixam de valer quando os pagamentos estão ligados
    const deTeste = t && String(t.pedido || '').startsWith('teste-') && !modoTeste();
    if (!t || !PLANOS[t.plano] || deTeste) throw new ErroHttp(401, 'O teu acesso pago terminou ou não foi confirmado. Se pagaste há menos de 7 dias, fala connosco pelo WhatsApp.', 'token');
    return json(200, { ok: true, plano: t.plano, paginas: PLANOS[t.plano].paginas, carta: PLANOS[t.plano].carta });
  } catch (e) {
    return respostaErro(e);
  }
};
