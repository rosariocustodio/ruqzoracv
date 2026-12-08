// POST /api/ia { token, acao, ... } → IA completa (só depois de pagar).
// acao: "estado" | "organizar" (texto) | "melhorar" (cv) | "carta" (cv, vaga, empresa, notas)
// Limite: 6 usos por pagamento. Um uso só conta quando a IA responde bem.
import { PLANOS, modoTeste } from '../planos.mjs';
import { lerToken } from '../seguranca.mjs';
import { obterLoja, TTL } from '../loja.mjs';
import { pedirJSON } from '../gemini.mjs';
import { normalizarCV, normalizarCarta, promptOrganizar, promptMelhorar, promptCarta } from '../cv.mjs';
import { json, lerJSON, exigirPOST, respostaErro, respostaLonga, ErroHttp } from '../http.mjs';

const LIMITE_USOS = 6;
const curto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function temConteudo(cv) {
  return Boolean(cv.perfil || cv.experiencias.length || cv.formacao.length || cv.competencias.length);
}

export default async (req) => {
  try {
    exigirPOST(req);
    const corpo = await lerJSON(req, 80 * 1024);
    const t = lerToken(corpo.token);
    if (!t || (String(t.pedido || '').startsWith('teste-') && !modoTeste())) throw new ErroHttp(401, 'Pagamento não confirmado ou sessão expirada.', 'token');
    const plano = PLANOS[t.plano];
    if (!plano) throw new ErroHttp(401, 'Token inválido.', 'token');

    const loja = obterLoja();
    const chave = `lim:ia:${t.pedido}`;
    const usados = await loja.lerNumero(chave);
    const restantes = Math.max(0, LIMITE_USOS - usados);

    if (corpo.acao === 'estado') return json(200, { ok: true, plano: t.plano, usosRestantes: restantes });
    if (restantes <= 0) throw new ErroHttp(429, 'Já usaste os 6 pedidos à IA deste CV. Podes continuar a editar à mão, ou falar connosco pelo WhatsApp.', 'limite');

    let pedido;
    let tratar;
    if (corpo.acao === 'organizar') {
      const texto = curto(corpo.texto, 15000);
      if (texto.length < 50) throw new ErroHttp(400, 'O texto do CV é demasiado curto.', 'curto');
      pedido = promptOrganizar(texto, t.plano);
      tratar = (r) => ({ cv: normalizarCV(r) });
    } else if (corpo.acao === 'melhorar') {
      const cv = normalizarCV(corpo.cv);
      if (!temConteudo(cv)) throw new ErroHttp(400, 'Preenche primeiro o teu CV.', 'vazio');
      pedido = promptMelhorar(cv, t.plano);
      // Os contactos são do cliente: a IA não os pode mudar (só o título profissional).
      tratar = (r) => {
        const novo = normalizarCV(r);
        novo.pessoal = { ...cv.pessoal, titulo: novo.pessoal.titulo || cv.pessoal.titulo };
        // Referências são do cliente: a IA não as muda.
        novo.referencias = cv.referencias;
        novo.referenciasDisponiveis = cv.referenciasDisponiveis;
        return { cv: novo };
      };
    } else if (corpo.acao === 'carta') {
      if (!plano.carta) throw new ErroHttp(403, 'A carta de candidatura só está incluída no plano CV + Carta.', 'plano');
      const cv = normalizarCV(corpo.cv);
      const vaga = curto(corpo.vaga, 150);
      const empresa = curto(corpo.empresa, 150);
      if (!vaga || !empresa) throw new ErroHttp(400, 'Indica a vaga e a empresa.', 'vaga');
      if (!temConteudo(cv)) throw new ErroHttp(400, 'Preenche primeiro o teu CV.', 'vazio');
      pedido = promptCarta(cv, vaga, empresa, curto(corpo.notas, 600));
      tratar = (r) => ({ carta: normalizarCarta(r) });
    } else {
      throw new ErroHttp(400, 'Ação desconhecida.', 'acao');
    }

    return respostaLonga(async () => {
      const r = await pedirJSON(pedido);
      const resultado = tratar(r);
      const n = await loja.incrementar(chave, LIMITE_USOS, TTL.usosIA);
      return { ok: true, ...resultado, usosRestantes: Math.max(0, LIMITE_USOS - (n ?? LIMITE_USOS)) };
    });
  } catch (e) {
    return respostaErro(e);
  }
};
