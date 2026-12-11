// POST /api/codigo — códigos de desbloqueio (pagamento por e-Mola, confirmado à mão pelo dono).
//  { acao:'gerar', senha, plano }   → só o dono (ADMIN_SENHA): cria um código de uso único.
//  { acao:'listar', senha }         → só o dono: os códigos dos últimos 30 dias e se já foram usados.
//  { acao:'usar', codigo, sessao }  → o cliente: troca o código por um token (como um pagamento).
//  { acao:'demo', senha, sessao }   → só o dono: token da CONTA DE AMOSTRA (apresentações), plano CV + Carta.
// Os códigos ficam no Redis (cod:<CODIGO>), sem nenhum dado pessoal do cliente.
import { randomInt } from 'node:crypto';
import { PLANOS } from '../planos.mjs';
import { sessaoValida, criarToken, iguaisSeguro, hashIP, VALIDADE_MS } from '../seguranca.mjs';
import { obterLoja, TTL } from '../loja.mjs';
import { json, lerJSON, exigirPOST, respostaErro, ErroHttp, ipDoPedido } from '../http.mjs';
import { ETAPAS as ETAPAS_SITE, ETAPAS_SERVIDOR, diaMaputo, contarNoServidor } from './evento.mjs';
const ETAPAS = [...ETAPAS_SITE, ...ETAPAS_SERVIDOR];

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O, 1/I: não se confundem ao copiar
const MAX_ERROS_DIA = 20; // tentativas erradas por IP e por dia (senha ou código)

export function novoCodigo() {
  const parte = () => Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
  return `CV-${parte()}-${parte()}`;
}

/** Aceita "cv 7k4p q2xx", "CV7K4PQ2XX"… → "CV-7K4P-Q2XX" (ou '' se não tiver o formato). */
export function limparCodigo(t) {
  const s = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^CV/, '');
  return /^[A-Z0-9]{8}$/.test(s) ? `CV-${s.slice(0, 4)}-${s.slice(4)}` : '';
}

async function contarErro(loja, req, context) {
  const dia = new Date().toISOString().slice(0, 10);
  const n = await loja.incrementar(`lim:cod:${dia}:${hashIP(ipDoPedido(req, context))}`, MAX_ERROS_DIA, 2 * 24 * 3600);
  return n === null;
}
async function bloqueado(loja, req, context) {
  const dia = new Date().toISOString().slice(0, 10);
  return (await loja.lerNumero(`lim:cod:${dia}:${hashIP(ipDoPedido(req, context))}`)) >= MAX_ERROS_DIA;
}

async function exigirDono(loja, req, context, senha) {
  const certa = String(process.env.ADMIN_SENHA || '');
  if (certa.length < 8) throw new ErroHttp(500, 'Falta configurar a variável ADMIN_SENHA na Vercel (mínimo 8 caracteres).', 'config');
  if (await bloqueado(loja, req, context)) throw new ErroHttp(429, 'Demasiadas tentativas erradas hoje. Tenta amanhã.', 'limite');
  if (!iguaisSeguro(String(senha || ''), certa)) {
    await contarErro(loja, req, context);
    throw new ErroHttp(401, 'Senha errada.', 'senha');
  }
}

