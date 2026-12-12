import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { preparar, evento, pedidoWebhook, post, lerResposta, SEGREDO } from './ajuda.mjs';
import webhook from '../servidor/rotas/webhook.mjs';
import verificar from '../servidor/rotas/verificar.mjs';
import ia from '../servidor/rotas/ia.mjs';
import diagnostico from '../servidor/rotas/diagnostico.mjs';
import config from '../servidor/rotas/config.mjs';
import { normalizarTelefone } from '../servidor/telefone.mjs';
import { criarToken, lerToken } from '../servidor/seguranca.mjs';

const SESSAO_A = 'sessaoAAAAAAAAAAAAAAAA';
const SESSAO_B = 'sessaoBBBBBBBBBBBBBBBB';
let chamadasGemini;
beforeEach(() => { chamadasGemini = preparar(); });

// ---------- normalização do telefone ----------
test('telefone: normaliza Moçambique, Angola e formatos com símbolos', () => {
  assert.equal(normalizarTelefone('84 000 0001'), '258840000001');
  assert.equal(normalizarTelefone('+258 84-000-0001'), '258840000001');
  assert.equal(normalizarTelefone('00258840000001'), '258840000001');
  assert.equal(normalizarTelefone('258840000001'), '258840000001');
  assert.equal(normalizarTelefone('923 456 789'), '244923456789');
  assert.equal(normalizarTelefone('(+244) 923456789'), '244923456789');
  assert.equal(normalizarTelefone('123'), '');
  assert.equal(normalizarTelefone(null), '');
});

// ---------- webhook ----------
test('webhook: assinatura HMAC válida é aceite', async () => {
  const res = await webhook(pedidoWebhook(evento()));
  assert.equal(res.status, 200);
  assert.deepEqual(await lerResposta(res), { ok: true, duplicado: false });
});

test('webhook: aceita o formato sha256=<hex> e o header X-Webhook-Secret', async () => {
  const { createHmac } = await import('node:crypto');
  const dados = evento();
  const hex = createHmac('sha256', SEGREDO).update(JSON.stringify(dados)).digest('hex');
  assert.equal((await webhook(pedidoWebhook(dados, { assinatura: 'sha256=' + hex }))).status, 200);
  const res = await webhook(pedidoWebhook(evento({ order_id: 'ESC2' }), { assinatura: null, segredoTexto: SEGREDO }));
  assert.equal(res.status, 200);
});

test('webhook: assinatura inválida ou em falta é recusada (401) e nada é registado', async () => {
  assert.equal((await webhook(pedidoWebhook(evento(), { assinatura: 'abc123' }))).status, 401);
  assert.equal((await webhook(pedidoWebhook(evento(), { assinatura: null }))).status, 401);
  assert.equal((await webhook(pedidoWebhook(evento(), { assinatura: null, segredoTexto: 'errado' }))).status, 401);
  const v = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'cv1' })));
  assert.equal(v.pago, false);
});

test('webhook: corpo alterado depois de assinado é recusado', async () => {
  const { createHmac } = await import('node:crypto');
  const original = JSON.stringify(evento());
  const assinatura = createHmac('sha256', SEGREDO).update(original).digest('hex');
  const alterado = original.replace('1001', '1003');
  const req = new Request('http://local/api/webhook', { method: 'POST', headers: { 'x-escalepay-signature': assinatura }, body: alterado });
  assert.equal((await webhook(req)).status, 401);
});

test('webhook: duplicados (mesmo order_id) são tratados uma só vez', async () => {
  const r1 = await lerResposta(await webhook(pedidoWebhook(evento())));
  const r2 = await lerResposta(await webhook(pedidoWebhook(evento())));
  assert.equal(r1.duplicado, false);
  assert.equal(r2.duplicado, true);
});

test('webhook: eventos de teste são ignorados, a não ser com ALLOW_TEST=1', async () => {
  const r = await lerResposta(await webhook(pedidoWebhook(evento({ test: true }))));
  assert.equal(r.ignorado, 'teste');
  process.env.ALLOW_TEST = '1';
  const r2 = await lerResposta(await webhook(pedidoWebhook(evento({ test: true }))));
  assert.equal(r2.duplicado, false);
});

