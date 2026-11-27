// Vercel: POST /api/diagnostico (a lógica está em servidor/rotas/)
import rota from '../servidor/rotas/diagnostico.mjs';
export const POST = (req) => rota(req);
