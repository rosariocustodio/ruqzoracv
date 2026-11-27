// Vercel: POST /api/verificar (a lógica está em servidor/rotas/)
import rota from '../servidor/rotas/verificar.mjs';
export const POST = (req) => rota(req);