test('webhook: outros eventos e produtos desconhecidos são ignorados com 200', async () => {
  const r = await webhook(pedidoWebhook(evento({ event: 'payment_refused' })));
  assert.equal(r.status, 200);
  assert.match((await lerResposta(r)).ignorado, /evento/);
  const r2 = await lerResposta(await webhook(pedidoWebhook(evento({ product: { id: '999' }, payment: { amount: 123, currency: 'MZN', method: 'mpesa' } }))));
  assert.equal(r2.ignorado, 'produto desconhecido');
});

test('webhook: produto com ID diferente é reconhecido pelo valor (149/199 MT), nunca noutra moeda', async () => {
  const r = await lerResposta(await webhook(pedidoWebhook(evento({ order_id: 'PORVALOR', product: { id: '777' }, payment: { amount: 199, currency: 'MZN', method: 'mpesa' } }))));
  assert.equal(r.duplicado, false);
  const r2 = await lerResposta(await webhook(pedidoWebhook(evento({ order_id: 'PORVALOR2', product: { id: '777' }, payment: { amount: 249, currency: 'AOA', method: 'x' } }))));
  assert.equal(r2.ignorado, 'produto desconhecido');
  const { linkCheckout, planoPorValor } = await import('../servidor/planos.mjs');
  assert.equal(planoPorValor(149, 'MZN'), 'cv2');
  assert.equal(planoPorValor(199, 'MZN'), 'carta');
  assert.equal(planoPorValor(249, 'MZN'), null, 'o preço antigo já não conta');
  // Angola: os mesmos produtos com o preço em kwanzas
  assert.equal(planoPorValor(2100, 'AOA'), 'cv2');
  assert.equal(planoPorValor(2800, 'AOA'), 'carta');
  assert.equal(planoPorValor(199, 'AOA'), null);
  assert.equal(planoPorValor(2800, 'USD'), null);
  const antes = process.env.PRODUCT_CV2; delete process.env.PRODUCT_CV2;
  assert.equal(linkCheckout('cv2'), 'https://checkout.escalepay.com/3676943');
  process.env.PRODUCT_CV2 = antes;
});

// ---------- reclamar pagamento ----------
test('verificar: sem pagamento → pago:false', async () => {
  const r = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'cv1' })));
  assert.equal(r.pago, false);
  assert.equal(r.motivo, 'nao_encontrado');
});

test('verificar: a sessão que paga recebe token; outra sessão não pode usar o mesmo pagamento', async () => {
  await webhook(pedidoWebhook(evento()));
  const a = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '84 000 0001', plano: 'cv1' })));
  assert.equal(a.pago, true);
  assert.equal(a.plano, 'cv1');
  const t = lerToken(a.token);
  assert.equal(t.sessao, SESSAO_A);
  assert.equal(t.pedido, 'ESC20260530460582');

  const b = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_B, telefone: '840000001', plano: 'cv1' })));
  assert.equal(b.pago, false);
  assert.equal(b.motivo, 'usado');

  // A mesma sessão pode voltar a pedir (por ex. recarregou a página).
  const a2 = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'cv1' })));
  assert.equal(a2.pago, true);
  assert.ok(Math.abs(lerToken(a2.token).exp - t.exp) < 5000, 'o novo token não ganha mais 7 dias');

  // passados 7 dias desde que foi reclamado, a mesma sessão já não recebe token (tudo recomeça)
  const { obterLoja } = await import('../servidor/loja.mjs');
  await obterLoja().guardar('pag:recl:ESC20260530460582', { sessao: SESSAO_A, em: Date.now() - 8 * 24 * 3600 * 1000 }, 3600);
  const a3 = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'cv1' })));
  assert.equal(a3.pago, false);
  assert.equal(a3.motivo, 'expirado');
});

