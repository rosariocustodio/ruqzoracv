// Vercel: POST /api/ia (a lógica está em servidor/rotas/)
import rota from '../servidor/rotas/ia.mjs';
export const POST = (req) => rota(req);
