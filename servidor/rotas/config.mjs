export const WHATSAPP_PADRAO = '258835266062';
// GET /api/config → preços, links de checkout, WhatsApp e país do visitante (sem segredos).
// O país vem do IP, dado pela Vercel no cabeçalho x-vercel-ip-country (não guardamos o IP).
import { PLANOS, linkCheckout, modoTeste, contaEmola } from '../planos.mjs';
import { json } from '../http.mjs';

export default async (req) => {
  // Vercel: x-vercel-ip-country; Cloudflare: cf-ipcountry
  const cabecalho = String(req?.headers?.get('x-vercel-ip-country') || req?.headers?.get('cf-ipcountry') || '').toUpperCase();
  const pais = /^[A-Z]{2}$/.test(cabecalho) ? cabecalho : '';
  // Angola: os mesmos produtos (venda internacional na EscalePay), preços em kwanzas,
  // pagos por Multicaixa Express ou Referência — sem M-Pesa nem e-Mola
  const ao = pais === 'AO';
  const planos = Object.values(PLANOS).filter((p) => p.venda).map((p) => ({
    id: p.id,
    nome: p.nome,
    preco: ao && p.precoAO ? p.precoAO : p.preco,
    paginas: p.paginas,
    carta: p.carta,
    checkout: linkCheckout(p.id),
  }));
  // WhatsApp do dono (83 526 6062); a variável SUPPORT_WHATSAPP na Vercel sobrepõe-se.
  let whatsapp = String(process.env.SUPPORT_WHATSAPP || WHATSAPP_PADRAO).replace(/\D/g, '').replace(/^00/, '');
  if (/^8\d{8}$/.test(whatsapp)) whatsapp = '258' + whatsapp;
  // "private": a resposta muda conforme o país, por isso não pode ficar guardada para todos.
  // IA escondida por defeito: só aparece com IA_ATIVA=1 e a chave configurada (o código da IA continua lá).
  const ia = process.env.IA_ATIVA === '1' && Boolean(String(process.env.GEMINI_API_KEY || '').trim());
  return json(200, { planos, whatsapp, moeda: ao ? 'Kz' : 'MT', pais, ia, teste: modoTeste(), emola: ao ? null : contaEmola() }, { 'cache-control': 'private, max-age=60', vary: 'x-vercel-ip-country, cf-ipcountry' });
};