test('verificar: plano superior serve para plano inferior, mas não o contrário', async () => {
  await webhook(pedidoWebhook(evento({ order_id: 'BARATO', product: { id: '1001' } })));
  const r = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'cv2' })));
  assert.equal(r.pago, false);
  assert.equal(r.motivo, 'plano_inferior');

  await webhook(pedidoWebhook(evento({ order_id: 'CARO', product: { id: '1003' } })));
  const r2 = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'cv2' })));
  assert.equal(r2.pago, true);
  assert.equal(r2.plano, 'carta');
});

test('verificar: pagamentos com mais de 6 horas não contam', async () => {
  const agoraReal = Date.now;
  Date.now = () => agoraReal() - 7 * 60 * 60 * 1000;
  try { await webhook(pedidoWebhook(evento())); } finally { Date.now = agoraReal; }
  const r = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'cv1' })));
  assert.equal(r.pago, false);
});

test('verificar: dados inválidos dão 400', async () => {
  assert.equal((await verificar(post('/api/verificar', { sessao: 'curta', telefone: '840000001', plano: 'cv1' }))).status, 400);
  assert.equal((await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '12', plano: 'cv1' }))).status, 400);
  assert.equal((await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'ouro' }))).status, 400);
});

// ---------- IA ----------
test('IA: recusa sem token, com token falso ou expirado', async () => {
  assert.equal((await ia(post('/api/ia', { acao: 'melhorar', cv: {} }))).status, 401);
  assert.equal((await ia(post('/api/ia', { token: 'abc.def', acao: 'melhorar' }))).status, 401);
  const bom = criarToken({ sessao: SESSAO_A, plano: 'cv1', pedido: 'P1' });
  const [corpo] = bom.split('.');
  assert.equal((await ia(post('/api/ia', { token: corpo + '.' + '0'.repeat(64), acao: 'estado' }))).status, 401);
  const velho = criarToken({ sessao: SESSAO_A, plano: 'cv1', pedido: 'P1' }, Date.now() - 8 * 24 * 3600 * 1000);
  assert.equal((await ia(post('/api/ia', { token: velho, acao: 'estado' }))).status, 401);
  assert.equal(chamadasGemini.length, 0);
});

test('IA: com token funciona, conta usos e para aos 6', async () => {
  const token = criarToken({ sessao: SESSAO_A, plano: 'cv1', pedido: 'P1' });
  const cv = { pessoal: { nome: 'Ana', email: 'ana@x.co', foto: 'data:image/png;base64,AAAA' }, perfil: 'Trabalho bem.' };
  for (let i = 1; i <= 6; i++) {
    const r = await lerResposta(await ia(post('/api/ia', { token, acao: 'melhorar', cv })));
    assert.equal(r.ok, true);
    assert.equal(r.usosRestantes, 6 - i);
    assert.equal(r.cv.pessoal.email, 'ana@x.co', 'contactos não podem ser mudados pela IA');
  }
  assert.equal((await ia(post('/api/ia', { token, acao: 'melhorar', cv }))).status, 429);
  // a foto nunca é enviada ao Gemini
  assert.ok(!JSON.stringify(chamadasGemini[0].corpo).includes('base64'));
});

test('IA: carta só no plano com carta', async () => {
  const cv = { perfil: 'Contabilista.' };
  const t1 = criarToken({ sessao: SESSAO_A, plano: 'cv2', pedido: 'P2' });
  assert.equal((await ia(post('/api/ia', { token: t1, acao: 'carta', cv, vaga: 'Contabilista', empresa: 'Empresa X' }))).status, 403);
  const t2 = criarToken({ sessao: SESSAO_A, plano: 'carta', pedido: 'P3' });
  const r = await ia(post('/api/ia', { token: t2, acao: 'carta', cv, vaga: 'Contabilista', empresa: 'Empresa X' }));
  assert.equal(r.status, 200);
});

