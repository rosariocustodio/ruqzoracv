// GET /api/config → preços, links de checkout, WhatsApp e país do visitante (sem segredos).
// O país vem do IP, dado pela Vercel no cabeçalho x-vercel-ip-country (não guardamos o IP).
import { PLANOS, linkCheckout, modoTeste, contaEmola } from '../planos.mjs';
import { json } from '../http.mjs';

export default async (req) => {
  const planos = Object.values(PLANOS).filter((p) => p.venda).map((p) => ({
    id: p.id,
    nome: p.nome,
    preco: p.preco,
    paginas: p.paginas,
    carta: p.carta,
    checkout: linkCheckout(p.id),
  }));
  const whatsapp = String(process.env.SUPPORT_WHATSAPP || '').replace(/\D/g, '');
  const cabecalho = String(req?.headers?.get('x-vercel-ip-country') || '').toUpperCase();
  const pais = /^[A-Z]{2}$/.test(cabecalho) ? cabecalho : '';
  // "private": a resposta muda conforme o país, por isso não pode ficar guardada para todos.
  // IA escondida por defeito: só aparece com IA_ATIVA=1 e a chave configurada (o código da IA continua lá).
  const ia = process.env.IA_ATIVA === '1' && Boolean(String(process.env.GEMINI_API_KEY || '').trim());
  return json(200, { planos, whatsapp, moeda: 'MT', pais, ia, teste: modoTeste(), emola: contaEmola() }, { 'cache-control': 'private, max-age=60', vary: 'x-vercel-ip-country' });
};
