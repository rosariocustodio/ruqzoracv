// POST /api/validar { token } → confirma no servidor que o pagamento é verdadeiro
// antes de o navegador gerar um PDF sem marca de água.
// O token dura 7 dias para usar a IA; para voltar a descarregar o PDF aceitamos até 30 dias.
import { lerToken } from '../seguranca.mjs';
import { PLANOS } from '../planos.mjs';
import { json, lerJSON, exigirPOST, respostaErro, ErroHttp } from '../http.mjs';

const EXTRA_PDF_MS = 23 * 24 * 60 * 60 * 1000;

export default async (req) => {
  try {
    exigirPOST(req);
    const { token } = await lerJSON(req, 2048);
    const t = lerToken(token, Date.now() - EXTRA_PDF_MS);
    if (!t || !PLANOS[t.plano]) throw new ErroHttp(401, 'Pagamento não confirmado. Se já pagaste, fala connosco pelo WhatsApp.', 'token');
    return json(200, { ok: true, plano: t.plano, paginas: PLANOS[t.plano].paginas, carta: PLANOS[t.plano].carta });
  } catch (e) {
    return respostaErro(e);
  }
};