test('IA: se o Gemini falhar, o uso não é gasto', async () => {
  const { usarGeminiDeTeste } = await import('../servidor/gemini.mjs');
  usarGeminiDeTeste(async () => new Response('erro', { status: 500 }));
  const token = criarToken({ sessao: SESSAO_A, plano: 'cv1', pedido: 'P9' });
  const r = await lerResposta(await ia(post('/api/ia', { token, acao: 'melhorar', cv: { perfil: 'x' } })));
  assert.equal(r.codigo, 'ia');
  const e = await lerResposta(await ia(post('/api/ia', { token, acao: 'estado' })));
  assert.equal(e.usosRestantes, 6);
});

test('IA: pedidos demasiado grandes são recusados (413)', async () => {
  const token = criarToken({ sessao: SESSAO_A, plano: 'cv1', pedido: 'P1' });
  const res = await ia(post('/api/ia', { token, acao: 'organizar', texto: 'a'.repeat(100 * 1024) }));
  assert.equal(res.status, 413);
});

// ---------- diagnóstico grátis ----------
test('diagnóstico: 2 por IP por dia, e o texto é cortado aos 12 000 caracteres', async () => {
  const texto = 'Experiência em vendas e atendimento ao cliente. '.repeat(400);
  const contexto = { ip: '41.1.2.3' };
  for (let i = 0; i < 2; i++) {
    const r = await lerResposta(await diagnostico(post('/api/diagnostico', { texto }), contexto));
    assert.equal(r.ok, true);
  }
  assert.equal((await diagnostico(post('/api/diagnostico', { texto }), contexto)).status, 429);
  assert.equal((await diagnostico(post('/api/diagnostico', { texto }), { ip: '41.9.9.9' })).status, 200);
  const enviado = chamadasGemini[0].corpo.contents[0].parts[0].text;
  assert.ok(enviado.length < 12100);
});

// ---------- config ----------
test('config: devolve preços e links sem segredos', async () => {
  const r = await lerResposta(await config(new Request('http://local/api/config')));
  assert.deepEqual(r.planos.map((p) => p.preco), [149, 199], 'à venda: CV Profissional e CV + Carta');
  assert.deepEqual(r.planos.map((p) => p.id), ['cv2', 'carta']);
  assert.equal(r.planos[0].checkout, 'https://checkout.escalepay.com/1002');
  const texto = JSON.stringify(r);
  for (const s of ['segredo', 'chave-falsa']) assert.ok(!texto.includes(s));
});

// ---------- contador do percurso ----------
test('evento: conta etapas conhecidas por dia e recusa as desconhecidas', async () => {
  const { default: evento } = await import('../servidor/rotas/evento.mjs');
  const { obterLoja } = await import('../servidor/loja.mjs');
  assert.equal((await evento(post('/api/evento', { etapa: 'ver_cv' }))).status, 200);
  assert.equal((await evento(post('/api/evento', { etapa: 'ver_cv' }))).status, 200);
  assert.equal((await evento(post('/api/evento', { etapa: 'hack' }))).status, 400);
  const dia = new Date().toISOString().slice(0, 10);
  assert.equal(await obterLoja().lerNumero(`funil:${dia}:ver_cv`), 2);
});

