// POST /api/evento { etapa } → contador anónimo do percurso dos clientes.
// Serve para o dono ver onde as pessoas desistem (sem nenhum dado pessoal).
// Fica no Redis como funil:<dia>:<etapa> (guardado 180 dias).
import { obterLoja } from '../loja.mjs';
import { json, lerJSON, exigirPOST, respostaErro, ErroHttp } from '../http.mjs';

export const ETAPAS = ['analisou_cv', 'importou_cv', 'inicio_perguntas', 'fim_perguntas', 'ver_cv', 'escolheu_modelo', 'adicionou_foto', 'sem_foto', 'ir_pagamento', 'pagar_agora', 'carta_inicio', 'carta_pronta', 'clicou_pagar', 'pagou', 'pagou_codigo', 'metodo_mpesa', 'metodo_emola', 'emola_copiou', 'exemplo_cv_grande', 'exemplo_carta_grande', 'carta_estilo_cv', 'carta_estilo_tradicional', 'levar_cv2', 'levar_carta',
  // início do "Criar": já tem CV? e o que é mais importante (recrutadores / sistemas automáticos)
  'tem_cv_sim', 'tem_cv_nao', 'foco_recrutadores', 'foco_ats', 'foco_ambos',
  // toques no WhatsApp (o dono recebia mensagens sem saber de onde vinham)
  'whats_feito', 'whats_botao', 'whats_duvida', 'whats_duvida_cv', 'whats_ajuda_pagar', 'whats_lembrete', 'whats_comprovativo', 'whats_problema_pagamento',
  // chegou à pergunta do nome e dos contactos (antes contava como "começou as perguntas", o que estava errado)
  'deu_nome'];
// Contados SÓ pelo servidor (a verdade dos pagamentos); /api/evento recusa-os, ninguém os pode inflacionar.
export const ETAPAS_SERVIDOR = ['pago_escalepay', 'pago_escalepay_cv2', 'pago_escalepay_carta', 'codigo_usado'];
/** Dia na hora de Moçambique (UTC+2, sem hora de verão): "Hoje" no painel = o dia do dono. */
export const diaMaputo = (ms = Date.now()) => new Date(ms + 2 * 3600 * 1000).toISOString().slice(0, 10);
/** Conta uma etapa do lado do servidor (pagamento confirmado, código usado). Nunca estraga o pedido. */
export async function contarNoServidor(loja, etapa) {
  try { await loja.incrementar(`funil:${diaMaputo()}:${etapa}`, Number.MAX_SAFE_INTEGER, TTL); } catch { /* só estatística */ }
}
const TTL = 180 * 24 * 3600;

export default async (req) => {
  try {
    exigirPOST(req);
    const { etapa } = await lerJSON(req, 512);
    // etapas fixas, ou o modelo escolhido (ex.: "modelo_executivo") para saber que estilos vendem
    if (!ETAPAS.includes(etapa) && !/^modelo_[a-z]{3,15}$/.test(String(etapa))) throw new ErroHttp(400, 'Etapa desconhecida.', 'etapa');
    const dia = diaMaputo();
    await obterLoja().incrementar(`funil:${dia}:${etapa}`, Number.MAX_SAFE_INTEGER, TTL);
    return json(200, { ok: true });
  } catch (e) {
    return respostaErro(e);
  }
};
