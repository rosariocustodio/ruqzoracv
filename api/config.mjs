// Vercel: GET /api/config (a lógica está em servidor/rotas/)
import rota from '../servidor/rotas/config.mjs';
export const GET = (req) => rota(req);