// ---------- validar pagamento antes do PDF ----------
test('validar: só um token assinado pelo servidor desbloqueia o PDF (só 7 dias)', async () => {
  const { default: validar } = await import('../servidor/rotas/validar.mjs');
  const bom = criarToken({ sessao: SESSAO_A, plano: 'cv2', pedido: 'P1' });
  const r = await lerResposta(await validar(post('/api/validar', { token: bom })));
  assert.equal(r.ok, true);
  assert.equal(r.paginas, 2);
  assert.equal((await validar(post('/api/validar', { token: 'qualquer-coisa' }))).status, 401);
  assert.equal((await validar(post('/api/validar', {}))).status, 401);
  // pedido do dono: o acesso pago dura 7 dias, depois recomeça
  const recente = criarToken({ sessao: SESSAO_A, plano: 'cv1', pedido: 'P1' }, Date.now() - 6 * 24 * 3600 * 1000);
  assert.equal((await validar(post('/api/validar', { token: recente }))).status, 200, '6 dias depois ainda pode descarregar');
  const velho = criarToken({ sessao: SESSAO_A, plano: 'cv1', pedido: 'P1' }, Date.now() - 8 * 24 * 3600 * 1000);
  assert.equal((await validar(post('/api/validar', { token: velho }))).status, 401);
  // bug do dono: um desbloqueio antigo do modo de teste continuava a descarregar de graça
  const deTeste = criarToken({ sessao: SESSAO_A, plano: 'carta', pedido: `teste-${SESSAO_A}` });
  const antes = process.env.MODO_TESTE;
  process.env.MODO_TESTE = '0';
  assert.equal((await validar(post('/api/validar', { token: deTeste }))).status, 401, 'pagamentos ligados: token de teste não vale');
  process.env.MODO_TESTE = '1';
  assert.equal((await validar(post('/api/validar', { token: deTeste }))).status, 200);
  if (antes === undefined) delete process.env.MODO_TESTE; else process.env.MODO_TESTE = antes;
});

test('config: devolve o país do visitante (cabeçalho da Vercel) e não deixa guardar para todos', async () => {
  const ao = await config(new Request('http://local/api/config', { headers: { 'x-vercel-ip-country': 'AO' } }));
  assert.equal((await lerResposta(ao)).pais, 'AO');
  assert.match(ao.headers.get('cache-control'), /private/);
  assert.equal((await lerResposta(await config(new Request('http://local/api/config')))).pais, '');
});

test('IA: ao melhorar, dados pessoais e referências do cliente ficam iguais', async () => {
  const token = criarToken({ sessao: SESSAO_A, plano: 'cv1', pedido: 'P7' });
  const cv = {
    pessoal: { nome: 'Ana', nascimento: '12/03/1998', nacionalidade: 'Moçambicana', estadoCivil: 'Solteira', bi: '110100123456A' },
    perfil: 'Vendedora.',
    referencias: [{ nome: 'Dr. João Machava', cargo: 'Gerente', contacto: '84 111 2222' }],
    referenciasDisponiveis: false,
  };
  const r = await lerResposta(await ia(post('/api/ia', { token, acao: 'melhorar', cv })));
  assert.equal(r.ok, true);
  assert.equal(r.cv.pessoal.nascimento, '12/03/1998');
  assert.equal(r.cv.pessoal.bi, '110100123456A');
  assert.equal(r.cv.referencias[0].nome, 'Dr. João Machava');
  // o prompt pede à IA para não inventar estes dados
  assert.match(chamadasGemini.at(-1).corpo.systemInstruction.parts[0].text, /referências: copia-os SÓ se estiverem nos dados/);
});

