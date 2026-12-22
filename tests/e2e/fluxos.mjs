// Teste "de ponta a ponta" num navegador a sério (Playwright + Chromium), em ecrã de telemóvel.
// Usa o servidor local com IA falsa. Uso: npm run test:e2e
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const PORTA = 8899;
// E2E_BASE=http://localhost:8787 corre os testes contra um servidor já ligado (ex.: wrangler dev, como na Cloudflare)
const BASE = process.env.E2E_BASE || `http://localhost:${PORTA}`;
const PASTA = process.env.E2E_PASTA || 'tests/e2e/saida';
await mkdir(PASTA, { recursive: true });

const servidor = process.env.E2E_BASE ? null : spawn(process.execPath, ['scripts/servidor-local.mjs', String(PORTA)], { stdio: ['ignore', 'pipe', 'inherit'] });
if (servidor) await new Promise((ok) => servidor.stdout.once('data', ok));

async function pagar(orderId, telefone, produto, sessao) {
  const corpo = JSON.stringify({ event: 'payment_confirmed', order_id: orderId, test: false, ...(sessao ? { utm_content: sessao } : {}), customer: { customer_phone: telefone }, product: { id: produto }, payment: { amount: 149, currency: 'MZN', method: 'mpesa' } });
  const r = await fetch(`${BASE}/api/webhook`, { method: 'POST', headers: { 'x-escalepay-signature': createHmac('sha256', 'segredo-local').update(corpo).digest('hex') }, body: corpo });
  assert.equal(r.status, 200);
}

