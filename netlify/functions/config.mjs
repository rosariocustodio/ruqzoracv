// GET /api/config → preços, links de checkout e WhatsApp (sem segredos).
import { PLANOS, linkCheckout } from '../lib/planos.mjs';
import { json } from '../lib/http.mjs';

export default async () => {
  const planos = Object.values(PLANOS).map((p) => ({
    id: p.id,
    nome: p.nome,
    preco: p.preco,
    paginas: p.paginas,
    carta: p.carta,
    checkout: linkCheckout(p.id),
  }));
  const whatsapp = String(process.env.SUPPORT_WHATSAPP || '').replace(/\D/g, '');
  return json(200, { planos, whatsapp, moeda: 'MT' }, { 'cache-control': 'public, max-age=60' });
};

export const config = { path: '/api/config' };