test('config: a IA fica escondida salvo IA_ATIVA=1 (e com chave do Gemini)', async () => {
  const antes = { ia: process.env.IA_ATIVA, chave: process.env.GEMINI_API_KEY };
  try {
    delete process.env.IA_ATIVA;
    assert.equal((await lerResposta(await config(new Request('http://local/api/config')))).ia, false);
    process.env.IA_ATIVA = '1';
    process.env.GEMINI_API_KEY = 'chave-falsa';
    assert.equal((await lerResposta(await config(new Request('http://local/api/config')))).ia, true);
    process.env.GEMINI_API_KEY = '';
    assert.equal((await lerResposta(await config(new Request('http://local/api/config')))).ia, false, 'sem chave, nada de IA');
  } finally {
    if (antes.ia === undefined) delete process.env.IA_ATIVA; else process.env.IA_ATIVA = antes.ia;
    if (antes.chave === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = antes.chave;
  }
});

test('lançamento: sem MODO_TESTE na Vercel, os pagamentos estão ligados (nada grátis)', async () => {
  const { TESTE_GRATIS, modoTeste } = await import('../servidor/planos.mjs');
  const antes = process.env.MODO_TESTE; delete process.env.MODO_TESTE;
  assert.equal(TESTE_GRATIS, false);
  assert.equal(modoTeste(), false);
  if (antes !== undefined) process.env.MODO_TESTE = antes;
});

test('modo de teste: desbloqueia sem pagamento só enquanto está ligado (MODO_TESTE)', async () => {
  const antes = process.env.MODO_TESTE;
  const sessao = 'sessaoDeTesteGratis1234';
  try {
    process.env.MODO_TESTE = '1';
    assert.equal((await lerResposta(await config(new Request('http://local/api/config')))).teste, true);
    const r = await lerResposta(await verificar(post('/api/verificar', { sessao, plano: 'carta', teste: true })));
    assert.equal(r.pago, true);
    assert.equal(r.plano, 'carta');
    assert.equal(lerToken(r.token).plano, 'carta');
    // sem o pedido de teste, continua a exigir pagamento verdadeiro
    const sem = await lerResposta(await verificar(post('/api/verificar', { sessao, telefone: '840000999', plano: 'cv2' })));
    assert.equal(sem.pago, false);

    process.env.MODO_TESTE = '0';
    assert.equal((await lerResposta(await config(new Request('http://local/api/config')))).teste, false);
    const res = await verificar(post('/api/verificar', { sessao, plano: 'carta', teste: true }));
    assert.equal(res.status, 403);
  } finally {
    if (antes === undefined) delete process.env.MODO_TESTE; else process.env.MODO_TESTE = antes;
  }
});

test('sem APP_SECRET: desbloquear e descarregar dão um erro claro (falta configurar), não o erro genérico', async () => {
  const antes = process.env.APP_SECRET;
  const antesTeste = process.env.MODO_TESTE;
  try {
    process.env.MODO_TESTE = '1';
    delete process.env.APP_SECRET;
    const r = await verificar(post('/api/verificar', { sessao: 'sessaoSemSegredo123456', plano: 'cv2', teste: true }));
    assert.equal(r.status, 500);
    const d = await lerResposta(r);
    assert.equal(d.codigo, 'config');
    assert.match(d.erro, /APP_SECRET/);
  } finally {
    process.env.APP_SECRET = antes;
    if (antesTeste === undefined) delete process.env.MODO_TESTE; else process.env.MODO_TESTE = antesTeste;
  }
});

test('config: WhatsApp do dono por defeito (83 526 6062) e a variável da Vercel sobrepõe-se, mesmo sem 258', async () => {
  const config = (await import('../servidor/rotas/config.mjs')).default;
  const antes = process.env.SUPPORT_WHATSAPP;
  delete process.env.SUPPORT_WHATSAPP;
  assert.equal((await (await config(new Request('http://x/api/config'))).json()).whatsapp, '258835266062');
  process.env.SUPPORT_WHATSAPP = '84 000 0000';
  assert.equal((await (await config(new Request('http://x/api/config'))).json()).whatsapp, '258840000000');
  if (antes === undefined) delete process.env.SUPPORT_WHATSAPP; else process.env.SUPPORT_WHATSAPP = antes;
});

// Pergunta do dono: "e se a pessoa pagar com outro número?" — o link de pagamento leva a sessão (utm_content);
// quando a EscalePay a devolve no aviso, o CV desbloqueia sem número nenhum.
test('verificar: pagamento reconhecido pela sessão do link, mesmo pago com outro número (ou sem número)', async () => {
  await webhook(pedidoWebhook(evento({ order_id: 'PORSESSAO', utm_content: SESSAO_A, customer: { customer_phone: '849999999' } })));
  const a = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, plano: 'cv1' })));
  assert.equal(a.pago, true, 'sem número: reconhecido pela sessão');
  const a2 = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_A, telefone: '840000001', plano: 'cv1' })));
  assert.equal(a2.pago, true, 'com outro número escrito: continua reconhecido pela sessão');
  const b = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_B, plano: 'cv1' })));
  assert.equal(b.pago, false, 'outra sessão não apanha este pagamento');
  // sem utm devolvido pela EscalePay, o número continua a funcionar
  await webhook(pedidoWebhook(evento({ order_id: 'SEMUTM', customer: { customer_phone: '847777777' } })));
  const c = await lerResposta(await verificar(post('/api/verificar', { sessao: SESSAO_B, telefone: '84 777 7777', plano: 'cv1' })));
  assert.equal(c.pago, true);
});

