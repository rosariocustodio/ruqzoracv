// Vercel: POST /api/webhook (a lógica está em servidor/rotas/)
import rota from '../servidor/rotas/webhook.mjs';
export const POST = (req) => rota(req);
