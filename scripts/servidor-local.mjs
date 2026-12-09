// Servidor local SÓ para testes (simula a Vercel): serve public/ e as funções /api/*.
// Usa armazenamento em memória e, sem GEMINI_API_KEY, uma IA falsa.
// Uso: node scripts/servidor-local.mjs [porta]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { usarLojaDeTeste, criarLojaMemoria } from '../servidor/loja.mjs';
import { usarGeminiDeTeste } from '../servidor/gemini.mjs';

const porta = Number(process.argv[2] || 8888);
Object.assign(process.env, {
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET || 'segredo-local',
  APP_SECRET: process.env.APP_SECRET || 'segredo-local-da-app-123456',
  PRODUCT_CV1: process.env.PRODUCT_CV1 || '1001',
  PRODUCT_CV2: process.env.PRODUCT_CV2 || '1002',
  PRODUCT_CARTA: process.env.PRODUCT_CARTA || '1003',
  SUPPORT_WHATSAPP: process.env.SUPPORT_WHATSAPP || '258840000000',
  ADMIN_SENHA: process.env.ADMIN_SENHA || 'senha-local-123',
  MODO_TESTE: process.env.MODO_TESTE || '0', // os testes e2e pagam a sério (webhook); MODO_TESTE=1 para o modo grátis
  IA_ATIVA: process.env.IA_ATIVA || '0', // como no lançamento: IA escondida (IA_ATIVA=1 para a testar)
});
usarLojaDeTeste(criarLojaMemoria());

if (!process.env.GEMINI_API_KEY) {
  process.env.GEMINI_API_KEY = 'falsa';
  usarGeminiDeTeste(async (_url, opcoes) => {
    const corpo = JSON.parse(opcoes.body);
    const sistema = corpo.systemInstruction.parts[0].text;
    let r;
    if (sistema.includes('diagnóstico')) {
      r = { resumo: 'CV com boa base, mas pouco detalhado.', encontrado: ['Contactos', 'Experiência em vendas'], falta: ['Perfil profissional'], melhorar: ['Descrever tarefas com verbos de ação'] };
    } else if (sistema.includes('carta de candidatura')) {
      r = { carta: { assunto: 'Candidatura para a vaga', saudacao: 'Exmos. Senhores,', paragrafos: ['Venho por este meio candidatar-me.', 'Tenho experiência na área.', 'Fico disponível para entrevista.'], despedida: 'Com os melhores cumprimentos,' } };
    } else {
      const dados = corpo.contents[0].parts[0].text;
      r = {
        pessoal: { nome: dados.includes('Ana') ? 'Ana Teste' : 'Nome Importado', titulo: 'Vendedora', email: 'ana@exemplo.co.mz', telefone: '84 000 0001', localidade: 'Maputo' },
        perfil: 'Profissional de vendas com experiência em atendimento ao cliente (texto melhorado pela IA falsa).',
        experiencias: [{ cargo: 'Vendedora', empresa: 'Loja Teste', local: 'Maputo', inicio: '2020', fim: 'Atual', tarefas: ['Atendi clientes em loja.', 'Organizei o stock.'] }],
        formacao: [{ curso: '12.ª classe', instituicao: 'Escola Secundária Teste', inicio: '2015', fim: '2017' }],
        competencias: ['Atendimento', 'Excel'], idiomas: [{ idioma: 'Português', nivel: 'Nativo' }], extras: [],
      };
    }
    await new Promise((ok) => setTimeout(ok, 300));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(r) }] } }] }));
  });
}

const rotas = {};
for (const nome of ['config', 'webhook', 'verificar', 'diagnostico', 'ia', 'evento', 'validar', 'codigo']) {
  const m = await import(`../servidor/rotas/${nome}.mjs`);
  rotas[`/api/${nome}`] = m.default;
}
const TIPOS = { '.jpg': 'image/jpeg', '.webp': 'image/webp', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${porta}`);
  const fn = rotas[url.pathname];
  if (fn) {
    const partes = [];
    for await (const p of req) partes.push(p);
    const corpo = Buffer.concat(partes);
    const pedido = new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : corpo });
    const resposta = await fn(pedido, { ip: req.socket.remoteAddress });
    res.writeHead(resposta.status, Object.fromEntries(resposta.headers));
    if (resposta.body) for await (const pedaco of resposta.body) res.write(pedaco);
    return res.end();
  }
  // pastas (ex.: /nota/) abrem o seu index.html, como na Cloudflare/Vercel
  const pedido = /^\/nota\/?$/.test(url.pathname) ? '/index.html' : url.pathname.endsWith('/') ? url.pathname + 'index.html' : extname(url.pathname) ? url.pathname : url.pathname + '/index.html';
  const caminho = normalize(join('public', pedido));
  if (!caminho.startsWith('public')) return res.writeHead(403).end();
  try {
    const dados = await readFile(caminho);
    res.writeHead(200, { 'content-type': TIPOS[extname(caminho)] || 'application/octet-stream' });
    res.end(dados);
  } catch {
    res.writeHead(404).end('Não encontrado');
  }
}).listen(porta, () => console.log(`CVCerto local em http://localhost:${porta}`));