test('config: em Angola os preços vêm em kwanzas e sem e-Mola; em Moçambique fica tudo igual', async () => {
  const ao = await lerResposta(await config(new Request('http://local/api/config', { headers: { 'x-vercel-ip-country': 'AO' } })));
  assert.equal(ao.moeda, 'Kz');
  assert.equal(ao.emola, null);
  assert.deepEqual(ao.planos.map((p) => p.preco), [2100, 2800]);
  assert.match(ao.planos[0].checkout, /checkout\.escalepay\.com/, 'os mesmos links de pagamento');
  const mz = await lerResposta(await config(new Request('http://local/api/config', { headers: { 'x-vercel-ip-country': 'MZ' } })));
  assert.equal(mz.moeda, 'MT');
  assert.deepEqual(mz.planos.map((p) => p.preco), [149, 199]);
  assert.ok(mz.emola);
  assert.deepEqual(ao.planos.map((p) => p.checkout), mz.planos.map((p) => p.checkout));
});

// ---------- Meta: API de Conversões ----------
test('webhook: avisa a Meta da compra (só com META_CAPI_TOKEN), telefone em hash, uma vez por pedido', async () => {
  const chamadas = [];
  const fetchAntes = globalThis.fetch;
  globalThis.fetch = async (url, op) => { chamadas.push({ url: String(url), corpo: JSON.parse(op.body) }); return new Response('{}', { status: 200 }); };
  try {
    delete process.env.META_CAPI_TOKEN;
    await webhook(pedidoWebhook(evento({ order_id: 'META0' })));
    assert.equal(chamadas.length, 0, 'sem token não envia nada');
    process.env.META_CAPI_TOKEN = 'tok-falso';
    assert.equal((await webhook(pedidoWebhook(evento({ order_id: 'META1' })))).status, 200);
    await webhook(pedidoWebhook(evento({ order_id: 'META1' }))); // duplicado
    assert.equal(chamadas.length, 1);
    const { url, corpo } = chamadas[0];
    assert.match(url, /graph\.facebook\.com\/v\d+\.\d+\/30230295476574838\/events/);
    const d = corpo.data[0];
    assert.equal(d.event_name, 'Purchase');
    assert.equal(d.event_id, 'META1');
    assert.equal(d.custom_data.currency, 'MZN');
    assert.equal(d.custom_data.value, 149);
    assert.ok(!JSON.stringify(corpo).includes('258840000001'), 'o telefone nunca vai em claro');
    assert.ok(!JSON.stringify(corpo).includes('João'), 'o nome não vai');
    assert.match(d.user_data.ph[0], /^[0-9a-f]{64}$/);
    // a Meta em baixo não estraga o pagamento
    globalThis.fetch = async () => { throw new Error('sem rede'); };
    assert.equal((await webhook(pedidoWebhook(evento({ order_id: 'META2' })))).status, 200);
  } finally {
    globalThis.fetch = fetchAntes;
    delete process.env.META_CAPI_TOKEN;
  }
});

