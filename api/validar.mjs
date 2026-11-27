// Vercel: POST /api/validar (a lógica está em servidor/rotas/)
import rota from '../servidor/rotas/validar.mjs';
export const POST = (req) => rota(req);
