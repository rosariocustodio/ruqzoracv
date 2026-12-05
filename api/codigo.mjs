// Vercel: POST /api/codigo (a lógica está em servidor/rotas/)
import rota from '../servidor/rotas/codigo.mjs';
export const POST = (req) => rota(req);