// ---------- Meta: só os eventos que escolhemos; a compra vem da EscalePay ----------
test('pixel: sem eventos automáticos (botões/formulários) e sem Purchase no navegador', async () => {
  const { readFile } = await import('node:fs/promises');
  const px = await readFile(new URL('../public/pixel.js', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(px, /fbq\('set', 'autoConfig', false, PIXEL\)/);
  assert.ok(px.indexOf("'autoConfig'") < px.indexOf("fbq('init'"), 'autoConfig antes do init');
  assert.doesNotMatch(app, /pixel\('Purchase'/);
  assert.match(app, /pixel\('InitiateCheckout'/);
  // "Pagamento iniciado" só quando a pessoa vai MESMO pagar (abre a EscalePay / escolhe e-Mola),
  // nunca ao chegar ao ecrã do preço (era isso que dava InitiateCheckout sem visitas ao checkout)
  assert.doesNotMatch(app, /'ir_pagamento'\) pixel\('InitiateCheckout'/);
  // no M-Pesa/Angola o InitiateCheckout vem da EscalePay (ao abrir o checkout): o site não o repete
  assert.doesNotMatch(app, /'clicou_pagar'[^\n]*InitiateCheckout/);
  assert.match(app, /etapa === 'metodo_emola' && !E\.funil\?\.meta_ic/);
  // checkout no MESMO separador (o navegador do Facebook/Instagram perde separadores novos)
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /id="btn-pagar"[^>]*target="_blank"/);
  assert.doesNotMatch(html, /data-metodo="mpesa"[^>]*target="_blank"/);
  assert.doesNotMatch(app, /window\.open\(/);
  assert.match(app, /location\.href = url/);
});

test('telefone: Angola (9 dígitos a começar por 9, com ou sem +244) e Moçambique', () => {
  assert.equal(normalizarTelefone('923 456 789'), '244923456789');
  assert.equal(normalizarTelefone('+244 923 456 789'), '244923456789');
  assert.equal(normalizarTelefone('00244923456789'), '244923456789');
  assert.equal(normalizarTelefone('244923456789'), '244923456789');
  assert.equal(normalizarTelefone('84 123 4567'), '258841234567');
  assert.equal(normalizarTelefone('+258 87 176 8651'), '258871768651');
  assert.equal(normalizarTelefone('123'), '');
});

test('links de checkout dos 2 planos à venda (os produtos da EscalePay)', async () => {
  const { linkCheckout } = await import('../servidor/planos.mjs');
  const antes = { ...process.env };
  delete process.env.PRODUCT_CV2; delete process.env.PRODUCT_CARTA;
  try {
    assert.equal(linkCheckout('cv2'), 'https://checkout.escalepay.com/3676943');
    assert.equal(linkCheckout('carta'), 'https://checkout.escalepay.com/4274951');
  } finally { Object.assign(process.env, antes); }
});

// ---------- painel: números verdadeiros ----------
test('painel: pagamentos contados pelo servidor (só novos e não-teste) e /api/evento não os aceita de fora', async () => {
  const { default: rotaEvento, diaMaputo } = await import('../servidor/rotas/evento.mjs');
  const { obterLoja } = await import('../servidor/loja.mjs');
  // ninguém consegue inventar pagamentos pelo contador público
  for (const etapa of ['pago_escalepay', 'codigo_usado', 'pago_escalepay_cv2']) {
    assert.equal((await rotaEvento(post('/api/evento', { etapa }))).status, 400, etapa);
  }
  // o dia é o de Moçambique (UTC+2): 23:30 UTC já é o dia seguinte em Maputo
  assert.equal(diaMaputo(Date.UTC(2026, 11, 10, 23, 30)), '2026-12-11');
  assert.equal(diaMaputo(Date.UTC(2026, 11, 10, 21, 59)), '2026-12-10');
  const dia = diaMaputo();
  const antes = await obterLoja().lerNumero(`funil:${dia}:pago_escalepay`);
  const corpo = evento({ order_id: 'PAINEL-1', product: { id: '1003' }, payment: { amount: 199, currency: 'MZN', method: 'mpesa' } });
  assert.equal((await webhook(pedidoWebhook(corpo))).status, 200);
  assert.equal((await webhook(pedidoWebhook(corpo))).status, 200); // duplicado: não conta outra vez
  assert.equal((await webhook(pedidoWebhook({ ...corpo, order_id: 'PAINEL-T', test: true }))).status, 200); // teste: não conta
  assert.equal(await obterLoja().lerNumero(`funil:${dia}:pago_escalepay`), antes + 1);
  assert.equal(await obterLoja().lerNumero(`funil:${dia}:pago_escalepay_carta`) >= 1, true);
});
