// Vercel: POST /api/evento (a lógica está em servidor/rotas/)
import rota from '../servidor/rotas/evento.mjs';
export const POST = (req) => rota(req);