async function textoDoPDF(buf) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  let t = '';
  for (let i = 1; i <= doc.numPages; i++) t += (await (await doc.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ') + '\n';
  return t;
}

function contarPaginasPDF(buf) {
  return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
}

const navegador = await chromium.launch();
// A "nota do CV" está escondida para os clientes até haver IA (localStorage 'cvcerto-nota'). Os passos antigos
// da nota continuam a testá-la ligada; o passo "nota escondida" abre um contexto com { semNota: true }.
const novoContextoOriginal = navegador.newContext.bind(navegador);
navegador.newContext = async (opcoes = {}) => {
  const { semNota, ...resto } = opcoes;
  const c = await novoContextoOriginal(resto);
  if (!semNota) await c.addInitScript(() => { try { localStorage.setItem('cvcerto-nota', '1'); } catch {} });
  return c;
};
const erros = [];
let ok = 0;
async function passo(nome, fn) {
  try { await fn(); ok++; console.log('ok -', nome); } catch (e) { console.log('FALHOU -', nome, '\n', e); erros.push(nome); }
}

try {
  // ---------------- Caminho A: criar do zero ----------------
  const ctx = await navegador.newContext({ ...devices['Pixel 5'], acceptDownloads: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push('erro JS: ' + e.message));
  await p.goto(BASE);

  await passo('página de vendas mostra título, preços e exemplo', async () => {
    await p.waitForSelector('#previa-exemplo .cv');
    assert.match(await p.textContent('h1'), /currículo profissional do zero/);
    // o preço só aparece depois da "mágica" (CV pronto), nunca na página de vendas
    assert.doesNotMatch(await p.textContent('#ecra-inicio'), /\d+\s*MT\b/, 'sem preços na página de vendas');
    assert.match(await p.textContent('.selo-heroi'), /Currículo pronto em 5 minutos/);
    assert.ok(await p.$('#previa-exemplo .cv'));
    assert.ok(await p.isVisible('[data-whatsapp]'));
    // avaliações reais: 4 cartões, primeiro nome + cidade, sem números de telefone
    assert.equal(await p.$$eval('#avaliacoes .avaliacao', (e) => e.length), 4);
    assert.doesNotMatch(await p.textContent('#avaliacoes'), /\d{6,}/, 'sem números de telefone nas avaliações');
    assert.ok(!(await p.$eval('.barra-cta', (e) => e.classList.contains('visivel'))), 'no topo não tapa o exemplo');
    await p.$eval('#avaliacoes', (e) => e.scrollIntoView());
    await p.waitForSelector('.barra-cta.visivel');
    // botão verde fixo do WhatsApp no canto inferior direito, sem tapar a barra "Criar o meu CV"
    assert.ok(await p.isVisible('.whats-fixo'), 'botão fixo do WhatsApp visível');
    assert.match(await p.getAttribute('.whats-fixo', 'href'), /^https:\/\/wa\.me\/258840000000/);
    const [wf, bc] = await p.evaluate(() => ['.whats-fixo', '.barra-cta .btn'].map((q) => document.querySelector(q).getBoundingClientRect().toJSON()));
    assert.ok(wf.left >= bc.right, 'o botão do WhatsApp não tapa o botão "Criar o meu CV"');
    assert.ok(wf.right <= await p.evaluate(() => innerWidth) && wf.bottom > 0, 'no canto, dentro do ecrã');
    await p.evaluate(() => window.scrollTo(0, 0));
    // a página nunca desliza para o lado no telemóvel
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'sem deslize horizontal da página');
    // exemplo: CV (Azul Executivo) e, ao deslizar, a carta no MESMO modelo, com assinatura
    assert.ok(await p.$('#previa-exemplo .cv-azul'), 'CV de exemplo no modelo Azul Executivo');
    assert.ok(await p.$('#previa-exemplo-carta .cv-carta-azul'), 'carta de exemplo igual ao CV (Azul Executivo)');
    assert.ok(await p.$('#previa-exemplo-carta .assin-rubrica'), 'carta de exemplo com assinatura');
    // pedido do dono (dez. 2026): topo simples, claro — sem "antes e depois", sem lista de vantagens, sem etiquetas
    assert.equal(await p.$('#antes-depois'), null, 'sem "antes e depois" no topo');
    assert.equal(await p.$('.heroi .confianca, .heroi .chip'), null, 'topo sem lista nem etiquetas');
    assert.equal(await p.$eval('.heroi', (e) => getComputedStyle(e).backgroundColor), 'rgb(255, 255, 255)', 'topo em modo claro');
    // o estilo do título da página não pode mexer no nome do CV de exemplo (ficava escuro sobre a faixa escura)
    const corNome = await p.$eval('#previa-exemplo h1', (e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));
    assert.ok(corNome.every((c) => c > 200), `nome do exemplo claro sobre a faixa escura (${corNome})`);
    // dead clicks (Clarity): tocar no exemplo abre-o em grande; "voltar" fecha
    await p.click('#ex-carrossel .papel >> nth=0');
    await p.waitForSelector('.ver-grande #previa-grande .cv');
    await p.goBack();
    await p.waitForSelector('.ver-grande', { state: 'detached' });
    // IA escondida (IA_ATIVA desligado): nada na página fala da IA
    assert.equal((await (await fetch(`${BASE}/api/config`)).json()).ia, false, 'IA desligada por defeito');
    assert.ok(await p.evaluate(() => ![...document.querySelectorAll('details')].some((d) => !d.hidden && /A IA inventa/.test(d.textContent))), 'pergunta da IA escondida');
    await p.$eval('#ex-carrossel', (c) => c.scrollTo({ left: c.clientWidth }));
    await p.waitForFunction(() => document.querySelector('.ex-aba.ativa')?.dataset.ex === '1');
    await p.$eval('#ex-carrossel', (c) => c.scrollTo({ left: 0 }));
    await p.screenshot({ path: `${PASTA}/1-inicio.png`, fullPage: true });
  });

  await passo('criar do zero: perguntas com opções até "O teu CV está pronto"', async () => {
    await p.click('.heroi >> text=Criar o meu CV');
    const responder = async (texto) => { await p.fill('#assist-texto', texto); await p.click('[data-continuar-texto]'); };
    const escolher = (op) => p.click(`[data-escolha="${op}"]`);
    // 1.ª pergunta: já tem um CV? (quem tem vai enviá-lo); depois o trabalho que procura, sem pedir logo o nome
    assert.match(await p.textContent('.assist-pergunta'), /Já tens um CV feito\?/);
    // pedido do dono: 1.º ecrã limpo, só a pergunta e as 2 respostas (sem avisos por cima)
    assert.equal(await p.$('#formulario .incentivo'), null, 'sem aviso no 1.º ecrã');
    assert.equal(await p.$('#formulario .aviso-detalhes'), null, 'sem caixa de detalhes no 1.º ecrã');
    assert.ok(!(await p.isVisible('.whats-fixo')), 'o botão verde do WhatsApp só aparece na página inicial');
    assert.equal(await p.$('#assist-texto'), null, 'a 1.ª pergunta é só tocar');
    await escolher('Não');
    assert.match(await p.textContent('.assist-pergunta'), /Em que área queres trabalhar/);
    await escolher('vendas');
    await escolher('Feminino');
    await escolher('Vendedora');
    await escolher('12.ª classe');
    await escolher('Letras');
    await p.click('[data-saltar]'); // escola
    await escolher('2019');
    await escolher('Sim');
    await escolher('Operadora de caixa');
    await escolher('Negócio próprio');
    // datas do trabalho num só ecrã
    await p.selectOption('#periodo-inicio', '2021');
    await p.selectOption('#periodo-fim', 'Atual');
    await p.click('[data-continuar-periodo]');
    assert.match(await p.getAttribute('#assist-texto', 'placeholder'), /Ex\.: atendia clientes, organizava o stock e fazia o fecho da caixa/);
    assert.match(await p.textContent('.aviso-suave'), /Acrescenta um pouco mais/, 'aviso suave sem tarefas');
    await p.click('[data-alternar="Registei vendas e fiz o fecho do caixa"]');
    assert.equal(await p.$('.aviso-suave'), null, 'com uma tarefa a sério o aviso sai');
    await p.fill('#assist-texto', 'Abria e fechava a loja');
    await p.click('[data-adicionar]');
    await p.click('[data-continuar-multi]');
    await escolher('Não'); // mais trabalhos
    await p.click('[data-alternar="Vendas"]');
    await p.click('[data-continuar-multi]');
    await p.click('[data-alternar="Pontualidade"]');
    await p.click('[data-continuar-multi]');
    assert.ok(await p.$('[data-escolha="Nativo"].ativa'), 'Português já vem em "Nativo"');
    await escolher('Nativo');
    await escolher('Básico');
    await p.click('[data-alternar="Changana"]'); // outras línguas
    await p.click('[data-continuar-multi]');
    assert.match(await p.textContent('.assist-pergunta'), /Como é o teu Changana\?/, 'o nível de cada língua é perguntado');
    await escolher('Fluente');
    await escolher('Não tenho');
    await p.click('[data-saltar]'); // cursos
    assert.deepEqual((await p.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).assist.R.nivelLinguas)), { Changana: 'Fluente' });
    // nome e contactos depois de a pessoa já ter investido
    assert.match(await p.textContent('.assist-pergunta'), /nome completo/);
    assert.match(await p.textContent('.incentivo'), /quase pronto/);
    await responder('Ana <b>Teste</b>');
    await responder('84 000 0001');
    await p.click('[data-saltar]'); // e-mail
    await escolher('Beira');
    // dados pessoais só no fim; nacionalidade já escolhida pelo país do IP; sem BI
    await responder('12/03/1998'); // data de nascimento
    assert.ok(await p.$('[data-escolha="Moçambicana"].ativa'), 'nacionalidade já escolhida');
    await escolher('Moçambicana');
    assert.ok(await p.$('[data-escolha="Solteira"]'), 'estado civil no feminino');
    await escolher('Solteira');
    assert.match(await p.textContent('.assist-pergunta'), /referências/, 'não pergunta o BI');
    await escolher('Sim, quero indicar');
    await responder('Dr. João Machava');
    await responder('Gerente, Loja Central');
    await responder('84 111 2222');
    await escolher('Não'); // mais referências
    // "O que é mais importante?" é a última pergunta, mesmo antes dos estilos (pedido do dono)
    assert.match(await p.textContent('.assist-pergunta'), /O que é mais importante para ti no CV\?/);
    assert.equal((await p.textContent('.seccao-nome')).trim(), 'Estilo', 'última parte: a barra não volta a "Objetivo"');
    assert.match(await p.textContent('.assist-topo'), /Parte 10 de 10/);
    await p.screenshot({ path: `${PASTA}/2a-pergunta.png` });
    await escolher('ambos');
    // a foto já não é pergunta: é pedida depois de ver o CV
    // pedido do dono: logo a seguir à última resposta, "A preparar o teu CV…" (passo a passo, sem pressa);
    // "O teu CV está pronto!" só aparece DEPOIS do processamento, nunca antes (e sem botão "Ver o meu CV")
    await p.waitForSelector('.montar');
    const t0 = Date.now();
    assert.equal(await p.$('[data-fim="revelar"]'), null, 'sem botão "Ver o meu CV" antes do processamento');
    assert.doesNotMatch(await p.textContent('.montar'), /está pronto/, '"está pronto" não aparece antes de processar');
    assert.ok(await p.isVisible('.montar-passos >> text=A organizar a tua experiência (1 trabalho)'));
    assert.ok(await p.isVisible('.montar-passos >> text=A aplicar 8 estilos ao teu CV'));
    assert.equal(await p.$('#previa-final .cv'), null, 'o CV ainda não deve estar visível');
    await p.waitForSelector('.montar-passos li.feito');
    // bug do dono: os ✓ apareciam todos de uma vez porque os estilos eram desenhados ao mesmo tempo (o telemóvel parava)
    assert.equal(await p.$$eval('.medir-fora canvas, .medir-fora .cv', (e) => e.length), 0, 'os estilos só são desenhados depois da animação');
    assert.ok(await p.$$eval('.montar-passos li.feito', (e) => e.length) <= 2, 'os passos vão sendo marcados um a um');
    await p.screenshot({ path: `${PASTA}/2b-a-preparar.png` });
    await p.waitForSelector('.montar.pronto', { timeout: 15000 });
    assert.match(await p.textContent('.montar-titulo'), /^Ana, o teu CV está pronto!$/);
    assert.equal(await p.$$eval('.montar-passos li:not(.feito)', (e) => e.length), 0, 'todos os passos marcados');
    assert.equal(await p.textContent('.montar-pct'), '100%');
    await p.screenshot({ path: `${PASTA}/2b-pronto.png` });
    // todos numa grelha (8, conforme "o que é mais importante"; recomendado primeiro)
    await p.waitForSelector('.medir-fora', { state: 'detached', timeout: 15000 }); // a grelha aparece depois da preparação
    assert.ok(Date.now() - t0 > 6000, `o processamento demora um pouco (${Date.now() - t0} ms), não é instantâneo`);
    assert.match(await p.textContent('.estilos-pronto'), /Ana, o teu CV está pronto!/);
    await p.waitForSelector('.estilos-grelha [data-estilo="azul"] canvas.previa-imagem', { timeout: 15000 });
    const slides = await p.$$eval('.estilos-grelha .estilo-nome', (e) => e.map((x) => x.textContent));
    assert.equal(slides.length, 8, '8 estilos para escolher');
    assert.equal(slides[0], 'Terracota', 'recomendado para vendas (comércio) aparece primeiro');
    assert.ok(slides.includes('Azul Executivo'), 'o Azul Executivo está sempre lá');
    assert.deepEqual(slides.slice(6), ['ATS Moderno', 'ATS Clássico'], '"as duas coisas": 6 com design + 2 para sistemas automáticos');
    assert.match(await p.textContent('.estilos-frase'), /impressionar quem lê e para passar nos sistemas automáticos/);
    // telemóvel: 2 por linha
    const tops = await p.$$eval('.estilo-cartao', (e) => e.slice(0, 3).map((x) => Math.round(x.getBoundingClientRect().top)));
    // (tolerância de alguns px: o cartão debaixo do último toque fica 2 px mais acima por causa do :hover)
    assert.ok(Math.abs(tops[0] - tops[1]) <= 4 && tops[2] > tops[1] + 20, `2 estilos por linha no telemóvel (${tops})`);
    const iModerno = slides.indexOf('Azul Executivo');
    assert.ok(await p.isVisible('.estilos-grelha .selo-rec'));
    assert.equal(await p.$('#previa-final'), null, 'ainda sem preço antes de escolher');
    assert.equal(await p.$('.desbloquear'), null, 'o preço só aparece depois de escolher');
    assert.equal(await p.$('.escolher .cv'), null, 'estilos também protegidos (imagem)');
    assert.ok(!(await p.isVisible('[data-escolher-estilo]')), 'o botão de escolher só aparece na vista em grande');
    await p.screenshot({ path: `${PASTA}/2c-escolher.png`, fullPage: true });
    // toca no Azul Executivo: abre em grande (com o desenho grande) e o "voltar" do telemóvel volta à grelha
    await p.click(`[data-ver-estilo="${iModerno}"]`);
    await p.waitForSelector(`#carrossel [data-estilo-grande="azul"] canvas.previa-imagem`, { timeout: 15000 });
    assert.ok(await p.isVisible('[data-escolher-estilo]'));
    assert.ok(!(await p.isVisible('.estilos-grelha')));
    await p.waitForFunction((i) => document.querySelectorAll('.escolher .pontos button')[i]?.classList.contains('ativo'), iModerno);
    await p.goBack();
    await p.waitForSelector('.estilos-grelha', { state: 'visible' });
    assert.ok(await p.isVisible('#ecra-criar'), 'continua no site');
    await p.click(`[data-ver-estilo="${iModerno}"]`);
    await p.waitForSelector('[data-escolher-estilo]', { state: 'visible' });
    await p.click('[data-escolher-estilo]');
    // O estilo escolhido em grande, com o preço e o pedido com o nome da cliente
    await p.waitForSelector('#previa-final canvas.previa-imagem');
    assert.match(await p.textContent('.revelado-topo'), /Azul Executivo/, 'o estilo escolhido');
    // pedido do dono: no ecrã do CV não há preço nem textos, só botões curtos
    assert.match(await p.textContent('.desbloquear [data-fim="pagar"]'), /^\s*Desbloquear CV\s*$/);
    assert.match(await p.textContent('.desbloquear [data-fim="carta"]'), /Juntar carta/);
    assert.doesNotMatch(await p.textContent('.assist-fim.revelado'), /\d+\s*MT|pagas uma vez|guardado neste telemóvel/, 'sem preço nem textos de pagamento');
    assert.equal(await p.$('#previa-final .cv'), null, 'sem CV em texto antes de pagar');
    assert.equal(await p.$eval('#previa-final', (e) => getComputedStyle(e).userSelect), 'none');
    const tamanho = await p.$eval('#previa-final canvas', (c) => ({ w: c.width, mostrado: c.getBoundingClientRect().width }));
    const dpr = await p.evaluate(() => window.devicePixelRatio);
    assert.ok(tamanho.w >= tamanho.mostrado * dpr * 0.95, `pré-visualização nítida: ${tamanho.w}px de imagem para ${Math.round(tamanho.mostrado)}px no ecrã (×${dpr})`);
    // Foto e cores numa só linha (pedido do dono): botão pequeno "Foto", sem cartão nem botões grandes
    assert.equal(await p.$('.cartao-foto'), null, 'sem o cartão grande da foto');
    assert.match(await p.textContent('.ajustes-cv .foto-chip'), /^\s*Foto\s*$/);
    assert.ok(await p.$('.ajustes-cv .cores .cor'), 'as cores ao lado da foto');
    assert.equal(await p.$$eval('.assist-fim.revelado .btn', (bs) => bs.filter((b) => b.offsetParent).length), 3, 'só 3 botões: Desbloquear CV, Juntar carta, Editar');
    // "Começar do zero" existe e pede confirmação (cancelar não apaga nada)
    assert.ok(await p.isVisible('[data-fim="novo"]'), 'botão "Começar do zero"');
    p.once('dialog', (d) => d.dismiss());
    await p.click('[data-fim="novo"]');
    assert.ok(await p.isVisible('.assist-fim.revelado'), 'cancelar: o CV continua');
    await p.setInputFiles('#assist-foto', 'public/img/exemplo-rita.jpg');
    await p.waitForSelector('.foto-chip.com-foto img');
    assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).cv.pessoal.foto.startsWith('data:image/jpeg')), 'foto guardada só no telemóvel');
    await p.click('[data-foto-tirar]');
    await p.waitForSelector('[data-foto-sem]');
    await p.click('[data-foto-sem]');
    await p.waitForSelector('.foto-chip:not(.com-foto)');
    assert.equal(await p.$('[data-foto-sem]'), null, 'sem foto: o link desaparece');
    const est = await p.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')));
    assert.equal(est.semFoto, true);
    assert.equal(est.cv.pessoal.foto, '', 'a silhueta nunca entra no CV');
    // "Mudar de estilo" volta ao carrossel; escolhe o Azul Executivo outra vez
    await p.click('[data-fim="trocar"]');
    await p.waitForSelector('.estilos-grelha [data-estilo="azul"] canvas.previa-imagem');
    await p.click(`[data-ver-estilo="${iModerno}"]`);
    await p.waitForSelector('[data-escolher-estilo]', { state: 'visible' });
    await p.click('[data-escolher-estilo]');
    await p.waitForSelector('#previa-final canvas.previa-imagem');
    assert.match(await p.textContent('.revelado-topo'), /Azul Executivo/);
    // A imagem tem o CV INTEIRO: no Azul Executivo a barra lateral ocupa ~36 % da largura (285 de 794 px).
    // Marca de água VISÍVEL (decisão do dono: a captura de ecrã não pode servir): o topo (nome) fica limpo.
    const analise = await p.$eval('#previa-final canvas', (c) => {
      const ctx = c.getContext('2d');
      const y = Math.round(c.height * 0.6);
      const linha = ctx.getImageData(0, y, c.width, 1).data;
      let fimLateral = 0;
      for (let x = 0; x < c.width; x++) { const [r, g, b] = [linha[x * 4], linha[x * 4 + 1], linha[x * 4 + 2]]; if (b > r + 25 && r < 120) fimLateral = x; }
      const contar = (x0, y0, w, h) => { const d = ctx.getImageData(Math.round(c.width * x0), Math.round(c.height * y0), Math.round(c.width * w), Math.round(c.height * h)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 250 && d[i] > 205) n++; return n; };
      const total = (x0, y0, w, h) => Math.round(c.width * w) * Math.round(c.height * h);
      return { lateral: fimLateral / c.width, marcaBaixo: contar(0.45, 0.82, 0.5, 0.12), areaBaixo: total(0.45, 0.82, 0.5, 0.12), marcaTopo: contar(0.40, 0.02, 0.55, 0.12) / total(0.40, 0.02, 0.55, 0.12) };
    });
    assert.ok(analise.lateral > 0.31 && analise.lateral < 0.41, `barra lateral devia ter ~36 % (tem ${Math.round(analise.lateral * 100)} %)`);
    assert.ok(analise.marcaBaixo / analise.areaBaixo > 0.03, `marca de água bem visível gravada na imagem (${(100 * analise.marcaBaixo / analise.areaBaixo).toFixed(1)} %)`);
    assert.ok(analise.marcaTopo < 0.03, `o topo (nome) fica limpo (${(100 * analise.marcaTopo).toFixed(1)} %)`);
    // CV com MUITO pouca informação (1 trabalho, 2 tarefas): o código ajusta letra e espaços
    // para a folha não ficar meio vazia. Num CV normal a ocupação passa dos 90 %.
    const ocupacao = Number(await p.getAttribute('#previa-final', 'data-ocupacao'));
    assert.ok(ocupacao >= 0.72 && ocupacao <= 1, `a folha devia estar bem preenchida (ocupação ${Math.round(ocupacao * 100)} %)`);
    await p.screenshot({ path: `${PASTA}/2d-escolhido.png`, fullPage: true });
    // O texto do cliente é sempre escapado ao montar o CV
    const html = await p.evaluate(async () => {
      const { htmlCV } = await import('/cv.js');
      return htmlCV(JSON.parse(localStorage.getItem('ruqzora-cv:v1')).cv, { modelo: 'moderno' });
    });
    assert.ok(html.includes('Ana &lt;b&gt;Teste&lt;/b&gt;'), 'o nome foi escapado');
    assert.ok(html.includes('Abria e fechava a loja'));
    assert.ok(html.includes('Operadora de caixa'));
    assert.ok(html.includes('12/03/1998') && html.includes('Moçambicana'), 'dados pessoais no CV');
    assert.ok(html.includes('Dr. João Machava') && html.includes('Referências'), 'referência no CV');
    assert.doesNotMatch(html, /Pontos fortes/);
    // "Ver em grande" (e tocar no CV) abre a folha A4 em tamanho real, para se ler tudo; ainda imagem com AMOSTRA
    await p.click('[data-fim="ver"]');
    await p.waitForSelector('.ver-grande #previa-grande canvas.previa-imagem');
    assert.ok(await p.$eval('#previa-grande', (e) => e.getBoundingClientRect().width) >= 790, 'folha em tamanho real');
    await p.screenshot({ path: `${PASTA}/2e-ecra-inteiro.png` });
    await p.goBack();
    await p.waitForSelector('.ver-grande', { state: 'detached' });
    await p.click('#previa-final');
    await p.waitForSelector('.ver-grande #previa-grande canvas.previa-imagem');
    await p.goBack();
    await p.waitForSelector('.ver-grande', { state: 'detached' });
    await p.click('.desbloquear [data-fim="pagar"]');
  });

  await passo('pagar: link de checkout com utm_content e confirmação automática pelo webhook', async () => {
    // pedido do dono: o plano já foi escolhido no ecrã do CV ("Desbloquear"); aqui só o resumo e logo como pagar
    await p.waitForSelector('#planos-escolha .resumo-compra');
    assert.match(await p.textContent('#planos-escolha'), /CV Profissional[\s\S]*149\s*MT/);
    assert.equal(await p.$('#planos-escolha .plano-op'), null, 'sem cartões de planos para escolher outra vez');
    assert.equal(await p.$('#btn-levar'), null, 'sem o passo "Levar"');
    assert.equal((await p.$$('#avaliacoes-pagar .avaliacao')).length, 2);
    assert.match(await p.textContent('#pagar-titulo'), /Ana, o teu CV está pronto/);
    await p.waitForSelector('#previa-pagar canvas.previa-imagem');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'sem deslize horizontal');
    // WhatsApp: no pagamento só o link pequeno "Precisas de ajuda? Fala connosco", sem o botão verde
    assert.ok(!(await p.isVisible('.whats-fixo')), 'sem o botão verde no pagamento');
    assert.match(await p.textContent('#ajuda-pagar'), /Precisas de ajuda\? Fala connosco/);
    assert.match(await p.getAttribute('#ajuda-pagar', 'href'), /^https:\/\/wa\.me\//);
    await p.screenshot({ path: `${PASTA}/3a-checkout.png`, fullPage: true });
    // "Como queres pagar?" com os logótipos verdadeiros; nada aberto antes de escolher
    // pedido do dono: ao tocar em "Desbloquear CV" aparecem logo o preço e as formas de pagamento
    assert.ok(await p.isVisible('#escolha-metodo'), 'M-Pesa / e-Mola logo à vista');
    assert.equal(await p.$('#btn-ir-pagar'), null, 'sem o passo "Pagar agora"');
    assert.ok(!(await p.isVisible('#btn-ja-paguei')) && !(await p.isVisible('#btn-pagar')), '"Já paguei" só depois de ir pagar');
    assert.match(await p.textContent('[data-metodo=mpesa]'), /Pagar com M-Pesa/);
    assert.ok(await p.$('[data-metodo=mpesa] img[src="/img/logo-mpesa.webp"]') && await p.$('[data-metodo=emola] img[src="/img/logo-emola.webp"]'), 'logótipos M-Pesa e e-Mola');
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('.metodo-op img')].every((i) => i.complete && i.naturalWidth > 0)), 'logótipos carregados');
    assert.ok(!(await p.isVisible('#telefone-pagamento')) && !(await p.isVisible('#emola')) && !(await p.isVisible('#btn-ja-paguei')), 'nada aberto antes de escolher');
    await p.click('[data-metodo=emola]');
    await p.waitForSelector('#emola:not([hidden])');
    assert.ok(await p.isVisible('#emola-copiar'), 'botão "Copiar número"');
    assert.ok(!(await p.isVisible('#escolha-metodo')) && !(await p.isVisible('#btn-ja-paguei')), 'e-Mola: só o e-Mola');
    await p.click('#btn-mudar-metodo');
    await p.waitForSelector('#escolha-metodo:not([hidden])');
    assert.ok(!(await p.isVisible('#emola')), '"Mudar a forma de pagamento" volta à escolha');
    // M-Pesa: tocar no símbolo abre logo a página da EscalePay
    const href = await p.getAttribute('[data-metodo=mpesa]', 'href');
    assert.match(href, /^https:\/\/checkout\.escalepay\.com\/1002\?utm_content=[A-Za-z0-9_-]{24}$/);
    await p.route('https://checkout.escalepay.com/**', (r) => r.fulfill({ body: 'checkout falso' }));
    // abre no MESMO separador (funciona no navegador do Facebook/Instagram) e volta-se com "voltar"
    await Promise.all([p.waitForURL(/checkout\.escalepay\.com\/1002\?utm_content=/), p.click('[data-metodo=mpesa]')]);
    assert.equal(p.context().pages().length, 1, 'sem separador novo');
    await p.goBack();
    await p.waitForURL(/#pagar$/);
    await p.waitForSelector('#mpesa-titulo:not([hidden])');
    assert.ok(!(await p.isVisible('#emola')) && !(await p.isVisible('#escolha-metodo')), 'M-Pesa escolhido: só o M-Pesa');
    assert.ok(!(await p.$('#estado-pagamento .roda')), 'sem caixa "À espera da confirmação"');
    // ecrã limpo: no M-Pesa só "Abrir outra vez" e "Já paguei" (sem número nem explicações)
    assert.ok(!(await p.isVisible('#telefone-pagamento')) && !(await p.isVisible('#mpesa-info')), 'sem número nem explicação');
    assert.ok(await p.isVisible('#btn-pagar') && await p.isVisible('#btn-ja-paguei'));
    assert.ok(!(await p.$eval('#btn-ja-paguei', (b) => b.classList.contains('btn-sec'))), '"Já paguei, verificar" é o botão principal');
    await p.screenshot({ path: `${PASTA}/3-pagar.png`, fullPage: true });
    // pago com OUTRO número: reconhecido pela sessão que vai no link
    await pagar('PEDIDO-A', '258849990000', '1002', await p.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).sessao));
    await p.waitForSelector('#faixa-pago >> text=Pagamento confirmado', { timeout: 20000 });
    await p.waitForSelector('#carregar', { state: 'hidden', timeout: 20000 });
    assert.equal(await p.inputValue('[data-c="pessoal.nome"]'), 'Ana <b>Teste</b>', 'o nome continua o mesmo');
    // IA escondida: sem botões nem avisos da IA, e o texto fica como a pessoa o fez
    assert.equal(await p.$('[data-acao="melhorar-ia"]'), null, 'sem botão "Melhorar com IA"');
    assert.doesNotMatch(await p.textContent('#faixa-pago'), /IA/);
    await p.click('[data-acao="seguinte"]');
    assert.doesNotMatch(await p.inputValue('[data-c="perfil"]'), /melhorado pela IA/);
    await p.screenshot({ path: `${PASTA}/4-pago.png`, fullPage: true });
  });

  await passo('PDF de 1 página: exatamente 1 página, sem página em branco', async () => {
    const [download] = await Promise.all([p.waitForEvent('download'), p.click('#faixa-pago >> text=Descarregar PDF')]);
    const caminho = `${PASTA}/cv.pdf`;
    await download.saveAs(caminho);
    assert.equal(contarPaginasPDF(await readFile(caminho)), 1);
    assert.match(download.suggestedFilename(), /^CV-Ana-b-Teste-b\.pdf$/);
    // o PDF tem texto real (os sistemas automáticos das empresas conseguem lê-lo)
    const texto = await textoDoPDF(await readFile(caminho));
    assert.match(texto, /Ana <b>Teste<\/b>/, 'nome legível no PDF');
    assert.match(texto, /Experiência|Formação|EXPERIÊNCIA|FORMAÇÃO/, 'títulos legíveis no PDF');
  });

  await passo('depois do 1.º PDF o nome fica fixo: pequenas correções sim, outra pessoa não', async () => {
    await p.goto(BASE + '/#criar');
    const campo = '[data-c="pessoal.nome"]';
    if (!(await p.$(campo))) { await p.evaluate(() => { const e = JSON.parse(localStorage.getItem('ruqzora-cv:v1')); e.passo = 0; localStorage.setItem('ruqzora-cv:v1', JSON.stringify(e)); }); await p.reload(); }
    await p.waitForSelector(campo);
    const original = await p.inputValue(campo);
    await p.fill(campo, original + ' Júnior');
    assert.equal(await p.$('#faixa-pago .aviso-nome'), null, 'acrescentar um apelido é uma correção');
    await p.fill(campo, 'Maria Cossa');
    await p.waitForSelector('#faixa-pago .aviso-nome');
    assert.ok(!(await p.isVisible('#faixa-pago >> text=Descarregar PDF')), 'com outro nome não descarrega');
    await p.screenshot({ path: `${PASTA}/nome-fixo.png` });
    await p.click('[data-acao="repor-nome"]');
    assert.equal(await p.inputValue(campo), original);
    await p.waitForSelector('#faixa-pago >> text=Descarregar PDF');
  });

  await passo('outra sessão não consegue usar o mesmo pagamento', async () => {
    const r = await fetch(`${BASE}/api/verificar`, { method: 'POST', body: JSON.stringify({ sessao: 'outraSessaoQualquer1234', telefone: '849990000', plano: 'cv2' }) });
    assert.equal((await r.json()).motivo, 'usado');
  });
  await ctx.close();

  // ---------------- Regressão: 2.ª página quase vazia (arredondamento para cima) ----------------
  await passo('CVs de tamanhos diferentes em todos os modelos: nunca há uma página extra quase vazia', async () => {
    const c = await navegador.newContext({ viewport: { width: 1200, height: 900 } });
    const pg = await c.newPage();
    await pg.goto(BASE);
    const maus = await pg.evaluate(async () => {
      const { htmlCV, paginar, MODELOS } = await import('/cv.js');
      const tarefa = 'Fiz entregas de mercadoria a clientes em várias zonas da cidade com cuidado';
      const problemas = [];
      if (MODELOS.length < 12) problemas.push(`só ${MODELOS.length} modelos`);
      for (const modelo of MODELOS.map((m) => m.id)) for (let nexp = 0; nexp <= 7; nexp++) for (let nt = 1; nt <= 5; nt++) for (const nform of [1, 2, 3]) for (const max of [1, 2]) {
        const cv = { pessoal: { nome: 'Carlos Alberto Mondlane', titulo: 'Motorista', email: 'carlos.mondlane@gmail.com', telefone: '84 765 4321', localidade: 'Matola, Moçambique' },
          perfil: 'Profissional com experiência como motorista e ajudante de armazém. Concluí o Curso Técnico Médio de Mecânica.',
          experiencias: Array.from({ length: nexp }, (_, i) => ({ cargo: 'Motorista ' + i, empresa: 'Empresa ' + i, inicio: '2019', fim: 'Atual', tarefas: Array(nt).fill(tarefa) })),
          formacao: Array.from({ length: nform }, () => ({ curso: 'Curso Técnico Médio de Mecânica', instituicao: 'Instituto Industrial', fim: '2016' })),
          competencias: ['Condução defensiva', 'Gestão de armazém', 'Inventários'], idiomas: [{ idioma: 'Português', nivel: 'Nativo' }], extras: [{ titulo: 'Carta de condução (pesados)' }] };
        const d = document.createElement('div'); d.className = 'palco-pdf'; d.innerHTML = htmlCV(cv, { modelo }); document.body.appendChild(d);
        const el = d.firstElementChild;
        const r = paginar(el, max);
        let fim = 0; for (const col of el.querySelectorAll('.cv-coluna')) { const u = col.lastElementChild; if (u) fim = Math.max(fim, u.offsetTop + u.offsetHeight); }
        const ultima = fim - (r.paginas - 1) * 1123;
        if (fim > r.paginas * 1123) problemas.push({ modelo, nexp, nt, nform, max, erro: 'conteúdo maior do que as páginas declaradas' });
        if (r.cabe && r.paginas > 1 && ultima < 250) problemas.push({ modelo, nexp, nt, nform, max, erro: 'página extra quase vazia', ultima });
        // a formação pode mudar de coluna, mas aparece sempre UMA vez (nunca repetida nem perdida)
        const vezes = el.textContent.split('Instituto Industrial').length - 1;
        if (vezes !== nform) problemas.push({ modelo, nexp, nt, nform, max, erro: `formação aparece ${vezes} vezes` });
        for (const t of ['Condução defensiva', 'Inventários', 'Português']) {
          const n = el.textContent.split(t).length - 1;
          if (n !== 1) problemas.push({ modelo, nexp, nt, nform, max, erro: `"${t}" aparece ${n} vezes` });
        }
        if (el.querySelector('[hidden], [data-troca="principal"][hidden]')) problemas.push({ modelo, nexp, erro: 'ficou uma versão escondida' });
        // CV curto num modelo com barra lateral: a formação passa para a coluna principal (sem meia folha vazia)
        if (['azul', 'petroleo'].includes(modelo) && nexp === 0 && nform === 1 && el.dataset.formacao !== 'principal') problemas.push({ modelo, erro: 'CV curto com a coluna principal vazia' });
        if (['azul', 'petroleo', 'telha', 'verdeagua'].includes(modelo) && nexp >= 5 && nt >= 4 && el.dataset.formacao !== 'lado') problemas.push({ modelo, nexp, nt, erro: 'CV longo: a formação devia ficar na barra lateral' });
        d.remove();
      }
      return problemas;
    });
    assert.deepEqual(maus, []);
    await c.close();
  });

  // ---------------- Voltar atrás em cada etapa (ecrã e botão do telemóvel) ----------------
  await passo('primeiro emprego: atividades e disponibilidade (só para quem nunca trabalhou) entram no CV', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'] });
    const pg = await c.newPage();
    await pg.goto(BASE);
    await pg.click('.heroi >> text=Criar o meu CV');
    const escolher = (op) => pg.click(`[data-escolha="${op}"]`);
    const pergunta = () => pg.textContent('.assist-pergunta');
    await escolher('Não'); // não tem CV
    await escolher('vendas');
    await escolher('Masculino');
    await escolher('Vendedor');
    await escolher('12.ª classe');
    await escolher('Letras');
    await pg.click('[data-saltar]'); // escola
    await escolher('2023');
    await escolher('Não'); // nunca trabalhou
    await pg.click('[data-alternar="Vendas"]');
    await pg.click('[data-continuar-multi]');
    await pg.click('[data-alternar="Pontualidade"]');
    await pg.click('[data-continuar-multi]');
    await escolher('Nativo');
    await escolher('Básico');
    await pg.click('[data-saltar]'); // outras línguas
    await escolher('Não tenho');
    await pg.click('[data-saltar]'); // cursos
    // terminou em 2023 (não está a estudar): a pergunta não fala de aulas
    assert.match(await pergunta(), /Já participaste em alguma destas atividades\?/);
    assert.match(await pg.textContent('.assist-ajuda'), /sem emprego formal.*Escolhe só o que fizeste\./);
    assert.ok(await pg.$('[data-alternar="Projetos escolares"]'), 'opções dos estudos (12.ª classe)');
    await pg.click('[data-alternar="Voluntariado em ações comunitárias"]');
    await pg.fill('#assist-texto', 'Monitor de campo de férias');
    await pg.click('[data-adicionar]');
    await pg.click('[data-continuar-multi]');
    assert.match(await pergunta(), /disponibilidade/);
    await pg.click('[data-alternar="Imediata"]');
    await pg.click('[data-alternar="Trabalhar por turnos"]');
    await pg.click('[data-continuar-multi]');
    assert.match(await pergunta(), /nome completo/);
    const cv = await pg.evaluate(async () => (await import('/assistente.js')).compilarCV(JSON.parse(localStorage.getItem('ruqzora-cv:v1')).assist.R));
    assert.deepEqual(cv.extras.map((x) => x.titulo), ['Voluntariado em ações comunitárias', 'Monitor de campo de férias']);
    assert.match(cv.perfil, /Tenho disponibilidade imediata\. Posso trabalhar por turnos\./);
    await pg.screenshot({ path: `${PASTA}/2f-primeiro-emprego.png` });
    await c.close();
  });

  await passo('cada etapa tem botão para voltar atrás, e o "voltar" do telemóvel volta à pergunta anterior', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'] });
    const pg = await c.newPage();
    await pg.goto(BASE);
    await pg.click('.heroi >> text=Criar o meu CV');
    const pergunta = () => pg.textContent('.assist-pergunta');
    // 1.ª pergunta: "Início" leva à página inicial
    await pg.click('[data-inicio]');
    await pg.waitForSelector('#ecra-inicio:not([hidden])');
    await pg.click('.heroi >> text=Criar o meu CV');
    await pg.click('[data-escolha="Não"]'); // não tem CV
    await pg.click('[data-escolha="vendas"]');
    assert.match(await pergunta(), /masculino ou no feminino/);
    // botão "Voltar" no ecrã
    await pg.click('[data-voltar]');
    assert.match(await pergunta(), /área/);
    // a pergunta entra com uma transição (da esquerda ao voltar, da direita ao avançar)
    assert.ok(await pg.$eval('#formulario', (f) => f.classList.contains('q-tras')), 'transição ao voltar');
    await pg.click('[data-escolha="vendas"]');
    assert.ok(await pg.$eval('#formulario', (f) => f.classList.contains('q-frente')), 'transição ao avançar');
    await pg.click('[data-escolha="Masculino"]');
    assert.match(await pergunta(), /Que trabalho procuras/);
    // botão "voltar" do telemóvel: volta à pergunta anterior, sem sair do site
    await pg.goBack();
    await pg.waitForFunction(() => /masculino ou no feminino/.test(document.querySelector('.assist-pergunta')?.textContent || ''));
    assert.ok(await pg.isVisible('#ecra-criar'));
    await pg.goBack();
    await pg.waitForFunction(() => /área/.test(document.querySelector('.assist-pergunta')?.textContent || ''));
    // Formulário completo: 1.º passo tem "Voltar ao meu CV"/"Início"
    await pg.click('[data-fim="editar"]');
    await pg.waitForSelector('[data-acao="sair-formulario"]');
    // Melhorar CV antigo e Pagamento têm "voltar" no topo
    await pg.goto(BASE + '/#melhorar');
    await pg.click('#ecra-melhorar [data-ir="inicio"]');
    await pg.waitForSelector('#ecra-inicio:not([hidden])');
    await pg.goto(BASE + '/#pagar');
    await pg.click('#ecra-pagar [data-ir="voltar-pagar"]');
    // sem CV ainda: volta ao último sítio onde estava (aqui, o "Melhorar")
    await pg.waitForSelector('#ecra-criar:not([hidden]), #ecra-melhorar:not([hidden])');
    await c.close();
  });

  // ---------------- País pelo IP: um visitante de Angola só vê cidades angolanas ----------------
  await passo('visitante de Angola: cidades e exemplo de telefone de Angola, sem cidades moçambicanas', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'], extraHTTPHeaders: { 'x-vercel-ip-country': 'AO' } });
    const pg = await c.newPage();
    await pg.goto(BASE + '/#criar');
    await pg.waitForTimeout(500); // deixa chegar o /api/config com o país
    const r = async (t) => { await pg.fill('#assist-texto', t); await pg.click('[data-continuar-texto]'); };
    await pg.click('[data-escolha="Não"]'); // não tem CV
    await pg.click('[data-escolha="vendas"]');
    await pg.click('[data-escolha="Feminino"]');
    await pg.click('[data-escolha="Vendedora"]');
    // responde ao resto com o mais simples até chegar ao nome
    for (let i = 0; i < 30 && !/nome completo/.test(await pg.textContent('.assist-pergunta')); i++) {
      if (await pg.$('[data-escolha="Não"]')) await pg.click('[data-escolha="Não"]');
      else if (await pg.$('[data-saltar]')) await pg.click('[data-saltar]');
      else if (await pg.$('[data-alternar]')) { await pg.click('[data-alternar] >> nth=0'); await pg.click('[data-continuar-multi]'); }
      else await pg.click('[data-escolha] >> nth=0');
    }
    await r('Joana Teste');
    assert.match(await pg.getAttribute('#assist-texto', 'placeholder'), /923/);
    await r('923 456 789');
    await pg.click('[data-saltar]');
    assert.ok(await pg.$('[data-escolha="Luanda"]'), 'Luanda aparece');
    assert.equal(await pg.$('[data-escolha="Maputo"]'), null, 'Maputo não aparece');
    await pg.screenshot({ path: `${PASTA}/angola-cidades.png` });
    // pagamento em Angola: preços em kwanzas, sem M-Pesa nem e-Mola, um só botão (Multicaixa Express ou Referência)
    await pg.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('ruqzora-cv:v1'));
      Object.assign(e, { origem: 'criar', plano: 'cv2', passo: 7, cv: { pessoal: { nome: 'Joana Teste', titulo: 'Vendedora', telefone: '923456789' }, perfil: 'Tenho experiência em vendas.', experiencias: [], formacao: [{ curso: '12.ª classe', instituicao: 'Escola Y', fim: '2018' }], competencias: ['Vendas'], idiomas: [], extras: [] } });
      localStorage.setItem('ruqzora-cv:v1', JSON.stringify(e));
    });
    await pg.goto(BASE + '/#pagar');
    await pg.reload();
    await pg.waitForSelector('#planos-escolha .resumo-compra');
    assert.match(await pg.textContent('#planos-escolha'), /CV Profissional[\s\S]*2 100\s*Kz/);
    assert.doesNotMatch(await pg.textContent('#ecra-pagar'), /\bMT\b/, 'nada em meticais');
    await pg.waitForSelector('#cartao-pagamento:not([hidden])');
    assert.ok(!(await pg.isVisible('#escolha-metodo')), 'sem M-Pesa / e-Mola');
    assert.ok(!(await pg.isVisible('#emola')) && !(await pg.isVisible('#telefone-pagamento')), 'sem e-Mola nem campo do número');
    assert.match(await pg.textContent('#btn-pagar'), /Pagar.*Multicaixa Express ou Referência/);
    assert.doesNotMatch(await pg.textContent('#btn-pagar'), /\d/, 'sem preço no botão');
    assert.match(await pg.getAttribute('#btn-pagar', 'href'), /^https:\/\/checkout\.escalepay\.com\/1002\?utm_content=/);
    assert.ok(!(await pg.isVisible('#btn-ja-paguei')), 'Angola: "Já paguei" só depois de ir pagar');
    await pg.route('https://checkout.escalepay.com/**', (r) => r.fulfill({ body: 'checkout falso' }));
    await Promise.all([pg.waitForURL(/checkout\.escalepay\.com\/1002/), pg.click('#btn-pagar')]);
    await pg.goBack();
    await pg.waitForSelector('#btn-ja-paguei:not([hidden])');
    assert.match(await pg.textContent('#btn-pagar'), /Abrir outra vez/);
    await pg.screenshot({ path: `${PASTA}/angola-pagar.png` });
    await c.close();
  });

  // ---------------- Segurança: um "pagamento" inventado no telemóvel não desbloqueia o PDF ----------------
  await passo('token falso (ou do modo de teste antigo) no navegador é apagado ao abrir e não descarrega o PDF limpo', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'], acceptDownloads: true });
    const pg = await c.newPage();
    await c.addInitScript(() => {
      if (sessionStorage.getItem('feito')) return;
      sessionStorage.setItem('feito', '1');
      localStorage.setItem('ruqzora-cv:v1', JSON.stringify({
        sessao: 'sessaoFalsaAAAAAAAAAAAAA', origem: 'criar', token: 'inventado.123', planoPago: 'cv2', iaInicial: true, passo: 7,
        cv: { pessoal: { nome: 'Esperto' }, perfil: 'Tentativa', experiencias: [], formacao: [], competencias: [], idiomas: [], extras: [] },
      }));
    });
    let descarregou = false;
    pg.on('download', () => { descarregou = true; });
    await pg.goto(BASE + '/#criar');
    // ao abrir, o site confirma o desbloqueio no servidor: o falso é apagado e a marca de água volta
    await pg.waitForFunction(() => !JSON.parse(localStorage.getItem('ruqzora-cv:v1') || '{}').token);
    assert.equal(await pg.locator('#faixa-pago [data-acao="pdf"]:visible').count(), 0);
    await pg.waitForTimeout(800);
    assert.equal(descarregou, false);
    await c.close();
  });

  // ---------------- Regressão: CV guardado numa versão antiga (sem assistente) ----------------
  await passo('quem tinha um CV guardado da versão antiga vê as perguntas em "Criar do zero"', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'] });
    const pg = await c.newPage();
    await pg.goto(BASE);
    await pg.evaluate(() => localStorage.setItem('ruqzora-cv:v1', JSON.stringify({
      sessao: 'sessaoAntigaAAAAAAAAAAAAA', origem: 'criar', passo: 2,
      cv: { pessoal: { nome: 'Antigo' }, perfil: 'texto antigo', experiencias: [], formacao: [], competencias: [], idiomas: [], extras: [] },
    })));
    await pg.goto(BASE + '/#criar');
    await pg.reload();
    await pg.waitForSelector('.assist-pergunta >> text=Já tens um CV feito?');
    // quem já tem CV vai enviá-lo (o site lê e preenche as respostas)
    await pg.click('[data-escolha="Sim"]');
    await pg.waitForFunction(() => location.hash === '#melhorar');
    await pg.waitForSelector('#ecra-melhorar:not([hidden])');
    await c.close();
  });

  // ---------------- Caminho B: melhorar CV antigo (PDF) + carta ----------------
  const ctx2 = await navegador.newContext({ ...devices['Pixel 5'], acceptDownloads: true });
  const q = await ctx2.newPage();
  q.on('pageerror', (e) => erros.push('erro JS: ' + e.message));
  // cria um PDF com texto para carregar
  const cvAntigo = (await readFile('tests/cvs/cv4-word.txt', 'utf8')).split('\n').map((l) => `<p style="margin:2px 0">${l.replace(/</g, '&lt;') || '&nbsp;'}</p>`).join('');
  await q.setContent(`<div style="font-family:Arial;font-size:12px">${cvAntigo}</div>`);
  const pdfAntigo = `${PASTA}/cv-antigo.pdf`;
  await q.pdf({ path: pdfAntigo });

  await q.goto(BASE);
  await passo('WhatsApp: cada toque fica registado (painel e Meta) e "Falar connosco" não diz "façam por mim"', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'] });
    await c.route('https://wa.me/**', (r) => r.abort());
    const pg = await c.newPage();
    const etapas = [];
    pg.on('request', (r) => { if (r.url().endsWith('/api/evento')) etapas.push(JSON.parse(r.postData()).etapa); });
    await pg.goto(BASE + '/');
    const rodape = pg.locator('footer [data-whatsapp-duvida]');
    await rodape.waitFor({ state: 'attached' });
    const href = await rodape.getAttribute('href');
    assert.ok(href && !/Prefiro/.test(decodeURIComponent(href)), 'o link geral é de dúvida');
    await rodape.click();
    await pg.waitForTimeout(400);
    assert.ok(etapas.includes('whats_duvida'), `toque no WhatsApp registado (${etapas})`);
    await c.close();
  });

  await passo('anúncio da nota grátis: /nota abre o ecrã da nota, com "Colar o texto do CV" e "Criar um do zero" em botões', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'] });
    const pg = await c.newPage();
    await pg.goto(BASE + '/nota?utm_source=meta');
    await pg.waitForSelector('#ecra-melhorar:not([hidden]) #zona-ficheiro');
    assert.equal(new URL(pg.url()).pathname, '/nota', 'o endereço fica /nota, sem #melhorar');
    assert.equal(new URL(pg.url()).hash, '');
    assert.ok(pg.url().includes('utm_source=meta'), 'a origem do anúncio não se perde');
    await pg.click('#ecra-melhorar summary.btn >> text=Colar o texto do CV');
    await pg.waitForSelector('#texto-cv', { state: 'visible' });
    await pg.click('#btn-criar-sem-cv');
    await pg.waitForFunction(() => location.hash === '#criar');
    // "Não tens um CV?" já respondeu a "Já tens um CV?": começa logo pela área
    await pg.waitForSelector('.assist-pergunta >> text=Em que área queres trabalhar?');
    // o Clarity nunca vê o que a pessoa escreve: tudo mascarado menos a página de vendas
    assert.equal(await pg.getAttribute('body', 'data-clarity-mask'), 'true');
    assert.equal(await pg.getAttribute('#ecra-inicio', 'data-clarity-unmask'), 'true');
    await c.close();
  });

  await passo('melhorar: envia PDF → "A analisar…" → nota 0–100 a subir, categorias e antes/depois (SEM IA)', async () => {
    await q.click('.heroi a[href="#melhorar"]');
    await q.waitForSelector('#ecra-melhorar >> text=Quanto vale o teu CV?');
    await q.setInputFiles('#ficheiro-cv', pdfAntigo);
    // leitura à vista: o ficheiro, os passos e a percentagem
    await q.waitForSelector('.a-ler >> text=cv-antigo.pdf');
    await q.waitForSelector('#estado-ficheiro .aviso.ok', { state: 'attached', timeout: 30000 });
    assert.match(await q.inputValue('#texto-cv'), /Banco Exemplo/);
    // a análise começa sozinha: primeiro as verificações a aparecer…
    await q.waitForSelector('.a-analisar >> text=A analisar o teu CV');
    // uma verificação de cada vez, e o ponteiro no topo sobe a cada ✓ (pedido do dono: um só momento)
    await q.waitForTimeout(2500);
    const aMeio = await q.evaluate(() => ({
      vistas: document.querySelectorAll('.a-analisar li.ver').length,
      total: document.querySelectorAll('.a-analisar li').length,
      n: Number(document.querySelector('.a-analisar .mostrador.ao-vivo .analise-nota').textContent),
    }));
    assert.ok(aMeio.vistas >= 1 && aMeio.vistas < aMeio.total, `uma a uma (${aMeio.vistas} de ${aMeio.total})`);
    assert.ok(aMeio.n > 0, `o ponteiro já começou a subir (${aMeio.n})`);
    await q.waitForSelector('.a-analisar.concluida', { timeout: 30000 });
    await q.waitForTimeout(600);
    const fimAnalise = Number(await q.textContent('.a-analisar .mostrador.ao-vivo .analise-nota'));
    // depois: o cartão da nota inteiro, já com a nota (não volta a contar do zero), e o envio fora do ecrã
    await q.waitForSelector('#resultado-diagnostico.analise-revelar .mostrador.principal', { timeout: 30000 });
    const noCartao = await q.evaluate(() => ({
      n: Number(document.querySelector('.mostrador.principal .analise-nota').textContent),
      final: Number(document.querySelector('.mostrador.principal').dataset.nota),
      texto: getComputedStyle(document.querySelector('.analise-topo h2')).opacity,
      envio: document.querySelector('.analise-envio').hidden,
      topo: document.querySelector('.nota-heroi').getBoundingClientRect().top,
      cv: Boolean(document.querySelector('#previa-depois canvas')),
    }));
    assert.equal(fimAnalise, noCartao.final, 'o ponteiro da análise acaba na nota real');
    assert.equal(noCartao.n, noCartao.final, 'o cartão não volta a contar do zero');
    assert.equal(noCartao.texto, '1');
    assert.equal(noCartao.envio, true, 'o envio do ficheiro sai quando aparece a nota');
    assert.ok(noCartao.topo < 260, `a nota fica no topo do ecrã (${noCartao.topo})`);
    assert.equal(noCartao.cv, false, 'o CV só é desenhado depois (não trava a animação)');
    await q.waitForSelector('.mostrador.principal[data-final="1"]', { timeout: 30000 });
    await q.waitForFunction(() => !document.querySelector('#resultado-diagnostico.analise-revelar'), null, { timeout: 5000 });
    assert.equal(await q.$eval('.categorias', (e) => getComputedStyle(e).opacity), '1', 'no fim aparece tudo');
    const nota = Number(await q.textContent('.mostrador.principal .analise-nota'));
    assert.ok(nota > 0 && nota <= 100, `nota ${nota}`);
    assert.equal(nota, Number(await q.getAttribute('.mostrador.principal', 'data-nota')), 'a animação termina na nota real');
    assert.ok((await q.$$('.categorias .cat')).length >= 6, 'categorias');
    assert.ok(await q.isVisible('.dores-cv'), 'mostra o que está a prejudicar o CV');
    assert.match(await q.textContent('.mesma-nota'), /sempre a mesma nota/);
    assert.match(await q.textContent('.analise-conta'), /\d+ verificações/);
    // antes: a 1.ª página do PDF original; depois: o mesmo conteúdo organizado (imagem com marca de água)
    assert.ok(await q.$('.folha-antes img'), 'antes = página do PDF original');
    await q.waitForSelector('#previa-depois canvas.previa-imagem', { timeout: 15000 });
    const notas = await q.$$eval('.ad-aba b', (e) => e.map((x) => parseInt(x.textContent, 10)));
    // trocar para "Antes" mostra o CV original; "Depois" volta ao organizado
    await q.click('[data-ad="antes"]');
    assert.ok(await q.isVisible('.folha-antes img') && !(await q.isVisible('#previa-depois')));
    await q.click('[data-ad="depois"]');
    assert.ok(await q.isVisible('#previa-depois canvas'));
    assert.ok(notas[1] >= notas[0], 'depois ≥ antes');
    assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'sem deslize horizontal');
    // o CV "depois" aparece inteiro (nada cortado pela moldura)
    assert.ok(await q.$eval('#previa-depois', (el) => el.closest('.folha-depois').scrollHeight <= el.closest('.folha-depois').clientHeight + 1), 'CV depois sem cortes');
    // nunca dois botões "Melhorar" iguais no ecrã: a barra fixa (clara) só aparece quando os outros não estão à vista
    const barraVisivel = () => q.$eval('.barra-melhorar', (b) => b.classList.contains('visivel'));
    await q.$eval('.analise .btn-melhorar', (b) => b.scrollIntoView({ block: 'center', behavior: 'instant' })); await q.waitForTimeout(300);
    assert.equal(await barraVisivel(), false, 'sem barra quando o botão da nota está à vista');
    await q.$eval('.ad-palco', (b) => b.scrollIntoView({ block: 'center', behavior: 'instant' })); await q.waitForTimeout(300);
    assert.equal(await barraVisivel(), false, 'a barra não tapa o CV');
    await q.$eval('.acoes-fim', (b) => b.scrollIntoView({ block: 'center', behavior: 'instant' })); await q.waitForTimeout(300);
    assert.equal(await barraVisivel(), false, 'sem barra quando os botões do fim estão à vista');
    assert.notEqual(await q.$eval('.barra-melhorar', (b) => getComputedStyle(b).backgroundColor), 'rgba(7, 17, 31, 0.92)', 'barra clara, não a caixa escura');
    // "Ver o CV em grande": folha A4 no tamanho real, ainda protegida; o "voltar" do telemóvel fecha-a
    await q.click('[data-ampliar]');
    await q.waitForSelector('#previa-grande canvas.previa-imagem', { timeout: 15000 });
    assert.equal(await q.$eval('#previa-grande', (el) => el.offsetWidth), 794);
    assert.equal(await q.$('#previa-grande .cv'), null, 'em grande continua a ser imagem com marca de água');
    await q.goBack();
    await q.waitForSelector('.ver-grande', { state: 'detached' });
    assert.equal(await q.evaluate(() => location.hash), '#melhorar', 'continua na análise');
    await q.screenshot({ path: `${PASTA}/5-diagnostico.png`, fullPage: true });
  });

  await passo('melhorar: "Melhorar o meu CV" → confirma o que foi lido → só as perguntas do que falta → a nota sobe', async () => {
    // o botão aparece logo a seguir à nota
    const btn = await q.$('.analise .btn-melhorar');
    assert.ok(btn && (await btn.isVisible()), 'botão "Melhorar o meu CV" logo a seguir à nota');
    const notaAntes = Number(await q.textContent('.mostrador.principal .analise-nota'));
    await btn.click();
    // 1) um só ecrã com tudo o que foi lido
    await q.waitForSelector('.confirmar >> text=Confirma o que encontrámos');
    const resumo = await q.textContent('.encontrado');
    assert.match(resumo, /Ana Lúcia Macamo/);
    assert.match(resumo, /anamacamo@gmail\.com/);
    assert.match(resumo, /Assistente Administrativa · Banco Exemplo/);
    await q.screenshot({ path: `${PASTA}/5b-confirmar.png`, fullPage: true });
    // "Corrigir" uma parte: percorre só essas perguntas (já preenchidas) e volta ao resumo
    await q.click('[data-corrigir="pessoal"]');
    await q.waitForSelector('.assist-pergunta');
    assert.equal(await q.inputValue('#assist-texto'), 'Ana Lúcia Macamo');
    for (let i = 0; i < 12 && !(await q.$('.confirmar')); i++) {
      if (await q.$('[data-confirmar]')) await q.click('[data-confirmar]');
      else if (await q.$('[data-escolha]')) await q.click('[data-escolha] >> nth=1'); // género: Feminino
      else throw new Error('pergunta inesperada ao corrigir: ' + await q.textContent('.assist-pergunta'));
    }
    await q.waitForSelector('.confirmar');
    // 2) só as perguntas do que falta, cada uma com o problema que resolve e a nota
    await q.click('[data-tudo-certo]');
    let perguntas = 0;
    const notas = [];
    for (let i = 0; i < 30; i++) {
      if (await q.$('.montar, .escolher')) break;
      perguntas++;
      assert.ok(await q.isVisible('.nota-viva'), 'mostra a nota enquanto responde');
      notas.push(Number(await q.textContent('.nota-viva b')));
      if (await q.$('#periodo-inicio')) { await q.selectOption('#periodo-inicio', '2019'); await q.selectOption('#periodo-fim', 'Atual'); await q.click('[data-continuar-periodo]'); continue; }
      if (await q.$('[data-continuar-multi]')) {
        for (let k = 0; k < 3; k++) await q.click(`[data-alternar]:not(.ativa) >> nth=0`).catch(() => {});
        await q.click('[data-continuar-multi]'); continue;
      }
      if (await q.$('[data-escolha]')) { await q.click('[data-escolha] >> nth=0'); continue; }
      if (await q.$('[data-saltar]')) { await q.click('[data-saltar]'); continue; }
      if (await q.$('#assist-texto')) { await q.fill('#assist-texto', 'Teste'); await q.click('[data-continuar-texto]'); continue; }
      throw new Error('pergunta sem resposta possível: ' + await q.textContent('.assist-pergunta'));
    }
    assert.ok(perguntas >= 1 && perguntas <= 8, `só as perguntas do que falta (${perguntas}), não 15+`);
    // 3) depois do processamento: a nota subiu (pelas mesmas regras) e nunca desce
    await q.waitForSelector('.medir-fora', { state: 'detached', timeout: 20000 });
    const de = Number(await q.textContent('.nota-subiu .nota-de'));
    const para = Number(await q.textContent('.nota-subiu .nota-para'));
    assert.equal(de, notaAntes, 'parte da nota da análise');
    assert.ok(para >= de, `a nota não pode descer (${de} → ${para})`);
    assert.ok(notas.every((n, i) => i === 0 || n >= notas[i - 1]), `nota sempre a subir: ${notas.join(' → ')}`);
    await q.screenshot({ path: `${PASTA}/5c-nota-subiu.png`, fullPage: true });
    // o CV montado tem os dados do CV antigo (e nada inventado)
    const cv = await q.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).cv);
    assert.equal(cv.pessoal.email, 'anamacamo@gmail.com');
    assert.equal(cv.experiencias[0].empresa, 'Banco Exemplo');
    assert.deepEqual(cv.experiencias[0].tarefas, ['Atendi clientes ao balcão e por telefone', 'Organizei o arquivo físico e digital', 'Redigi cartas e ofícios']);
    assert.match(cv.perfil, /^Assistente administrativa organizada/, 'perfil com as palavras da própria pessoa');
    assert.ok(cv.formacao.some((f) => /12\.ª classe/.test(f.curso)), 'a 2.ª formação não se perdeu');
    assert.match(cv.pessoal.titulo, /Assistente Administrativa/, 'no feminino (corrigido para Feminino)');
    assert.equal(await q.textContent('.estilos-grelha .estilo-nome'), 'Petróleo e Cobre', 'administração → Petróleo e Cobre');
    await q.click('[data-ver-estilo="0"]');
    await q.click('[data-escolher-estilo]');
    await q.waitForSelector('.desbloquear');
  });

  await passo('carta SEM IA: perguntas → carta tradicional pronta ANTES de pagar (com marca de água)', async () => {
    await q.click('.desbloquear [data-fim="carta"]');
    await q.waitForSelector('#formulario-carta .assist-pergunta');
    assert.equal(await q.$('#btn-ver-carta'), null, 'sem botão fixo "Ver a carta" durante as perguntas');
    const respostas = { 'Qual é a vaga': 'Assistente Administrativa', 'nome da empresa': 'Empresa Exemplo' };
    for (let i = 0; i < 15 && !(await q.$('#previa-carta-dentro')); i++) {
      const pergunta = await q.textContent('#formulario-carta .assist-pergunta');
      if (/tipo de carta/.test(pergunta)) await q.click('[data-c-escolha="Resposta a um anúncio de vaga"]');
      else if (/masculino ou no feminino/.test(pergunta)) await q.click('[data-c-escolha="Feminino"]');
      else if (/Onde viste o anúncio/.test(pergunta)) await q.click('[data-c-escolha="Jornal"]');
      else if (await q.$('[data-c-alternar]')) { await q.click('[data-c-alternar] >> nth=0'); await q.click('[data-c-continuar]'); }
      else if (await q.$('[data-c-escolha]')) await q.click('[data-c-escolha] >> nth=0');
      else if (/resultado/.test(pergunta)) await q.click('[data-c-saltar]');
      else {
        const chave = Object.keys(respostas).find((k) => pergunta.includes(k));
        assert.ok(chave, 'pergunta inesperada: ' + pergunta);
        await q.fill('#carta-texto', respostas[chave]);
        await q.click('[data-c-continuar]');
      }
      await q.waitForTimeout(150);
    }
    await q.waitForSelector('#previa-carta-dentro canvas.previa-imagem', { timeout: 15000 });
    assert.equal(await q.$('#previa-carta-dentro .cv'), null, 'sem texto da carta antes de pagar');
    assert.match(await q.textContent('#formulario-carta h2'), /A tua carta para Empresa Exemplo está pronta/);
    const carta = await q.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).carta.texto);
    assert.equal(carta.assunto, 'Candidatura à vaga de Assistente Administrativa');
    assert.match(carta.paragrafos.join(' '), /Empresa Exemplo/);
    assert.equal(await q.$('[data-acao-carta="gerar"]'), null, 'sem IA na carta');
    assert.equal(carta.saudacao, 'Exmos. Senhores,');
    // letra Times New Roman: no telemóvel (sem Times New Roman) é a Tinos, servida pelo site, já carregada
    assert.ok(await q.evaluate(() => document.fonts.check('400 14px Tinos') && document.fonts.check('700 14px Tinos')), 'letra Tinos carregada');
    assert.ok(await q.evaluate(async () => (await fetch('/fonts/tinos-400.woff2')).ok), 'ficheiro da letra no site');
    // "Ver a carta em grande" só no fim, com a carta pronta (folha A4 real, ainda imagem)
    await q.click('[data-acao-carta="grande"]');
    await q.waitForSelector('#previa-grande canvas.previa-imagem', { timeout: 15000 });
    assert.equal(await q.$('#previa-grande .cv'), null);
    await q.goBack();
    await q.waitForSelector('.ver-grande', { state: 'detached' });
    await q.screenshot({ path: `${PASTA}/5b-carta-antes.png`, fullPage: true });
    await q.click('[data-acao-carta="desbloquear"]');
    await q.waitForSelector('#planos-escolha .resumo-compra');
    assert.match(await q.textContent('#planos-escolha'), /CV \+ Carta[\s\S]*199\s*MT/, 'plano CV + Carta já escolhido, sem escolher outra vez');
  });

  await passo('melhorar: pagar plano com carta, rever a carta e descarregar o PDF', async () => {
    await q.waitForSelector('#planos-escolha .resumo-compra');
    await q.route('https://checkout.escalepay.com/**', (r) => r.fulfill({ body: 'checkout falso' }));
    await Promise.all([q.waitForURL(/checkout\.escalepay\.com\/1003/), q.click('[data-metodo=mpesa]')]);
    await q.goBack();
    await q.waitForSelector('#btn-ja-paguei:not([hidden])');
    await pagar('PEDIDO-B', '840000002', '1003', await q.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).sessao));
    await q.click('#btn-ja-paguei');
    await q.waitForSelector('#faixa-pago >> text=CV + Carta', { timeout: 20000 });
    await q.waitForSelector('#carregar', { state: 'hidden', timeout: 20000 });
    assert.equal(await q.inputValue('[data-c="pessoal.nome"]'), 'Ana Lúcia Macamo', 'o nome e os contactos não mudam');
    await q.click('#faixa-pago a[href="#carta"]');
    await q.waitForSelector('[data-texto="paragrafos"]', { timeout: 20000 });
    await q.fill('[data-texto="assunto"]', 'Candidatura à vaga de Assistente Administrativa (ref. 12)');
    // estilo da carta: por defeito igual ao CV; o cliente pode escolher a tradicional
    assert.equal(await q.getAttribute('[data-estilo-carta="cv"]', 'aria-checked'), 'true', 'por defeito: igual ao CV');
    const [dIgual] = await Promise.all([q.waitForEvent('download'), q.click('text=Descarregar carta (PDF)')]);
    await dIgual.saveAs(`${PASTA}/carta-igual-cv.pdf`);
    const textoIgual = await textoDoPDF(await readFile(`${PASTA}/carta-igual-cv.pdf`));
    assert.match(textoIgual, /Formação académica/, 'carta igual ao CV leva a barra lateral do modelo');
    assert.match(textoIgual, /\(ref\. 12\)/);
    await q.click('[data-estilo-carta="tradicional"]');
    assert.equal(await q.getAttribute('[data-estilo-carta="tradicional"]', 'aria-checked'), 'true');
    const [download] = await Promise.all([q.waitForEvent('download'), q.click('text=Descarregar carta (PDF)')]);
    await download.saveAs(`${PASTA}/carta.pdf`);
    assert.equal(contarPaginasPDF(await readFile(`${PASTA}/carta.pdf`)), 1);
    const textoCarta = await textoDoPDF(await readFile(`${PASTA}/carta.pdf`));
    assert.match(textoCarta, /Direcção de Recursos Humanos/);
    assert.match(textoCarta, /\(ref\. 12\)/, 'a edição do assunto vai para o PDF');
    assert.match(textoCarta, /Ana Lúcia Macamo/);
    await q.screenshot({ path: `${PASTA}/6-carta.png`, fullPage: true });
  });

  await passo('CV longo no plano de 2 páginas gera exatamente 2 páginas', async () => {
    await q.goto(BASE + '/#criar');
    await q.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('ruqzora-cv:v1'));
      const exp = { cargo: 'Motorista', empresa: 'Empresa Y', local: 'Maputo', inicio: '2018', fim: '2022', tarefas: ['Fiz entregas de mercadoria a clientes em várias zonas da cidade, com cuidado e pontualidade.', 'Verifiquei o estado da viatura antes de cada viagem.', 'Registei as entregas feitas no fim de cada dia.'] };
      e.cv.experiencias = Array.from({ length: 8 }, () => exp);
      localStorage.setItem('ruqzora-cv:v1', JSON.stringify(e));
    });
    await q.reload();
    const [download] = await Promise.all([q.waitForEvent('download'), q.click('#faixa-pago >> text=Descarregar PDF')]);
    await download.saveAs(`${PASTA}/cv-2pag.pdf`);
    assert.equal(contarPaginasPDF(await readFile(`${PASTA}/cv-2pag.pdf`)), 2);
    assert.match(await textoDoPDF(await readFile(`${PASTA}/cv-2pag.pdf`)), /anamacamo@gmail\.com/, 'e-mail inteiro no texto do PDF');
  });
  await ctx2.close();

  // Bug do dono (dez. 2026): CV com 8 trabalhos lido do PDF → metade perdida e buracos no fim da página.
  // Agora: tudo lido, cabe em 2 páginas em todos os modelos e nenhuma tarefa fica cortada entre páginas.
  await passo('CV lido com 8 trabalhos: 2 páginas em todos os modelos, tarefas nunca cortadas entre páginas', async () => {
    const c = await navegador.newContext({ viewport: { width: 900, height: 1200 } });
    const q2 = await c.newPage();
    await q2.goto(BASE + '/');
    const texto = await readFile(new URL('../cvs/cv16-tabelas-duas-colunas.txt', import.meta.url), 'utf8');
    const res = await q2.evaluate(async (texto) => {
      const I = await import('/importar.js'); const A = await import('/assistente.js'); const C = await import('/cv.js');
      const cv = A.compilarCV(I.lerCV(texto).R);
      const saida = [];
      for (const modelo of C.MODELOS.map((m) => m.id)) {
        document.body.innerHTML = `<div style="width:794px">${C.htmlCV(cv, { modelo })}</div>`;
        const el = document.querySelector('.cv');
        const r = C.paginar(el, 2);
        const topo = el.getBoundingClientRect().top;
        const cortadas = [...el.querySelectorAll('li')].filter((li) => {
          const a = li.getBoundingClientRect().top - topo; const b = a + li.offsetHeight;
          return Math.floor(a / C.A4_A) !== Math.floor((b - 1) / C.A4_A);
        }).length;
        // pedido do dono: a barra lateral não pode ficar vazia — cursos/referências podem ir para lá, mas só uma vez
        const visiveis = (txt) => el.innerText.split(txt).length - 1;
        const lado = el.querySelector('.cv-coluna[data-barra]');
        const ladoP2 = lado ? [...lado.children].some((x) => x.offsetHeight && x.getBoundingClientRect().top - topo >= C.A4_A) : null;
        saida.push({ modelo, paginas: r.paginas, cabe: r.cabe, cortadas, exps: el.querySelectorAll('li').length > 0 && el.textContent.includes('Supervisor de Investigação'),
          ref: visiveis('Paulo Mabunda'), templates: el.querySelectorAll('template').length, temBarra: Boolean(lado), ladoP2 });
      }
      return saida;
    }, texto);
    for (const r of res) {
      assert.ok(r.cabe && r.paginas === 2, `${r.modelo}: ${r.paginas} páginas`);
      assert.equal(r.cortadas, 0, `${r.modelo}: tarefa cortada entre páginas`);
      assert.ok(r.exps, `${r.modelo}: falta o trabalho mais antigo`);
      assert.equal(r.ref, 1, `${r.modelo}: a referência aparece ${r.ref} vezes`);
      assert.equal(r.templates, 0, `${r.modelo}: ficou um <template>`);
      if (r.temBarra) assert.ok(r.ladoP2, `${r.modelo}: a barra lateral da 2.ª página ficou vazia`);
    }
    await c.close();
  });

  // Pedido do dono (dez. 2026): sem IA, a nota não serve; fica escondida e o site leva sempre a criar o CV.
  await passo('nota escondida para os clientes: sem botões da nota, #melhorar e /nota levam a criar, 1.ª pergunta = área', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'], semNota: true });
    const pg = await c.newPage();
    await pg.goto(BASE + '/');
    assert.equal(await pg.locator('a[href="#melhorar"]:visible').count(), 0, 'nenhum botão da nota à vista');
    await pg.goto(BASE + '/#melhorar');
    await pg.waitForFunction(() => location.hash === '#criar');
    await pg.waitForSelector('.assist-pergunta');
    assert.doesNotMatch(await pg.textContent('.assist-pergunta'), /Já tens um CV/);
    await pg.goto(BASE + '/nota');
    await pg.waitForFunction(() => location.hash === '#criar');
    assert.ok(await pg.locator('#ecra-melhorar').isHidden());
    await c.close();
  });

  // Telemóvel com "reduzir animações" ligado (Samsung, poupança de bateria): a análise e a nota
  // a subir continuam a aparecer (antes saltava tudo e a nota aparecia "do nada").
  await passo('reduzir animações ligado: "A analisar…" e a nota a subir continuam a aparecer', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'], reducedMotion: 'reduce' });
    const r = await c.newPage();
    await r.goto(BASE + '/#melhorar');
    await r.waitForSelector('text=Quanto vale o teu CV?');
    await r.setInputFiles('#ficheiro-cv', pdfAntigo);
    await r.waitForSelector('.a-analisar >> text=A analisar o teu CV', { timeout: 30000 });
    await r.waitForTimeout(1500);
    const primeiro = Number(await r.textContent('.a-analisar .mostrador.ao-vivo .analise-nota'));
    await r.waitForSelector('.mostrador.principal[data-final="1"]', { timeout: 30000 });
    const final = Number(await r.textContent('.mostrador.principal .analise-nota'));
    assert.ok(primeiro < final, `a nota sobe à vista (${primeiro} → ${final})`);
    await c.close();
  });

  // Erro reportado pelo dono: ao abrir "Ver a nota", aparecia a análise antiga (e o botão "Melhorar") antes de enviar o ficheiro.
  await passo('"Ver a nota": antes de enviar o CV só aparece o envio e um exemplo; a análise antiga não aparece sozinha', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'] });
    const r = await c.newPage();
    await r.goto(BASE + '/#melhorar');
    assert.ok(await r.isVisible('#exemplo-relatorio'), 'exemplo do relatório');
    assert.match(await r.textContent('#exemplo-relatorio'), /Exemplo/);
    assert.ok(await r.isHidden('#resultado-diagnostico'));
    await r.setInputFiles('#ficheiro-cv', pdfAntigo);
    await r.waitForSelector('.mostrador.principal[data-final="1"]', { timeout: 40000 });
    assert.ok(await r.isHidden('#exemplo-relatorio'), 'o exemplo sai quando aparece o resultado verdadeiro');
    // sai e volta a entrar: começa limpo, com um atalho para o último resultado
    await r.goto(BASE + '/#inicio');
    await r.click('.heroi >> text=Ver a nota do meu CV');
    await r.waitForSelector('text=Quanto vale o teu CV?');
    assert.ok(await r.isHidden('#resultado-diagnostico'), 'sem análise antes de enviar o ficheiro');
    assert.equal(await r.$('.barra-melhorar'), null, 'sem o botão fixo "Melhorar o meu CV"');
    assert.ok(await r.isVisible('#exemplo-relatorio'));
    await r.screenshot({ path: `${PASTA}/ver-nota-limpo.png` });
    await r.click('[data-ver-ultima]');
    await r.waitForSelector('#resultado-diagnostico .mostrador.principal');
    await c.close();
  });
} finally {
  await passo('computador: os estilos todos numa grelha (4 por linha, sem setas) e, ao clicar, em grande', async () => {
    const c = await navegador.newContext({ viewport: { width: 1366, height: 800 } });
    await c.addInitScript(() => {
      if (sessionStorage.getItem('f')) return;
      sessionStorage.setItem('f', '1');
      localStorage.setItem('ruqzora-cv:v1', JSON.stringify({ sessao: 'setasSetasSetasSetas1234', origem: 'criar', assist: { R: { nome: 'Ana Teste', genero: 'Feminino', area: 'vendas', objetivo: 'Vendedora', foco: 'ats', telefone: '84 000 0001', temExp: 'Não', nivel: '12.ª classe' }, pos: 999, ativo: true, fase: 'escolher' } }));
    });
    const pg = await c.newPage();
    await pg.goto(BASE + '/#criar');
    await pg.waitForSelector('.estilos-grelha .estilo-cartao');
    assert.equal(await pg.$('[data-seta-estilo]'), null, 'sem setas');
    const nomes = await pg.$$eval('.estilo-nome', (e) => e.map((x) => x.textContent));
    assert.deepEqual(nomes.slice(0, 3), ['ATS Moderno', 'ATS Clássico', 'ATS Organizado'], 'sistemas automáticos: os 3 ATS primeiro');
    assert.match(await pg.textContent('.estilos-frase'), /3 primeiros são os mais seguros/);
    assert.match(await pg.textContent('.estilos-grelha .selo-rec'), /Recomendado/);
    const tops = await pg.$$eval('.estilo-cartao', (e) => e.slice(0, 5).map((x) => Math.round(x.getBoundingClientRect().top)));
    assert.ok(tops[0] === tops[3] && tops[4] > tops[3], '4 por linha no computador');
    await pg.click('[data-ver-estilo="4"]');
    await pg.waitForFunction(() => document.querySelectorAll('.pontos button')[4]?.classList.contains('ativo'));
    await pg.click('[data-ponto-estilo="6"]');
    await pg.waitForFunction(() => document.querySelectorAll('.pontos button')[6]?.classList.contains('ativo'));
    await pg.click('[data-ver-todos]');
    await pg.waitForSelector('.estilos-grelha', { state: 'visible' });
    await pg.click('[data-ver-estilo="1"]');
    await pg.click('[data-escolher-estilo]');
    await pg.waitForSelector('.desbloquear');
    assert.match(await pg.textContent('.revelado-topo'), /ATS Clássico/);
    await c.close();
  });

  await passo('e-Mola: o dono gera um código na página de administração e o cliente desbloqueia o CV com ele', async () => {
    // 1) o dono entra e gera o código
    const ca = await navegador.newContext({ viewport: { width: 420, height: 900 } });
    const adm = await ca.newPage();
    adm.on('dialog', (d) => d.accept());
    await adm.goto(BASE + '/admin.html');
    await adm.fill('#senha', 'errada-123');
    await adm.click('#btn-entrar');
    await adm.waitForSelector('#erro-entrar >> text=Senha errada');
    await adm.fill('#senha', 'senha-local-123');
    await adm.click('#btn-entrar');
    await adm.waitForSelector('#planos button >> text=CV Profissional');
    await adm.click('#planos button >> text=CV Profissional');
    await adm.waitForSelector('#resultado:not([hidden])');
    const cod = (await adm.textContent('#codigo')).trim();
    assert.match(cod, /^CV-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    await adm.screenshot({ path: `${PASTA}/admin.png`, fullPage: true });
    // 2) o cliente, no ecrã de pagamento, vê como pagar por e-Mola e escreve o código
    const c = await navegador.newContext({ ...devices['Pixel 5'], acceptDownloads: true });
    await c.addInitScript(() => {
      if (sessionStorage.getItem('f')) return;
      sessionStorage.setItem('f', '1');
      localStorage.setItem('ruqzora-cv:v1', JSON.stringify({ sessao: 'sessaoEmolaEmolaEmola1234', origem: 'criar', plano: 'cv2', passo: 7,
        cv: { pessoal: { nome: 'Joana Teste', titulo: 'Recepcionista' }, perfil: 'Tenho experiência em atendimento.', experiencias: [], formacao: [{ curso: '12.ª classe', instituicao: 'Escola Y', fim: '2018' }], competencias: ['Atendimento'], idiomas: [], extras: [] } }));
    });
    const pg = await c.newPage();
    await pg.goto(BASE + '/#pagar');
    await pg.click('[data-metodo=emola]');
    await pg.waitForSelector('#emola:not([hidden])');
    assert.match(await pg.textContent('#emola'), /149 MT/);
    assert.match(await pg.textContent('#emola'), /87 176 8651/);
    assert.match(await pg.getAttribute('#emola-wa', 'href'), /wa\.me\/258840000000/);
    assert.match(await pg.getAttribute('#emola-wa', 'class'), /btn-verde-whats/, 'comprovativo: botão verde do WhatsApp');
    await pg.fill('#codigo-desbloqueio', 'CV-AAAA-BBBB');
    await pg.click('#btn-codigo');
    await pg.waitForSelector('#estado-pagamento >> text=Código não encontrado');
    await pg.fill('#codigo-desbloqueio', cod.toLowerCase());
    await pg.click('#btn-codigo');
    await pg.waitForSelector('#faixa-pago', { timeout: 20000 });
    await pg.waitForSelector('#carregar', { state: 'hidden', timeout: 20000 });
    const [download] = await Promise.all([pg.waitForEvent('download'), pg.click('#faixa-pago >> text=Descarregar PDF')]);
    await download.saveAs(`${PASTA}/cv-emola.pdf`);
    assert.equal(contarPaginasPDF(await readFile(`${PASTA}/cv-emola.pdf`)), 1);
    // 3) o código não serve para outro CV, e o dono vê-o como usado
    const r = await fetch(`${BASE}/api/codigo`, { method: 'POST', body: JSON.stringify({ acao: 'usar', codigo: cod, sessao: 'outraSessaoEmola12345678' }) });
    assert.equal(r.status, 409);
    await adm.click('#btn-atualizar');
    await adm.waitForSelector('#lista >> text=usado');
    await ca.close();
    await c.close();
  });

  await passo('passados 7 dias o acesso pago termina e o CV volta a precisar de ser desbloqueado', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'] });
    await c.addInitScript(() => {
      if (sessionStorage.getItem('f')) return;
      sessionStorage.setItem('f', '1');
      const corpo = btoa(JSON.stringify({ s: 'sessaoAntigaAntiga12345', p: 'cv2', o: 'X', exp: Date.now() - 1000 })).replace(/=+$/, '');
      localStorage.setItem('ruqzora-cv:v1', JSON.stringify({ sessao: 'sessaoAntigaAntiga12345', origem: 'criar', plano: 'cv2', passo: 0, token: corpo + '.assinatura', planoPago: 'cv2', nomeFixo: 'Joana Teste',
        cv: { pessoal: { nome: 'Joana Teste', titulo: 'Recepcionista' }, perfil: 'Tenho experiência em atendimento.', experiencias: [], formacao: [{ curso: '12.ª classe', instituicao: 'Escola Y', fim: '2018' }], competencias: ['Atendimento'], idiomas: [], extras: [] } }));
    });
    const pg = await c.newPage();
    await pg.goto(BASE + '/#pagar');
    await pg.waitForSelector('#planos-escolha >> text=7 dias');
    const e = await pg.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')));
    assert.equal(e.token, '', 'o acesso terminou');
    assert.equal(e.cv.pessoal.nome, 'Joana Teste', 'o CV continua guardado');
    assert.notEqual(e.sessao, 'sessaoAntigaAntiga12345', 'sessão nova para o novo pagamento');
    assert.ok(await pg.isVisible('[data-metodo=mpesa]'), 'pode desbloquear de novo');
    await c.close();
  });

  await passo('conta de amostra: o dono abre o CV de exemplo desbloqueado, navega com a barra e ao sair volta o CV que lá estava', async () => {
    const c = await navegador.newContext({ ...devices['Pixel 5'], acceptDownloads: true });
    await c.addInitScript(() => {
      if (localStorage.getItem('ja-preparado')) return;
      localStorage.setItem('ja-preparado', '1');
      localStorage.setItem('ruqzora-cv:v1', JSON.stringify({ sessao: 'sessaoAntesDaDemo1234567', origem: 'criar', plano: 'cv2', passo: 7,
        cv: { pessoal: { nome: 'Joana Antes', titulo: 'Recepcionista' }, perfil: 'x', experiencias: [], formacao: [], competencias: [], idiomas: [], extras: [] } }));
    });
    const pg = await c.newPage();
    pg.on('dialog', (d) => d.accept());
    await pg.goto(BASE + '/admin.html');
    await pg.fill('#senha', 'senha-local-123');
    await pg.click('#btn-entrar');
    await pg.click('#btn-demo');
    await pg.waitForURL(/#criar$/);
    await pg.waitForSelector('#barra-demo:not([hidden])');
    await pg.waitForSelector('#faixa-pago', { timeout: 20000 });
    assert.match(await pg.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).cv.pessoal.nome), /Pedro Langa/);
    // a barra leva logo à página inicial e à "Ver a nota", e continua lá
    await pg.click('#barra-demo >> text=Início');
    await pg.waitForSelector('#ecra-inicio:not([hidden])');
    assert.ok(await pg.isVisible('#barra-demo'), 'barra continua na página inicial');
    // "Criar o meu CV" na página inicial começa do zero (percurso de um cliente novo)
    await pg.click('#ecra-inicio a[href="#criar"] >> nth=0');
    await pg.waitForSelector('#ecra-criar:not([hidden])');
    assert.equal(await pg.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).token), '', 'cliente novo: nada desbloqueado');
    assert.ok(!(await pg.isVisible('#faixa-pago >> text=Descarregar PDF')), 'cliente novo: sem descarregar');
    assert.ok(await pg.isVisible('#barra-demo'), 'barra continua no percurso de cliente novo');
    await pg.click('#barra-demo >> text=Ver a nota');
    await pg.waitForSelector('#ecra-melhorar:not([hidden])');
    await pg.click('#barra-demo >> text=CV do Pedro');
    await pg.waitForSelector('#faixa-pago');
    await pg.waitForSelector('#carregar', { state: 'hidden', timeout: 20000 });
    const [download] = await Promise.all([pg.waitForEvent('download'), pg.click('#faixa-pago >> text=Descarregar PDF')]);
    await download.saveAs(`${PASTA}/cv-demo.pdf`);
    assert.match(await textoDoPDF(await readFile(`${PASTA}/cv-demo.pdf`)), /Pedro Langa/);
    // sair: volta o CV que estava antes neste aparelho
    await pg.click('#btn-sair-demo');
    await pg.waitForLoadState('load');
    await pg.waitForSelector('#barra-demo', { state: 'hidden' });
    assert.equal(await pg.evaluate(() => JSON.parse(localStorage.getItem('ruqzora-cv:v1')).cv.pessoal.nome), 'Joana Antes');
    await c.close();
  });

  await navegador.close();
  servidor?.kill();
}

console.log(`\n${ok} passos ok, ${erros.length} problemas`);
if (erros.length) {
  console.log(erros.join('\n'));
  process.exit(1);
}
