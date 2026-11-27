// POST /api/diagnostico { texto } → diagnóstico grátis e curto.
// Limite: 2 por IP por dia. Texto cortado aos 12 000 caracteres.
import { obterLoja, lerContador, incrementar } from '../lib/loja.mjs';
import { hashIP } from '../lib/seguranca.mjs';
import { pedirJSON } from '../lib/gemini.mjs';
import { promptDiagnostico, normalizarDiagnostico } from '../lib/cv.mjs';
import { json, lerJSON, exigirPOST, respostaErro, ipDoPedido, respostaLonga, ErroHttp } from '../lib/http.mjs';

const LIMITE_DIA = 2;
const MAX_CARACTERES = 12000;

export default async (req, context) => {
  try {
    exigirPOST(req);
    const { texto } = await lerJSON(req, 80 * 1024);
    const limpo = (typeof texto === 'string' ? texto : '').replace(/\s+\n/g, '\n').trim().slice(0, MAX_CARACTERES);
    if (limpo.length < 80) throw new ErroHttp(400, 'O texto do CV é demasiado curto para analisar.', 'curto');

    const dia = new Date().toISOString().slice(0, 10);
    const chave = `diag/${dia}/${hashIP(ipDoPedido(req, context))}`;
    const loja = obterLoja('limites');
    if ((await lerContador(loja, chave)) >= LIMITE_DIA) {
      throw new ErroHttp(429, 'Já usaste os 2 diagnósticos grátis de hoje. Podes continuar e pagar para a IA organizar o teu CV.', 'limite');
    }

    return respostaLonga(async () => {
      const r = await pedirJSON(promptDiagnostico(limpo));
      const n = await incrementar(loja, chave, LIMITE_DIA);
      return { ok: true, diagnostico: normalizarDiagnostico(r), restantes: Math.max(0, LIMITE_DIA - (n ?? LIMITE_DIA)) };
    });
  } catch (e) {
    return respostaErro(e);
  }
};

export const config = { path: '/api/diagnostico' };
