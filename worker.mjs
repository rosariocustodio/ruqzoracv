// Cloudflare Workers: serve o site (public/, pelos "static assets") e as funções /api/<nome>.
// A lógica é a mesma da Vercel (servidor/rotas/<nome>.mjs), por isso nada muda para o cliente.
import config from './servidor/rotas/config.mjs';
import webhook from './servidor/rotas/webhook.mjs';
import verificar from './servidor/rotas/verificar.mjs';
import diagnostico from './servidor/rotas/diagnostico.mjs';
import ia from './servidor/rotas/ia.mjs';
import evento from './servidor/rotas/evento.mjs';
import validar from './servidor/rotas/validar.mjs';
import codigo from './servidor/rotas/codigo.mjs';

const ROTAS = { config, webhook, verificar, diagnostico, ia, evento, validar, codigo };

export default {
  async fetch(req, env, ctx) {
    // as variáveis/segredos da Cloudflare passam para process.env, como na Vercel
    for (const [k, v] of Object.entries(env || {})) if (typeof v === 'string') process.env[k] = v;
    const { pathname } = new URL(req.url);
    const m = pathname.match(/^\/api\/([a-z]+)\/?$/);
    if (m) {
      const rota = ROTAS[m[1]];
      if (!rota) return new Response(JSON.stringify({ erro: 'Não encontrado.' }), { status: 404, headers: { 'content-type': 'application/json; charset=utf-8' } });
      return rota(req, { ip: req.headers.get('cf-connecting-ip') || '', waitUntil: (p) => ctx.waitUntil(p) });
    }
    // /nota (anúncio "nota grátis"): a mesma página, que abre logo no ecrã da nota
    if (/^\/nota\/?$/.test(pathname)) return env.ASSETS.fetch(new Request(new URL('/', req.url), req));
    return env.ASSETS.fetch(req);
  },
};