export default async (req, context) => {
  try {
    exigirPOST(req);
    const corpo = await lerJSON(req, 2048);
    const loja = obterLoja();

    if (corpo.acao === 'gerar') {
      await exigirDono(loja, req, context, corpo.senha);
      const plano = PLANOS[corpo.plano]?.venda ? corpo.plano : null;
      if (!plano) throw new ErroHttp(400, 'Plano inválido.', 'plano');
      let codigo = '';
      for (let i = 0; i < 5 && !codigo; i++) {
        const c = novoCodigo();
        if (await loja.guardarSeNovo(`cod:${c}`, { plano, criado: Date.now() }, TTL.pagamento)) codigo = c;
      }
      if (!codigo) throw new Error('Não foi possível criar um código único.');
      await loja.juntarAoConjunto('cod:lista', codigo, TTL.pagamento);
      return json(200, { ok: true, codigo, plano, nome: PLANOS[plano].nome, preco: PLANOS[plano].preco });
    }

    if (corpo.acao === 'listar') {
      await exigirDono(loja, req, context, corpo.senha);
      const codigos = (await loja.membros('cod:lista')).slice(-200);
      const lista = (await Promise.all(codigos.map(async (c) => {
        const r = await loja.obter(`cod:${c}`);
        if (!r) return null;
        const usado = await loja.obter(`cod:recl:${c}`);
        return { codigo: c, plano: r.plano, criado: r.criado, usado: usado?.em || null };
      }))).filter(Boolean).sort((a, b) => b.criado - a.criado).slice(0, 50);
      return json(200, { ok: true, lista });
    }

    if (corpo.acao === 'usar') {
      if (!sessaoValida(corpo.sessao)) throw new ErroHttp(400, 'Sessão inválida. Recarrega a página.', 'sessao');
      if (await bloqueado(loja, req, context)) throw new ErroHttp(429, 'Demasiadas tentativas erradas hoje. Fala connosco pelo WhatsApp.', 'limite');
      const codigo = limparCodigo(corpo.codigo);
      const r = codigo ? await loja.obter(`cod:${codigo}`) : null;
      if (!r || !PLANOS[r.plano]) {
        await contarErro(loja, req, context);
        throw new ErroHttp(404, 'Código não encontrado. Confirma as letras e os números.', 'codigo');
      }
      const dono = await loja.obter(`cod:recl:${codigo}`);
      if (dono && dono.sessao !== corpo.sessao) throw new ErroHttp(409, 'Este código já foi usado noutro CV.', 'usado');
      if (!dono) {
        if (await loja.guardarSeNovo(`cod:recl:${codigo}`, { sessao: corpo.sessao, em: Date.now() }, TTL.pagamento)) {
          await contarNoServidor(loja, 'codigo_usado'); // só a 1.ª vez que o código é usado
        } else {
          const d2 = await loja.obter(`cod:recl:${codigo}`);
          if (d2?.sessao !== corpo.sessao) throw new ErroHttp(409, 'Este código já foi usado noutro CV.', 'usado');
        }
      }
      // o acesso dura 7 dias desde que o código foi usado
      const desde = Number(dono?.em) || Date.now();
      if (Date.now() - desde > VALIDADE_MS) throw new ErroHttp(410, 'Os 7 dias de acesso deste código terminaram. Para descarregar outra vez, fala connosco pelo WhatsApp.', 'expirado');
      const token = criarToken({ sessao: corpo.sessao, plano: r.plano, pedido: `cod-${codigo}` }, desde);
      return json(200, { pago: true, token, plano: r.plano });
    }

    // números do percurso dos clientes (só contadores anónimos), para o painel do dono
    if (corpo.acao === 'funil') {
      await exigirDono(loja, req, context, corpo.senha);
      const dias = [1, 7, 30].includes(Number(corpo.dias)) ? Number(corpo.dias) : 7;
      const datas = Array.from({ length: dias }, (_, i) => diaMaputo(Date.now() - i * 86400000));
      const chaves = datas.flatMap((d) => ETAPAS.map((e) => `funil:${d}:${e}`));
      const valores = await loja.lerNumeros(chaves);
      const totais = Object.fromEntries(ETAPAS.map((e) => [e, 0]));
      valores.forEach((v, i) => { totais[ETAPAS[i % ETAPAS.length]] += v; });
      return json(200, { ok: true, dias, totais });
    }

    if (corpo.acao === 'demo') {
      await exigirDono(loja, req, context, corpo.senha);
      if (!sessaoValida(corpo.sessao)) throw new ErroHttp(400, 'Sessão inválida.', 'sessao');
      const token = criarToken({ sessao: corpo.sessao, plano: 'carta', pedido: 'demo' });
      return json(200, { ok: true, token, plano: 'carta' });
    }

    throw new ErroHttp(400, 'Ação inválida.', 'acao');
  } catch (e) {
    return respostaErro(e);
  }
};
