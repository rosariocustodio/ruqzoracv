// CVCerto (Ruqzora) — aplicação no navegador.
// O CV vive SÓ no localStorage do cliente. O servidor só vê o texto quando a IA é usada.
import { iniciarPixel, pixel } from './pixel.js';
import { iniciarClarity } from './clarity.js';
import { esc, iniciais, htmlCV, htmlCarta, paginar, descarregarPDF, cvVazio, CORES, MODELOS, carregarLetraCarta, letraCartaPronta, precisaLetraCarta, A4_L, A4_A, carregarScript } from './cv.js';
import { criarAssistente, compilarCV, respostasNovas, modeloRecomendado, definirPais, sequencia, calcularFaltam, notaAtiva, CIDADES_MZ, CIDADES_AO } from './assistente.js';
import { ic } from './icones.js';
import { lerCV, analisar, textoDoPdf } from './importar.js';
import { PERGUNTAS_CARTA, sequenciaCarta, montarCarta, TIPOS } from './cartas.js';
import { mesmoNomeCorrigido } from './nome.js';

// ======================================================================
// Estado
// ======================================================================
const CHAVE = 'ruqzora-cv:v1';
const PLANOS_PADRAO = [
  { id: 'cv2', nome: 'CV Profissional', preco: 149, paginas: 2, carta: false, checkout: '' },
  { id: 'carta', nome: 'CV + Carta de candidatura', preco: 199, paginas: 2, carta: true, checkout: '' },
];
const vantagens = (id) => ({
  cv1: ['CV de 1 página em PDF (A4)'],
  cv2: ['O teu CV em PDF, sem marcas, pronto a enviar', CONFIG.ia ? 'A IA melhora a escrita das tuas frases' : 'Podes rever e editar tudo antes de descarregar', '1 ou 2 páginas, conforme o teu CV precisar'],
  carta: ['Tudo do CV Profissional', 'Carta de candidatura personalizada para a vaga e a empresa', 'Carta em PDF, pronta a enviar'],
}[id] || []);

let CONFIG = { planos: PLANOS_PADRAO, whatsapp: '', pais: '', ia: false, moeda: 'MT' };
/** Preço com a moeda do visitante: "149 MT" em Moçambique, "2 100 Kz" em Angola. */
const moeda = () => CONFIG.moeda || 'MT';
const valorPreco = (n) => (Number(n) >= 1000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : String(n ?? ''));
const precoTxt = (n) => `${valorPreco(n)} ${moeda()}`;
const angola = () => CONFIG.moeda === 'Kz';
let E = carregarEstado();

function novaSessao() {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function estadoNovo() {
  return {
    sessao: novaSessao(),
    origem: 'criar',
    modelo: 'azul',
    cor: CORES[0],
    plano: 'cv2',
    telefone: '',
    token: '',
    planoPago: '',
    usosRestantes: null,
    iaInicial: false,
    cv: cvVazio(),
    cvAnterior: null,
    texto: '',
    diagnostico: null,
    carta: { vaga: '', empresa: '', notas: '', texto: null, r: {}, pos: 0, etapa: 'perguntas' },
    passo: 0,
    aguardar: null,
    modeloEscolhido: false,
    semFoto: false,
    funil: {},
    nomeFixo: '', // nome com que o CV pago foi descarregado (só pequenas correções depois)
    expirou: false,
    assist: { R: respostasNovas(), pos: 0, ativo: true },
  };
}

function carregarEstado() {
  try {
    const e = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (e && e.sessao) {
      const base = estadoNovo();
      const r = { ...base, ...e, cv: { ...base.cv, ...e.cv, pessoal: { ...base.cv.pessoal, ...(e.cv?.pessoal || {}) } }, carta: { ...base.carta, ...(e.carta || {}) } };
      // Estado guardado antes de existir o assistente: quem ainda não pagou passa a ver as perguntas.
      if (!CORES.includes(r.cor)) r.cor = CORES[0];
      // O plano "CV 1 página" deixou de estar à venda: quem ainda não pagou passa para o CV Profissional.
      if (!(e.token && e.planoPago) && r.plano === 'cv1') r.plano = 'cv2';
      if (!e.assist) r.assist = { R: respostasNovas(), pos: 0, ativo: !(e.token && e.planoPago) };
      return r;
    }
  } catch { /* estado estragado: começa de novo */ }
  return estadoNovo();
}

let avisouEspaco = false;
function guardar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(E));
  } catch {
    if (!avisouEspaco) {
      avisouEspaco = true;
      toast('O telemóvel não tem espaço para guardar tudo. Experimenta uma foto mais pequena.', 'erro');
    }
  }
  atualizarTopo();
}

const pago = () => Boolean(E.token && E.planoPago);
// Pedido do dono: um pagamento = o CV de uma pessoa. Depois do 1.º PDF, o nome só aceita pequenas correções.
const nomeTrocado = () => Boolean(pago() && !E.demo && E.nomeFixo && !mesmoNomeCorrigido(E.cv.pessoal.nome, E.nomeFixo));
const limpo = () => pago() && !nomeTrocado();
const DIAS_ACESSO = 7;

/** O token traz a data de fim (exp); o servidor também a confirma. */
function tokenExpirado() {
  if (!E.token) return false;
  try {
    const d = JSON.parse(atob(E.token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof d.exp === 'number' && d.exp < Date.now();
  } catch { return false; }
}

/** Pedido do dono: o acesso pago dura 7 dias; depois tudo recomeça (o CV continua guardado). */
function acessoTerminou() {
  Object.assign(E, { token: '', planoPago: '', aguardar: null, nomeFixo: '', usosRestantes: null, sessao: novaSessao(), expirou: true });
  guardar();
}

function fixarNome() {
  if (E.demo || E.nomeFixo || !(E.cv.pessoal.nome || '').trim()) return;
  E.nomeFixo = E.cv.pessoal.nome.trim();
  guardar();
}

function avisoNomeTrocado() {
  return `<div class="cartao aviso-nome" style="border-left:4px solid var(--atencao, #d97706)">
      <strong>Este CV foi desbloqueado para ${esc(E.nomeFixo)}</strong>
      <p class="nota" style="margin:4px 0 10px">Cada pagamento serve para o CV de uma pessoa. Podes corrigir gralhas no nome, mas não trocar por outra pessoa.</p>
      <div class="navegacao" style="flex-wrap:wrap">
        <button class="btn btn-peq" data-acao="repor-nome">Repor o nome ${esc(E.nomeFixo.split(/\s+/)[0])}</button>
        <button class="btn btn-sec btn-peq" data-acao="outra-pessoa">Fazer este CV para ${esc((E.cv.pessoal.nome || 'outra pessoa').trim().split(/\s+/)[0] || 'outra pessoa')}</button>
      </div>
    </div>`;
}
const planoInfo = (id) => CONFIG.planos.find((p) => p.id === id) || PLANOS_PADRAO.find((p) => p.id === id) || PLANOS_PADRAO[0];
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

function normalizarTelefone(v) {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9 && d.startsWith('8')) d = '258' + d;
  else if (d.length === 9 && d.startsWith('9')) d = '244' + d;
  return d.length >= 9 && d.length <= 15 ? d : '';
}

function cvTemConteudo(cv = E.cv) {
  return Boolean(cv.pessoal.nome || cv.perfil || cv.experiencias.length || cv.formacao.length);
}

function cvSemFoto(cv = E.cv) {
  const c = JSON.parse(JSON.stringify(cv));
  delete c.pessoal.foto;
  return c;
}

// ======================================================================
// Pequenas ajudas de interface
// ======================================================================
function toast(msg, tipo = 'info') {
  let t = $('#toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:16px;right:16px;bottom:84px;z-index:60;max-width:560px;margin:0 auto;box-shadow:0 6px 20px rgba(0,0,0,.18)';
    document.body.appendChild(t);
  }
  t.className = `aviso ${tipo}`;
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, tipo === 'erro' ? 8000 : 4500);
}

function carregando(texto, sub = '') {
  const c = $('#carregar');
  if (!texto) { c.hidden = true; return; }
  $('#carregar-texto').textContent = texto;
  $('#carregar-sub').textContent = sub;
  c.hidden = false;
}

function aviso(tipo, html) {
  return `<div class="aviso ${tipo}">${html}</div>`;
}

function linkWhatsApp(texto = 'Olá! Vim do site CVCerto. Prefiro que façam o meu CV por mim.') {
  return CONFIG.whatsapp ? `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}` : '';
}

/** Mostra o que só existe com a IA ligada (data-so-ia) e o texto alternativo para quando está desligada (data-sem-ia). */
function aplicarModoIA() {
  $$('[data-so-ia]').forEach((el) => { el.hidden = !CONFIG.ia; });
  $$('[data-sem-ia]').forEach((el) => { el.hidden = CONFIG.ia; });
}

function atualizarWhatsApp() {
  const link = linkWhatsApp();
  $$('[data-whatsapp]').forEach((a) => { a.hidden = !link; if (link) a.href = link; });
  $$('[data-whatsapp-nota]').forEach((n) => { n.hidden = !link; });
  // links gerais ("Falar connosco"): mensagem de dúvida, não "Prefiro que façam por mim"
  const duvida = linkWhatsApp('Olá! Vim do site CVCerto e tenho uma dúvida.');
  $$('[data-whatsapp-duvida]').forEach((a) => { a.hidden = !duvida; if (duvida) a.href = duvida; });
}

/** Botão fixo do WhatsApp: sobe quando há uma barra/botão fixo no fundo do ecrã (nunca os tapa). */
function posicionarWhats() {
  const w = $('.whats-fixo');
  if (!w) return;
  // pedido do dono (Clarity, dez. 2026): o botão verde só na página inicial; nos outros ecrãs distraía
  // (no pagamento há o link pequeno "Precisas de ajuda? Fala connosco")
  const soInicio = !$('#ecra-inicio').hidden;
  w.classList.toggle('fora', !soInicio);
  document.body.classList.toggle('com-whats', soInicio && !w.hidden);
  if (w.hidden || !soInicio) return;
  const alto = window.innerHeight;
  let subir = 0;
  $$('.barra-baixo, [data-escolher-estilo]').forEach((el) => {
    if (!el.offsetParent) return; // escondido
    const r = el.getBoundingClientRect();
    if (r.top < alto && r.bottom > alto - 90 && r.right > window.innerWidth - 90) subir = Math.max(subir, alto - r.top);
  });
  w.style.bottom = subir ? `${Math.round(subir + 12)}px` : '';
}
// Página inicial v2: cada secção aparece ao chegar ao ecrã. Sem IntersectionObserver, mostra tudo.
function ligarRevelar() {
  const els = document.querySelectorAll('[data-revelar]');
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('visto')); return; }
  const obs = new IntersectionObserver((entradas) => {
    for (const e of entradas) if (e.isIntersecting) { e.target.classList.add('visto'); obs.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  els.forEach((el) => obs.observe(el));
}

function ligarWhatsFixo() {
  let pedido = 0;
  const agendar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; posicionarWhats(); }); };
  ['scroll', 'resize', 'hashchange', 'popstate'].forEach((e) => window.addEventListener(e, agendar, { passive: true }));
  document.addEventListener('click', () => setTimeout(agendar, 60), true);
  setInterval(agendar, 1000);
  agendar();
}

/** Barra fixa "Criar o meu CV" + WhatsApp: só aparece depois de passar o topo, para não tapar o exemplo. */
function ligarWhatsFlutuante() {
  const flut = $('.barra-cta');
  if (!flut) return;
  const ver = () => flut.classList.toggle('visivel', window.scrollY > 500);
  window.addEventListener('scroll', ver, { passive: true });
  ver();
}

function atualizarTopo() {
  $('#btn-meu-cv').hidden = !(pago() || cvTemConteudo());
  const bd = $('#barra-demo');
  if (bd) bd.hidden = !E.demo;
}

/** Lê uma resposta que pode vir com espaços antes do JSON (respostas longas). */
async function lerResposta(res) {
  const texto = await res.text();
  try {
    return JSON.parse(texto.trim() || '{}');
  } catch {
    return { erro: 'Resposta inesperada do servidor. Tenta de novo.' };
  }
}

async function postar(caminho, dados) {
  let res;
  try {
    res = await fetch(caminho, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados) });
  } catch {
    throw Object.assign(new Error('Sem ligação à internet. Verifica a rede e tenta de novo.'), { codigo: 'rede' });
  }
  const r = await lerResposta(res);
  if (!res.ok || r.erro) throw Object.assign(new Error(r.erro || 'Erro ' + res.status), { codigo: r.codigo, status: res.status });
  return r;
}

// ======================================================================
// Pré-visualização
// ======================================================================
function larguraUtil(el) {
  const pai = el.parentElement;
  const s = getComputedStyle(pai);
  return pai.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
}

function desenharPrevia(alvo, html, maxPaginas, { marcaAgua = false, soPrimeira = false } = {}) {
  // a carta só se mede e desenha com a letra certa já carregada (Times New Roman / Tinos)
  if (precisaLetraCarta(html) && !letraCartaPronta()) {
    carregarLetraCarta().then(() => desenharPrevia(alvo, html, maxPaginas, { marcaAgua, soPrimeira }));
    return null;
  }
  const largura = Math.min(larguraUtil(alvo), A4_L);
  if (largura <= 0) return null;
  const escala = largura / A4_L;
  // Antes do pagamento, o CV nunca fica como texto no ecrã: é transformado numa imagem
  // de baixa resolução com a marca de água gravada (ver rasterizarPrevia).
  if (marcaAgua) return rasterizarPrevia(alvo, html, maxPaginas, largura, soPrimeira);
  alvo.classList.remove('previa-protegida');
  alvo.innerHTML = `<div class="escala" style="transform:scale(${escala})">${html}</div>`;
  const el = $('.cv', alvo);
  const r = paginar(el, maxPaginas);
  const paginasVisiveis = soPrimeira ? 1 : r.paginas;
  alvo.style.width = `${largura}px`;
  alvo.style.height = `${paginasVisiveis * A4_A * escala}px`;
  const extra = $('.escala', alvo);
  for (let i = 1; i < paginasVisiveis; i++) {
    extra.insertAdjacentHTML('beforeend', `<div class="quebra" style="top:${i * A4_A}px"><span>Página ${i + 1}</span></div>`);
  }
  return r;
}

/** Ocupação da folha (0 a 1) da última página: útil para testes e ajustes. */
function ocupacaoDaFolha(el, paginas) {
  let fim = 0;
  for (const col of el.querySelectorAll('.cv-coluna')) {
    const u = col.lastElementChild;
    if (u) fim = Math.max(fim, u.offsetTop + u.offsetHeight);
  }
  return (fim - (paginas - 1) * A4_A) / A4_A;
}

/**
 * Pré-visualização protegida (antes do pagamento):
 *  - o CV é montado fora do ecrã e convertido numa imagem com resolução só um pouco acima
 *    do que o ecrã precisa (lê-se bem no telemóvel; ampliada ou impressa fica desfocada);
 *  - a marca de água é desenhada DENTRO da imagem (não se apaga no navegador);
 *  - é um <canvas>: sem texto para selecionar e sem "guardar imagem" no toque longo.
 * Se a biblioteca não carregar (sem rede), mostra o CV com a marca de água por cima.
 */
function rasterizarPrevia(alvo, html, maxPaginas, largura, soPrimeira) {
  const escala = largura / A4_L;
  const palco = document.createElement('div');
  palco.className = 'palco-pdf';
  palco.innerHTML = html;
  document.body.appendChild(palco);
  const el = palco.firstElementChild;
  const r = paginar(el, maxPaginas);
  const paginas = soPrimeira ? 1 : r.paginas;
  alvo.dataset.ocupacao = ocupacaoDaFolha(el, r.paginas).toFixed(3);
  alvo.dataset.paginas = String(r.paginas);
  alvo.classList.add('previa-protegida');
  alvo.style.width = `${largura}px`;
  alvo.style.height = `${paginas * A4_A * escala}px`;
  alvo.innerHTML = '<div class="previa-espera"><div class="roda"></div></div>';
  const versao = (alvo._versao = (alvo._versao || 0) + 1);
  // Nítida em qualquer telemóvel: a imagem tem os pontos que o ecrã mostra de facto (telemóveis
  // atuais têm 2 a 3 pontos por cada ponto da página). Continua a ser imagem (sem texto para copiar).
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const resolucao = (largura * dpr) / A4_L;
  const escalaDesenho = Math.min(2, Math.max(1, Math.ceil(resolucao * 4) / 4));

  (async () => {
    try {
      await carregarScript('/vendor/html2canvas.min.js');
      // Gera em tamanho normal e reduz numa imagem nova (pedir escala < 1 à biblioteca corta o CV).
      const inteira = await window.html2canvas(el, { scale: escalaDesenho, width: A4_L, height: paginas * A4_A, windowWidth: A4_L, backgroundColor: '#ffffff', logging: false });
      if (alvo._versao !== versao) return; // entretanto foi pedida outra pré-visualização
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(A4_L * resolucao);
      canvas.height = Math.round(paginas * A4_A * resolucao);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(inteira, 0, 0, canvas.width, canvas.height);
      gravarMarcaDeAgua(canvas, paginas);
      canvas.className = 'previa-imagem';
      canvas.setAttribute('aria-label', 'Pré-visualização do teu CV com marca de água');
      alvo.replaceChildren(canvas);
    } catch {
      if (alvo._versao !== versao) return;
      alvo.innerHTML = `<div class="escala" style="transform:scale(${escala})">${html}</div>`;
      paginar($('.cv', alvo), maxPaginas);
      alvo.insertAdjacentHTML('beforeend', marcaDeAgua());
    } finally {
      palco.remove();
    }
  })();
  return r;
}

/**
 * Marca de água "AMOSTRA", gravada na imagem (modelo enviado pelo dono, dez. 2026): uma só palavra,
 * grande, cinzenta e semitransparente, em diagonal, repetida ao longo da folha. O texto do CV lê-se
 * todo por baixo, mas a captura de ecrã deixa de servir para enviar a uma empresa (um site não
 * consegue impedir capturas). O nome, no topo à direita, fica limpo. Desenha também as quebras de página.
 */
// posições do centro de cada "AMOSTRA" em cada folha (fração da largura e da altura da folha A4)
// Pedido do dono (dez. 2026): só 3 marcas por página e discretas — vê-se que é amostra, mas o CV lê-se bem.
const POSICOES_AMOSTRA = [[0.4, 0.3], [0.5, 0.58], [0.6, 0.86]];
function gravarMarcaDeAgua(canvas, paginas) {
  const ctx = canvas.getContext('2d');
  const k = canvas.width / A4_L;
  ctx.save();
  // Fase 2 (dez. 2026): letra menos pesada e um pouco mais clara — continua a estragar a captura de ecrã
  ctx.font = `700 ${Math.max(10, Math.round(78 * k))}px Helvetica, Arial, sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(6 * k)}px`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(140, 140, 140, 0.17)';
  for (let pag = 0; pag < paginas; pag++) {
    for (const [fx, fy] of POSICOES_AMOSTRA) {
      ctx.save();
      ctx.translate(fx * canvas.width, (pag + fy) * A4_A * k);
      ctx.rotate((-33 * Math.PI) / 180);
      ctx.fillText('AMOSTRA', 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
  for (let i = 1; i < paginas; i++) {
    const y = Math.round(i * A4_A * k);
    ctx.save();
    ctx.strokeStyle = '#94a3b8';
    ctx.setLineDash([6 * k, 5 * k]);
    ctx.lineWidth = Math.max(1, 2 * k);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#64748b';
    ctx.font = `600 ${Math.round(15 * k)}px Arial`;
    const rotulo = `Página ${i + 1}`;
    const w = ctx.measureText(rotulo).width + 16 * k;
    ctx.fillRect(canvas.width - w - 10 * k, y + 6 * k, w, 24 * k);
    ctx.fillStyle = '#fff';
    ctx.fillText(rotulo, canvas.width - w - 2 * k, y + 23 * k);
    ctx.restore();
  }
}

/** Marca "AMOSTRA" (sem a biblioteca de imagem): as mesmas palavras, por cima do CV. */
function marcaDeAgua() {
  const palavras = POSICOES_AMOSTRA.map(([x, y]) => `<text x="${Math.round(x * 794)}" y="${Math.round(y * 1123)}" transform="rotate(-33 ${Math.round(x * 794)} ${Math.round(y * 1123)})" text-anchor="middle" dominant-baseline="middle" fill="rgba(140,140,140,.17)" font-family="Helvetica, Arial, sans-serif" font-size="78" font-weight="700" letter-spacing="6">AMOSTRA</text>`).join('');
  return `<svg class="marca-agua" aria-hidden="true" viewBox="0 0 794 1123" preserveAspectRatio="none">${palavras}</svg>`;
}

function paginasPermitidas() {
  return planoInfo(pago() ? E.planoPago : E.plano).paginas;
}

let ultimaMedicao = { paginas: 1, cabe: true };
let temporizador = null;
function agendarPrevia() {
  clearTimeout(temporizador);
  temporizador = setTimeout(atualizarPrevias, 250);
}

function atualizarPrevias() {
  const html = htmlCV(E.cv, { modelo: E.modelo, cor: E.cor });
  const max = paginasPermitidas();
  const opcoes = { marcaAgua: !limpo() };
  let r = null;
  const lateral = $('#previa-lateral');
  if (lateral.offsetParent) r = desenharPrevia(lateral, html, max, opcoes);
  const janela = $('#janela-previa');
  if (!janela.hidden && janela.dataset.modo === 'cv') r = desenharPrevia($('#previa-janela'), html, max, opcoes) || r;
  if (!r) {
    // ninguém está a ver: mede na mesma, fora do ecrã, para avisar sobre o número de páginas
    const palco = document.createElement('div');
    palco.className = 'palco-pdf';
    palco.innerHTML = html;
    document.body.appendChild(palco);
    r = paginar(palco.firstElementChild, max);
    palco.remove();
  }
  ultimaMedicao = r;
  const texto = `${r.paginas} ${r.paginas === 1 ? 'página' : 'páginas'}${r.cabe ? '' : ' · acima do limite do plano'}`;
  $$('[data-paginas]').forEach((s) => { s.textContent = texto; });
  const av = $('#aviso-tamanho');
  if (av) av.innerHTML = r.cabe ? '' : aviso('atencao', avisoTamanho(r.paginas, max));
}

function avisoTamanho(paginas, max) {
  if (pago()) return `O teu CV tem ${paginas} páginas, mas o teu plano é de ${max}. Encurta alguns textos${CONFIG.ia ? ' ou usa “Melhorar com IA” para condensar' : ''}.`;
  return max === 1
    ? `O teu CV passa de 1 página. Encurta alguns textos${CONFIG.ia ? ', ou deixa a IA condensar o texto' : ''}.`
    : `O teu CV passa de ${max} páginas. Encurta alguns textos.`;
}

function abrirJanela(modo) {
  const j = $('#janela-previa');
  j.dataset.modo = modo;
  j.hidden = false;
  document.body.style.overflow = 'hidden';
  $('#btn-janela-continuar').hidden = !(modo === 'cv' && !pago());
  if (modo === 'cv') atualizarPrevias();
  else atualizarPreviaCarta();
}

function fecharJanela() {
  $('#janela-previa').hidden = true;
  document.body.style.overflow = '';
}

// ======================================================================
// Exemplo e preços na página de vendas
// ======================================================================
// Exemplo da página de vendas: modelo "Azul Executivo" (validado na Curriculum Certo), pessoa fictícia.
const EXEMPLO = {
  pessoal: { nome: 'Pedro Langa', titulo: 'Gestor Administrativo e Financeiro', telefone: '+258 84 000 1234', email: 'pedro.langa@email.com', localidade: 'Bairro Central, Maputo', linkedin: '', foto: '/img/exemplo-pedro.jpg' },
  perfil: 'Licenciado em Gestão, com 8 anos de experiência em administração, tesouraria e controlo orçamental. Giro equipas, otimizo processos e preparo relatórios financeiros claros para a administração. Procuro uma posição de responsabilidade numa empresa em crescimento.',
  experiencias: [
    { cargo: 'Gestor Administrativo e Financeiro', empresa: 'Grupo Bom Futuro, Lda.', local: 'Maputo', inicio: '2020', fim: 'Presente', tarefas: ['Coordeno a tesouraria, a faturação e as compras de 4 empresas do grupo.', 'Reduzi em 12% as despesas gerais com a renegociação de contratos.', 'Preparo o orçamento anual e os relatórios mensais para a administração.', 'Giro uma equipa de 5 pessoas.'] },
    { cargo: 'Contabilista Sénior', empresa: 'Escritório Contas Certas', local: '', inicio: '2016', fim: '2020', tarefas: ['Fiz a contabilidade de 25 clientes e as declarações fiscais.', 'Formei novos colaboradores no Primavera.'] },
    { cargo: 'Assistente Administrativo', empresa: 'Comercial Boa Venda, Lda.', local: '', inicio: '2014', fim: '2016', tarefas: ['Tratei da faturação, do arquivo e do apoio à gerência.'] },
  ],
  formacao: [
    { curso: 'Licenciatura em Gestão de Empresas', instituicao: 'Universidade de Maputo', local: '', inicio: '2010', fim: '2014', detalhes: '' },
    { curso: 'Pós-graduação em Finanças Empresariais', instituicao: 'Instituto Superior de Gestão', local: '', inicio: '', fim: '2018', detalhes: '' },
  ],
  competencias: ['Gestão orçamental', 'Tesouraria', 'Contabilidade', 'Liderança de equipas', 'Análise financeira', 'Primavera ERP', 'Excel avançado', 'Power BI'],
  idiomas: [{ idioma: 'Português', nivel: 'Nativo' }, { idioma: 'Inglês', nivel: 'Avançado' }, { idioma: 'Francês', nivel: 'Básico' }],
  extras: [],
  referencias: [{ nome: 'Eng.ª Rosa Malevele', cargo: 'Administradora', empresa: 'Grupo Bom Futuro', contacto: '+258 84 000 1415' }],
  referenciasDisponiveis: false,
};
const CARTA_EXEMPLO = {
  empresa: 'Banco Atlântico de Moçambique',
  assunto: 'Candidatura a Gestor Administrativo e Financeiro',
  saudacao: 'Exmo.(a) Senhor(a),',
  paragrafos: [
    'Dirijo-me a V. Exa. para apresentar a minha candidatura ao cargo de Gestor Administrativo e Financeiro. Sou licenciado em Gestão de Empresas, com pós-graduação em Finanças Empresariais, e tenho oito anos de experiência em administração e contabilidade.',
    'No Grupo Bom Futuro coordeno a tesouraria, a faturação e as compras de quatro empresas e reduzi em 12% as despesas gerais com a renegociação de contratos. Giro uma equipa de cinco pessoas e preparo o orçamento anual e os relatórios mensais da administração.',
    'Acredito que a minha experiência e o meu rigor podem contribuir para os vossos objetivos. Agradeço a atenção e fico disponível para uma entrevista.',
  ],
  despedida: 'Com os melhores cumprimentos,',
};

function desenharExemplo() {
  const cv = $('#previa-exemplo');
  const carta = $('#previa-exemplo-carta');
  if (cv.offsetParent) desenharPrevia(cv, htmlCV(EXEMPLO, { modelo: 'azul', cor: CORES[0] }), 1, { soPrimeira: true });
  if (carta.offsetParent) desenharPrevia(carta, htmlCarta(EXEMPLO, CARTA_EXEMPLO, { modelo: 'azul', aCombinar: true, cor: CORES[0], data: 'Maputo, 6 de novembro de 2026' }), 1, { soPrimeira: true });
}

/** CV e carta no exemplo: deslizar (telemóvel), separadores e setas (computador). */
function ligarExemplo() {
  const c = $('#ex-carrossel');
  const ir = (i) => c.scrollTo({ left: i * c.clientWidth, behavior: 'smooth' });
  const marcar = (i) => {
    $$('.ex-aba').forEach((b, k) => { b.classList.toggle('ativa', k === i); b.setAttribute('aria-selected', String(k === i)); });
    $$('.ex-nav .pontos i').forEach((p, k) => p.classList.toggle('ativo', k === i));
    $$('.ex-seta').forEach((b) => { b.disabled = (b.dataset.exSeta === '-1' && i === 0) || (b.dataset.exSeta === '1' && i === 1); });
    const dica = $('.exemplo .so-toque');
    if (dica) dica.innerHTML = i === 0 ? 'Desliza para ver a carta →<br>' : '← Desliza para voltar ao CV<br>';
  };
  marcar(0);
  c.addEventListener('scroll', () => marcar(Math.round(c.scrollLeft / Math.max(1, c.clientWidth))), { passive: true });
  $$('.ex-aba').forEach((b) => b.addEventListener('click', () => ir(Number(b.dataset.ex))));
  $$('.ex-seta').forEach((b) => b.addEventListener('click', () => ir(Math.max(0, Math.min(1, Math.round(c.scrollLeft / c.clientWidth) + Number(b.dataset.exSeta))))));
  // pedido do dono (Clarity: muitos toques no exemplo sem resposta): tocar no CV ou na carta abre-os em grande
  $$('#ex-carrossel .papel').forEach((papel, k) => {
    papel.classList.add('abre-grande');
    papel.setAttribute('role', 'button');
    papel.setAttribute('tabindex', '0');
    papel.setAttribute('aria-label', k === 0 ? 'Ver o CV de exemplo em grande' : 'Ver a carta de exemplo em grande');
    const abrir = () => {
      registarEvento(k === 0 ? 'exemplo_cv_grande' : 'exemplo_carta_grande');
      verEmGrande(k === 0 ? htmlCV(EXEMPLO, { modelo: 'azul', cor: CORES[0] })
        : htmlCarta(EXEMPLO, CARTA_EXEMPLO, { modelo: 'azul', aCombinar: true, cor: CORES[0], data: 'Maputo, 6 de novembro de 2026' }),
      k === 0 ? 'CV de exemplo (pessoa fictícia)' : 'Carta de exemplo (pessoa fictícia)', 1, false);
    };
    papel.addEventListener('click', abrir);
    papel.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(); } });
  });
  // página da nota: tocar no relatório de exemplo leva ao "Escolher ficheiro"
  const rel = $('#exemplo-relatorio .exemplo-rel-cartao');
  if (rel) rel.addEventListener('click', () => {
    const zona = $('#zona-ficheiro');
    zona.scrollIntoView({ behavior: 'smooth', block: 'center' });
    zona.classList.remove('chamar'); void zona.offsetWidth; zona.classList.add('chamar');
  });
}

function desenharPrecos() {
  const lista = $('#lista-precos');
  if (!lista) return; // os preços já não estão na página de vendas: aparecem só com o CV pronto
  lista.innerHTML = CONFIG.planos.map((p) => `
    <div class="preco ${p.id === 'cv2' ? 'destaque' : ''}">
      ${p.id === 'cv2' ? '<span class="selo">Recomendado</span>' : ''}
      <h3>${esc(p.nome)}</h3>
      <div class="valor">${esc(valorPreco(p.preco))} <small>${esc(moeda())}</small></div>
      <div class="pagamento-unico">Pagamento único</div>
      <ul>${vantagens(p.id).map((v) => `<li>${ic('check')}<span>${esc(v)}</span></li>`).join('')}</ul>
      <button class="btn btn-bloco ${p.id === 'cv2' ? '' : 'btn-sec'}" data-escolher-plano="${esc(p.id)}">Escolher este plano</button>
    </div>`).join('');
}

// ======================================================================
// Formulário passo a passo
// ======================================================================
const PASSOS = [
  { id: 'pessoal', titulo: 'Dados pessoais' },
  { id: 'perfil', titulo: 'Perfil profissional' },
  { id: 'experiencias', titulo: 'Experiência profissional' },
  { id: 'formacao', titulo: 'Formação académica' },
  { id: 'competencias', titulo: 'Competências' },
  { id: 'idiomas', titulo: 'Idiomas' },
  { id: 'extras', titulo: 'Cursos e extras' },
  { id: 'referencias', titulo: 'Referências' },
  { id: 'final', titulo: 'Modelo e finalizar' },
];

const LISTAS = {
  experiencias: {
    novo: () => ({ cargo: '', empresa: '', local: '', inicio: '', fim: '', tarefas: [] }),
    nome: (e) => e.cargo || e.empresa || 'Nova experiência',
    botao: '+ Adicionar experiência',
    campos: [
      ['cargo', 'Cargo / função', 'ex.: Vendedor'],
      ['empresa', 'Empresa', 'ex.: Supermercado X'],
      ['local', 'Cidade', 'ex.: Beira'],
      ['inicio', 'Início', 'ex.: 03/2021'],
      ['fim', 'Fim', 'ex.: 2023 ou Atual'],
      ['tarefas', 'O que fazias (uma tarefa por linha)', 'Ex.: atendia clientes, organizava o stock e fazia o fecho da caixa', 'linhas'],
    ],
  },
  formacao: {
    novo: () => ({ curso: '', instituicao: '', local: '', inicio: '', fim: '', detalhes: '' }),
    nome: (f) => f.curso || f.instituicao || 'Nova formação',
    botao: '+ Adicionar formação',
    campos: [
      ['curso', 'Curso / nível', 'ex.: Licenciatura em Gestão ou 12.ª classe'],
      ['instituicao', 'Escola / instituição', 'ex.: Universidade X'],
      ['local', 'Cidade', 'ex.: Nampula'],
      ['inicio', 'Início', 'ex.: 2018'],
      ['fim', 'Fim', 'ex.: 2022 ou A frequentar'],
      ['detalhes', 'Detalhes (opcional)', 'ex.: Tema da monografia, média final'],
    ],
  },
  idiomas: {
    novo: () => ({ idioma: '', nivel: '' }),
    nome: (i) => i.idioma || 'Novo idioma',
    botao: '+ Adicionar idioma',
    campos: [
      ['idioma', 'Idioma', 'ex.: Inglês'],
      ['nivel', 'Nível', '', 'nivel'],
    ],
  },
  referencias: {
    novo: () => ({ nome: '', cargo: '', empresa: '', contacto: '' }),
    nome: (r) => r.nome || 'Nova referência',
    botao: '+ Adicionar referência',
    campos: [
      ['nome', 'Nome', 'ex.: Dr. João Machava'],
      ['cargo', 'Cargo', 'ex.: Gerente'],
      ['empresa', 'Empresa / instituição', 'ex.: Supermercado Central'],
      ['contacto', 'Contacto (telefone ou e-mail)', 'ex.: 84 123 4567'],
    ],
  },
  extras: {
    novo: () => ({ titulo: '', entidade: '', ano: '', detalhes: '' }),
    nome: (x) => x.titulo || 'Novo curso / atividade',
    botao: '+ Adicionar curso ou atividade',
    campos: [
      ['titulo', 'Curso, certificado ou atividade', 'ex.: Curso de Excel, Voluntariado'],
      ['entidade', 'Entidade', 'ex.: Centro de Formação X'],
      ['ano', 'Ano', 'ex.: 2022'],
      ['detalhes', 'Detalhes (opcional)', ''],
    ],
  },
};
const NIVEIS = ['', 'Nativo', 'Fluente', 'Avançado', 'Intermédio', 'Básico'];

function campoTexto(caminho, rotulo, valor, { tipo = 'text', ph = '', ajuda = '' } = {}) {
  return `<label class="campo">${esc(rotulo)}${ajuda ? ` <small>${esc(ajuda)}</small>` : ''}
    <input type="${tipo}" data-c="${esc(caminho)}" value="${esc(valor)}" placeholder="${esc(ph)}" maxlength="200"></label>`;
}

function campoArea(caminho, rotulo, valor, { ph = '', tipoDado = '', linhas = 5, max = 2000, avisoCurto = false } = {}) {
  // aviso suave (não bloqueia): descrição vazia ou com menos de 20 letras
  const curto = avisoCurto ? `<small class="aviso-suave" data-aviso-curto ${String(valor).trim().length >= 20 ? 'hidden' : ''}>${esc(AVISO_CURTO)}</small>` : '';
  return `<label class="campo">${esc(rotulo)}
    <textarea data-c="${esc(caminho)}" ${tipoDado ? `data-tipo="${tipoDado}"` : ''} ${avisoCurto ? 'data-com-aviso' : ''} rows="${linhas}" placeholder="${esc(ph)}" maxlength="${max}">${esc(valor)}</textarea>${curto}</label>`;
}
export const AVISO_CURTO = 'Acrescenta um pouco mais para o teu CV ficar mais forte.';
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (!t.matches?.('textarea[data-com-aviso]')) return;
  const a = t.parentElement.querySelector('[data-aviso-curto]');
  if (a) a.hidden = t.value.trim().length >= 20;
});

function htmlLista(chave) {
  const def = LISTAS[chave];
  const itens = E.cv[chave];
  return itens.map((item, i) => `
    <div class="item-lista">
      <div class="cabeca"><span>${esc(def.nome(item))}</span>
        <div>
          ${i > 0 ? `<button class="icone" title="Subir" aria-label="Subir" data-acao="subir" data-lista="${chave}" data-i="${i}">${ic('subir')}</button>` : ''}
          <button class="icone" title="Apagar" aria-label="Apagar" data-acao="apagar" data-lista="${chave}" data-i="${i}">${ic('lixo')}</button>
        </div>
      </div>
      <div class="grelha-2">
      ${def.campos.map(([k, rotulo, ph, tipo]) => {
        const caminho = `${chave}.${i}.${k}`;
        if (tipo === 'linhas') return `<div style="grid-column:1/-1">${campoArea(caminho, rotulo, (item[k] || []).join('\n'), { ph, tipoDado: 'linhas', linhas: 4, avisoCurto: k === 'tarefas' })}</div>`;
        if (tipo === 'nivel') return `<label class="campo">${esc(rotulo)}<select data-c="${caminho}">${NIVEIS.map((n) => `<option value="${esc(n)}" ${item[k] === n ? 'selected' : ''}>${n || 'Escolher…'}</option>`).join('')}</select></label>`;
        return campoTexto(caminho, rotulo, item[k], { ph });
      }).join('')}
      </div>
    </div>`).join('') + `<button class="btn btn-sec btn-bloco" style="margin-top:12px" data-acao="adicionar" data-lista="${chave}">${def.botao}</button>`;
}

function htmlPasso() {
  const cv = E.cv;
  const p = cv.pessoal;
  const id = PASSOS[E.passo].id;
  switch (id) {
    case 'pessoal':
      return `${pago() ? '' : '<p class="dica" style="margin-top:0">Preferes responder a perguntas simples? <button class="ligacao" data-acao="assistente">Voltar às perguntas</button></p>'}
        <div class="grelha-2">
          ${campoTexto('pessoal.nome', 'Nome completo', p.nome, { ph: 'ex.: Maria João Cossa' })}
          ${campoTexto('pessoal.titulo', 'Profissão / área', p.titulo, { ph: 'ex.: Técnico de Contabilidade' })}
          ${campoTexto('pessoal.telefone', 'Telemóvel', p.telefone, { tipo: 'tel', ph: 'ex.: 84 123 4567' })}
          ${campoTexto('pessoal.email', 'E-mail', p.email, { tipo: 'email', ph: 'ex.: nome@gmail.com' })}
          ${campoTexto('pessoal.localidade', 'Cidade / país', p.localidade, { ph: 'ex.: Maputo, Moçambique' })}
          ${campoTexto('pessoal.linkedin', 'LinkedIn', p.linkedin, { ph: 'opcional', ajuda: '(opcional)' })}
          ${campoTexto('pessoal.nascimento', 'Data de nascimento', p.nascimento, { ph: 'ex.: 12/03/1998', ajuda: '(opcional)' })}
          ${campoTexto('pessoal.nacionalidade', 'Nacionalidade', p.nacionalidade, { ph: 'ex.: Moçambicana', ajuda: '(opcional)' })}
          ${campoTexto('pessoal.estadoCivil', 'Estado civil', p.estadoCivil, { ph: 'ex.: Solteiro', ajuda: '(opcional)' })}
          ${campoTexto('pessoal.bi', 'Nº do BI', p.bi, { ph: 'só se a vaga pedir', ajuda: '(opcional)' })}
        </div>
        <label class="campo">Foto <small>(opcional, aparece no modelo Moderno e no Clássico)</small></label>
        <div class="foto-campo">
          ${p.foto ? `<img src="${esc(p.foto)}" alt="A tua foto">` : '<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">'}
          <label class="btn btn-sec btn-peq">${p.foto ? 'Trocar foto' : 'Escolher foto'}<input type="file" accept="image/*" id="input-foto" hidden></label>
          ${p.foto ? '<button class="btn btn-suave btn-peq" data-acao="tirar-foto">Tirar</button>' : ''}
        </div>`;
    case 'perfil':
      return campoArea('perfil', 'Fala de ti em 2 ou 3 frases', cv.perfil, { ph: 'ex.: Sou técnico de contabilidade com 3 anos de experiência em faturação e controlo de stock. Sou organizado e gosto de trabalhar em equipa.', linhas: 6, max: 1200 }) +
        (pago() || !CONFIG.ia ? '' : `<p class="dica">Não precisa de estar perfeito: depois do pagamento a IA melhora este texto (sem inventar nada).</p>`);
    case 'experiencias':
      return `<p class="dica">Começa pela mais recente. Se ainda não tens experiência, podes saltar este passo (estágios e trabalhos informais também contam).</p>` + htmlLista('experiencias');
    case 'formacao':
      return htmlLista('formacao');
    case 'competencias':
      return campoArea('competencias', 'Competências (uma por linha, ou separadas por vírgulas)', cv.competencias.join('\n'), { ph: 'ex.: Excel\nAtendimento ao cliente\nCarta de condução', tipoDado: 'lista', linhas: 7 });
    case 'idiomas':
      return htmlLista('idiomas');
    case 'extras':
      return `<p class="dica">Cursos, certificados, voluntariado, carta de condução… (opcional)</p>` + htmlLista('extras');
    case 'referencias':
      return `<p class="dica">Pessoas que podem falar bem do teu trabalho (pede-lhes autorização antes). Opcional.</p>
        <label class="marcar"><input type="checkbox" data-c="referenciasDisponiveis" ${cv.referenciasDisponiveis ? 'checked' : ''}> Escrever só “Disponíveis mediante solicitação”</label>
        ${htmlLista('referencias')}`;
    case 'final':
      return htmlFinal();
    default:
      return '';
  }
}

/** Desenha o CV do cliente em miniatura em cada modelo da galeria (só a 1.ª página). */
function desenharMiniaturas() {
  for (const alvo of $$('[data-mini]')) {
    desenharPrevia(alvo, htmlCV(E.cv, { modelo: alvo.dataset.mini, cor: E.cor }), paginasPermitidas(), { soPrimeira: true, marcaAgua: !limpo() });
  }
}

function htmlCores({ compacto = false } = {}) {
  if (E.modelo === 'classico') return '';
  return `${compacto ? '' : '<label class="campo">Cor <small>(opcional)</small></label>'}<div class="cores${compacto ? ' cores-compactas' : ''}">${CORES.map((c) => `<button class="cor ${E.cor === c ? 'ativa' : ''}" style="background:${c}" data-acao="cor" data-valor="${c}" aria-label="Cor ${c}"></button>`).join('')}</div>`;
}

function htmlEscolhaModelo() {
  return `
    <label class="campo">Modelo <small>· toca para escolher (vês o teu próprio CV)</small></label>
    <div class="galeria">
      ${MODELOS.map((m) => `
        <button class="modelo-mini ${E.modelo === m.id ? 'ativa' : ''}" data-acao="modelo" data-valor="${m.id}" aria-pressed="${E.modelo === m.id}">
          <div class="mini-papel"><div class="previa" data-mini="${m.id}"></div></div>
          <strong>${esc(m.nome)}</strong><small>${esc(m.descricao)}</small>
        </button>`).join('')}
    </div>
    ${E.modelo !== 'classico' ? `<label class="campo">Cor</label><div class="cores">${CORES.map((c) => `<button class="cor ${E.cor === c ? 'ativa' : ''}" style="background:${c}" data-acao="cor" data-valor="${c}" aria-label="Cor ${c}"></button>`).join('')}</div>` : ''}`;
}

function htmlFinal() {
  if (pago()) {
    return `${htmlEscolhaModelo()}
      <div id="aviso-tamanho"></div>
      <p class="dica">Antes de descarregar, confirma nomes, datas e contactos. A IA não inventa, mas pode ter percebido mal alguma coisa.</p>
      <div class="navegacao" style="flex-direction:column">
        <button class="btn btn-grande" data-acao="pdf">${ic('descarregar')}Descarregar PDF</button>
        ${planoInfo(E.planoPago).carta ? `<a class="btn btn-sec" href="#carta">${ic('carta')}Carta de candidatura</a>` : ''}
      </div>`;
  }
  return `${htmlEscolhaModelo()}
    <div id="aviso-tamanho"></div>
    <div class="navegacao" style="flex-direction:column">
      <a class="btn" href="#pagar">Continuar para pagamento</a>
      <a class="btn btn-whats" data-whatsapp target="_blank" rel="noopener" ${linkWhatsApp() ? `href="${esc(linkWhatsApp())}"` : 'hidden'}>${ic('conversa')}Prefiro que façam por mim</a>
    </div>
    <p class="nota">${CONFIG.ia ? 'Depois de pagares, a IA melhora os textos, tu revês e descarregas o PDF sem marca de água.' : 'Depois de pagares, revês, ajustas o que quiseres e descarregas o PDF sem marca de água.'}</p>`;
}

function htmlFaixaPago() {
  if (!pago()) return '';
  if (nomeTrocado()) return avisoNomeTrocado();
  const usos = E.usosRestantes == null || !CONFIG.ia ? '' : ` · Pedidos à IA restantes: <strong>${esc(E.usosRestantes)}</strong>`;
  return `<div class="cartao" style="border-left:4px solid var(--ok)">
      <div class="pago-linha">${ic('check')}<strong>Pagamento confirmado</strong></div><div class="nota" style="margin:2px 0 0">${esc(planoInfo(E.planoPago).nome)}${usos}</div>
      ${CONFIG.ia && !E.iaInicial ? aviso('atencao', 'A IA ainda não melhorou o teu CV. <button class="ligacao" data-acao="ia-inicial">Melhorar agora</button>') : ''}
      <div class="navegacao" style="flex-wrap:wrap">
        <button class="btn btn-peq" data-acao="pdf">${ic('descarregar')}Descarregar PDF</button>
        ${CONFIG.ia ? `<button class="btn btn-sec btn-peq" data-acao="melhorar-ia" ${E.usosRestantes === 0 ? 'disabled' : ''}>${ic('ia')}Melhorar com IA</button>` : ''}
        ${CONFIG.ia && E.cvAnterior ? `<button class="btn btn-suave btn-peq" data-acao="desfazer">${ic('desfazer')}Desfazer IA</button>` : ''}
        ${planoInfo(E.planoPago).carta ? `<a class="btn btn-sec btn-peq" href="#carta">${ic('carta')}Carta de candidatura</a>` : ''}
      </div>
    </div>`;
}

/**
 * Na pré-visualização antes de pagar, quem ainda não decidiu sobre a foto vê o lugar da foto com uma
 * marca DISCRETA: círculo branco com as iniciais (pedido do dono, dez. 2026, com imagem: a silhueta cinzenta
 * "A tua foto aqui" parecia um molde por preencher). Sem nome, fica a silhueta. Nunca vai para o PDF.
 */
const fotoIniciaisCache = {};
function fotoIniciais(nome) {
  const ini = iniciais(nome);
  if (!ini) return '';
  if (fotoIniciaisCache[ini]) return fotoIniciaisCache[ini];
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 360;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 360, 360);
    g.fillStyle = '#1f2d36';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${ini.length > 1 ? 112 : 140}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    if ('letterSpacing' in g) g.letterSpacing = '6px';
    g.fillText(ini, 183, 188);
    fotoIniciaisCache[ini] = c.toDataURL('image/png');
  } catch { return ''; }
  return fotoIniciaisCache[ini];
}
function cvComSilhueta() {
  if (pago() || E.cv.pessoal.foto || E.semFoto) return E.cv;
  return { ...E.cv, pessoal: { ...E.cv.pessoal, foto: fotoIniciais(E.cv.pessoal.nome) || '/img/silhueta-foto.png' } };
}

const modoAssistente = () => !pago() && E.origem === 'criar' && Boolean(E.assist?.ativo);

const assistente = criarAssistente({
  estado: () => E,
  guardar,
  toast,
  reduzirFoto,
  mudouCV() {
    // Durante as perguntas o CV não é mostrado nem ajustado à folha: só no fim.
    E.cv = compilarCV(E.assist.R, E.cv.pessoal.foto);
  },
  evento: registarEvento,
  /** Nota do CV com as respostas dadas até agora (mesmas regras da análise; já organizado num modelo). */
  notaAtual() {
    const R = { ...E.assist.R };
    if (R._perfilRespondido && !R.perfilImportado) R.perfilImportado = compilarCV(R).perfil;
    const a = analisar(E.texto || '', R, { depois: true });
    const escrita = a.categorias.find((c) => c.id === 'escrita');
    return { nota: a.nota, escritaPorMelhorar: CONFIG.ia && Boolean(escrita && escrita.pct < 100) };
  },
  prepararCV() {
    E.cv = compilarCV(E.assist.R, E.cv.pessoal.foto);
    if (!E.modeloEscolhido) E.modelo = modeloRecomendado(E.assist.R);
    sugerirPlano();
  },
  sugerirPlano,
  nomeModelo: () => (MODELOS.find((m) => m.id === E.modelo) || MODELOS[0]).nome,
  modeloSemFoto: () => Boolean(MODELOS.find((m) => m.id === E.modelo)?.ats),
  iaAtiva: () => CONFIG.ia,
  htmlGaleria: () => htmlEscolhaModelo(),
  htmlCores: (o) => htmlCores(o),
  mostrarPreviaEstilo(alvo, modelo) {
    return desenharPrevia(alvo, htmlCV(cvComSilhueta(), { modelo, cor: E.cor }), paginasPermitidas(), { marcaAgua: true, soPrimeira: true });
  },
  estadoFoto: () => ({ tem: Boolean(E.cv.pessoal.foto), sem: Boolean(E.semFoto) }),
  definirSemFoto(v) {
    E.semFoto = Boolean(v);
    if (v) registarEvento('sem_foto');
  },
  tirarFoto() {
    E.cv.pessoal.foto = '';
  },
  escolherModelo(id) {
    if (!MODELOS.some((m) => m.id === id)) return;
    E.modelo = id;
    E.modeloEscolhido = true;
    sugerirPlano();
    registarEvento('escolheu_modelo');
    registarEvento(`modelo_${id}`);
    guardar();
  },
  desenharMiniaturas,
  mostrarPrevia(alvo) {
    const r = desenharPrevia(alvo, htmlCV(cvComSilhueta(), { modelo: E.modelo, cor: E.cor }), paginasPermitidas(), { marcaAgua: true });
    if (r) ultimaMedicao = r;
    return r;
  },
  avisoTamanho: (r) => (r && !r.cabe ? aviso('atencao', avisoTamanho(r.paginas, paginasPermitidas())) : ''),
  terminar(acao) {
    if (acao === 'novo') return novoCV();
    // antes de pagar: a folha A4 em tamanho real (lê-se tudo; continua a ser imagem com "AMOSTRA")
    if (acao === 'ver' && !pago()) return verEmGrande(htmlCV(cvComSilhueta(), { modelo: E.modelo, cor: E.cor }), 'O teu CV', paginasPermitidas(), true);
    if (acao === 'ver') return abrirJanela('cv');
    if (acao === 'carta') {
      registarEvento('carta_inicio');
      guardar();
      location.hash = '#carta';
      return;
    }
    if (acao === 'pagar') {
      // "Desbloquear o CV" = só o CV (a carta tem o seu próprio botão, e o pagamento já não pergunta o plano)
      if (!pago()) E.plano = 'cv2';
      sugerirPlano();
      registarEvento('ir_pagamento');
      guardar();
      location.hash = '#pagar';
      return;
    }
    E.assist.ativo = false;
    E.passo = 0;
    guardar();
    desenharFormulario();
    $('#formulario').scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
});

/**
 * Plano para o CV: um só preço ("CV Profissional"), com 1 ou 2 páginas conforme o CV precisar
 * (o site decide sozinho). Não mexe num plano com carta que o cliente tenha escolhido.
 * Devolve também quantas páginas o CV ocupa de facto e o preço com carta (para a oferta da carta).
 */
function sugerirPlano() {
  const palco = document.createElement('div');
  palco.className = 'palco-pdf';
  palco.innerHTML = htmlCV(E.cv, { modelo: E.modelo, cor: E.cor });
  document.body.appendChild(palco);
  const r = paginar(palco.firstElementChild, 2);
  palco.remove();
  if (!pago() && E.plano !== 'carta') E.plano = 'cv2';
  const info = planoInfo(pago() ? E.planoPago : E.plano);
  const comCarta = CONFIG.planos.find((p) => p.carta);
  return { plano: info.id, nome: info.nome, preco: info.preco, valor: valorPreco(info.preco), moeda: moeda(), textoCarta: comCarta && !info.carta ? precoTxt(comCarta.preco) : '', paginas: Math.min(r.paginas, info.paginas), precoCarta: comCarta && !info.carta ? comCarta.preco : null };
}

/** Contador anónimo do percurso (sem dados pessoais): cada etapa conta uma vez por CV. */
function registarEvento(etapa) {
  if (E.demo) return; // a conta de amostra (apresentações do dono) não conta para o painel nem para a Meta
  E.funil = E.funil || {};
  if (E.funil[etapa]) return;
  E.funil[etapa] = 1;
  guardar();
  try {
    fetch('/api/evento', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ etapa }), keepalive: true }).catch(() => {});
  } catch { /* sem rede: não faz mal */ }
  eventoMeta(etapa);
}

/** Que botão de WhatsApp foi tocado (pela mensagem já escrita). */
function tipoWhats(href) {
  let t = '';
  try { t = new URL(href).searchParams.get('text') || ''; } catch { /* nada */ }
  if (/Prefiro que façam/i.test(t)) return 'whats_feito';
  if (/quero terminar mais tarde/i.test(t)) return 'whats_lembrete';
  if (/por e-Mola/i.test(t)) return 'whats_comprovativo';
  if (/não reconheceu/i.test(t)) return 'whats_problema_pagamento';
  if (/Fiz o meu CV no CVCerto e tenho uma dúvida/i.test(t)) return 'whats_duvida_cv';
  return 'whats_duvida';
}

/** Etapas do percurso → eventos do Pixel da Meta (só valores, nada pessoal). */
function eventoMeta(etapa) {
  if (E.demo) return;
  // conversa no WhatsApp = contacto (a Meta passa a saber que o anúncio trouxe mensagens)
  if (etapa.startsWith('whats_')) return pixel('Contact', { content_name: etapa });
  const valor = (id) => ({ value: Number(planoInfo(id).preco) || 0, currency: angola() ? 'AOA' : 'MZN' });
  if (etapa === 'analisou_cv') pixel('AnalisouCV');
  else if (etapa === 'inicio_perguntas') pixel('ComecouCV');
  else if (etapa === 'fim_perguntas') pixel('Lead');
  else if (etapa === 'ver_cv') pixel('ViewContent', { content_name: 'CV pronto' });
  else if (etapa === 'escolheu_modelo') pixel('EscolheuEstilo');
  // "Pagamento iniciado": no M-Pesa e em Angola quem o envia é a EscalePay, quando o checkout abre
  // (o dono confirmou no "Testar eventos"); se o site também o enviasse, contava a dobrar.
  // O site só o envia no e-Mola (que não passa pela EscalePay), uma vez por CV.
  else if (etapa === 'ir_pagamento') pixel('VerPagamento', valor(E.plano));
  else if (etapa === 'clicou_pagar') pixel('AbriuCheckout', valor(E.plano));
  else if (etapa === 'metodo_emola' && !E.funil?.meta_ic) {
    E.funil.meta_ic = 1;
    guardar();
    pixel('InitiateCheckout', valor(E.plano));
  }
  // a COMPRA não vai daqui: quem a envia à Meta é a EscalePay (Pixel + API de Conversões no
  // checkout, decisão do dono), senão cada venda contava a dobrar
}

function desenharFormulario() {
  const perguntas = modoAssistente();
  $('#ecra-criar .barra-baixo').hidden = perguntas;
  $('#ecra-criar').classList.toggle('modo-perguntas', perguntas);
  if (perguntas) {
    $('#faixa-pago').innerHTML = '';
    assistente.desenhar($('#formulario'));
    return;
  }
  E.passo = Math.min(Math.max(0, E.passo | 0), PASSOS.length - 1);
  const passo = PASSOS[E.passo];
  const titulo = passo.id === 'final' && pago() ? 'Rever e descarregar' : passo.titulo;
  $('#faixa-pago').innerHTML = htmlFaixaPago();
  $('#formulario').innerHTML = `
    <div class="progresso">${PASSOS.map((_, i) => `<i class="${i <= E.passo ? 'feito' : ''}"></i>`).join('')}</div>
    <div class="passo-titulo">Passo ${E.passo + 1} de ${PASSOS.length}</div>
    <h2>${esc(titulo)}</h2>
    ${htmlPasso()}
    <div class="navegacao">
      ${E.passo > 0 ? `<button class="btn btn-sec" data-acao="anterior">${ic('voltar')}Anterior</button>` : `<button class="btn btn-sec" data-acao="sair-formulario">${ic('voltar')}${!pago() && E.assist?.R?.nome ? 'Voltar ao meu CV' : 'Início'}</button>`}
      ${E.passo < PASSOS.length - 1 ? `<button class="btn" data-acao="seguinte">Seguinte${ic('seta')}</button>` : ''}
    </div>`;
  if (passo.id === 'final') requestAnimationFrame(desenharMiniaturas);
  agendarPrevia();
}

function definirCaminho(obj, caminho, valor) {
  const partes = caminho.split('.');
  let o = obj;
  for (let i = 0; i < partes.length - 1; i++) o = o[partes[i]];
  o[partes.at(-1)] = valor;
}

function aoEscrever(ev) {
  const el = ev.target.closest('[data-c]');
  if (!el) return;
  let valor = el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.tipo === 'linhas') valor = valor.split('\n').map((s) => s.trim()).filter(Boolean);
  if (el.dataset.tipo === 'lista') valor = valor.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 25);
  definirCaminho(E.cv, el.dataset.c, valor);
  guardar();
  if (el.dataset.c === 'pessoal.nome' && pago()) $('#faixa-pago').innerHTML = htmlFaixaPago();
  agendarPrevia();
}

async function aoClicarFormulario(ev) {
  const b = ev.target.closest('[data-acao]');
  if (!b) return;
  const acao = b.dataset.acao;
  const lista = b.dataset.lista;
  const i = Number(b.dataset.i);
  if (acao === 'seguinte' || acao === 'anterior') {
    E.passo += acao === 'seguinte' ? 1 : -1;
    guardar();
    desenharFormulario();
    $('#formulario').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (acao === 'adicionar') {
    E.cv[lista].push(LISTAS[lista].novo());
    guardar();
    desenharFormulario();
    const itens = $$('.item-lista');
    itens.at(-1)?.querySelector('input')?.focus();
  } else if (acao === 'apagar') {
    if (!confirm('Apagar este item?')) return;
    E.cv[lista].splice(i, 1);
    guardar();
    desenharFormulario();
  } else if (acao === 'subir') {
    const l = E.cv[lista];
    [l[i - 1], l[i]] = [l[i], l[i - 1]];
    guardar();
    desenharFormulario();
  } else if (acao === 'modelo') {
    E.modelo = MODELOS.some((m) => m.id === b.dataset.valor) ? b.dataset.valor : 'azul';
    E.modeloEscolhido = true;
    guardar();
    desenharFormulario();
  } else if (acao === 'cor') {
    E.cor = CORES.includes(b.dataset.valor) ? b.dataset.valor : CORES[0];
    guardar();
    desenharFormulario();
  } else if (acao === 'tirar-foto') {
    E.cv.pessoal.foto = '';
    guardar();
    desenharFormulario();
  } else if (acao === 'repor-nome') {
    E.cv.pessoal.nome = E.nomeFixo;
    if (E.assist?.R) E.assist.R.nome = E.nomeFixo;
    guardar();
    desenharFormulario();
  } else if (acao === 'outra-pessoa') {
    if (!confirm(`O CV de ${E.nomeFixo} já foi descarregado. Para fazer este CV para outra pessoa é preciso um novo pagamento. Continuar?`)) return;
    Object.assign(E, { token: '', planoPago: '', aguardar: null, nomeFixo: '', usosRestantes: null, sessao: novaSessao(), expirou: false, funil: {} });
      guardar();
    location.hash = '#pagar';
  } else if (acao === 'pdf') {
    await descarregarCV();
  } else if (acao === 'melhorar-ia') {
    await melhorarComIA();
  } else if (acao === 'ia-inicial') {
    await iaInicial();
  } else if (acao === 'sair-formulario') {
    // 1.º passo do formulário: volta ao CV revelado (quem veio das perguntas) ou ao início
    if (!pago() && E.assist?.R?.nome) {
      E.assist.ativo = true;
      E.assist.fase = 'revelado';
      E.assist.pos = sequencia(E.assist.R).length - 1;
      guardar();
      desenharFormulario();
      window.scrollTo(0, 0);
    } else {
      location.hash = '#inicio';
    }
  } else if (acao === 'assistente') {
    if (!confirm('Vais voltar às perguntas. O que mudaste à mão neste formulário pode ser substituído pelas respostas. Continuar?')) return;
    E.assist.ativo = true;
    E.assist.pos = 0;
    guardar();
    desenharFormulario();
  } else if (acao === 'desfazer') {
    if (!E.cvAnterior) return;
    [E.cv, E.cvAnterior] = [E.cvAnterior, E.cv];
    guardar();
    desenharFormulario();
    toast('Voltaste à versão anterior. Carrega outra vez em “Desfazer IA” para voltar à versão da IA.');
  }
}

async function aoMudarFicheiroFoto(ev) {
  if (ev.target.id !== 'input-foto') return;
  const f = ev.target.files?.[0];
  if (!f) return;
  try {
    E.cv.pessoal.foto = await reduzirFoto(f);
    guardar();
    desenharFormulario();
  } catch {
    toast('Não foi possível usar essa imagem. Experimenta outra (JPG ou PNG).', 'erro');
  }
}

/** Reduz a foto para no máximo 360 px (fica leve no telemóvel e no PDF). */
function reduzirFoto(ficheiro) {
  return new Promise((ok, falha) => {
    if (!ficheiro.type.startsWith('image/') || ficheiro.size > 15 * 1024 * 1024) return falha(new Error('imagem'));
    const url = URL.createObjectURL(ficheiro);
    const img = new Image();
    img.onload = () => {
      // Recorte automático: fotos muito altas (selfies) ficam em 4:5, guardando a parte de cima
      // (a cara); fotos muito largas ficam centradas. Assim a cara aparece bem no círculo/oval.
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (sh > sw * 1.25) { sh = Math.round(sw * 1.25); sy = Math.round((img.height - sh) * 0.15); }
      else if (sw > sh * 1.1) { sw = Math.round(sh * 1.1); sx = Math.round((img.width - sw) / 2); }
      const max = 420;
      const r = Math.min(1, max / Math.max(sw, sh));
      const c = document.createElement('canvas');
      c.width = Math.round(sw * r);
      c.height = Math.round(sh * r);
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
    img.src = url;
  });
}

// ======================================================================
// Melhorar CV antigo: ler ficheiro + diagnóstico grátis
// ======================================================================
async function lerFicheiro(f, aoPasso = () => {}) {
  if (f.size > 8 * 1024 * 1024) throw new Error('O ficheiro é demasiado grande (máximo 8 MB).');
  const nome = f.name.toLowerCase();
  if (nome.endsWith('.txt') || f.type === 'text/plain') return f.text();
  if (nome.endsWith('.pdf') || f.type === 'application/pdf') {
    const pdfjs = await import('/vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise;
    imagemOriginal = '';
    try {
      const pagina = await doc.getPage(1);
      const v = pagina.getViewport({ scale: 1 });
      const vista = pagina.getViewport({ scale: 520 / v.width });
      const tela = document.createElement('canvas');
      tela.width = Math.round(vista.width); tela.height = Math.round(vista.height);
      await pagina.render({ canvasContext: tela.getContext('2d'), viewport: vista }).promise;
      imagemOriginal = tela.toDataURL('image/jpeg', 0.8);
    } catch { imagemOriginal = ''; }
    const partes = [];
    const nPag = Math.min(doc.numPages, 8);
    for (let i = 1; i <= nPag; i++) {
      aoPasso(nPag === 1 ? 'A ler a página do teu CV…' : `A ler a página ${i} de ${nPag}…`, 20 + Math.round((i / nPag) * 50));
      const pag = await doc.getPage(i);
      const conteudo = await pag.getTextContent();
      partes.push(textoDoPdf(conteudo.items, pag.getViewport({ scale: 1 }).width));
    }
    const texto = partes.join('\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (texto.length < 50) throw new Error('Este PDF parece ser uma imagem (digitalizado) e não tem texto que se possa ler. Cola o texto à mão, ou usa “Criar do zero”.');
    return texto;
  }
  if (nome.endsWith('.docx')) {
    imagemOriginal = '';
    aoPasso('A ler o documento Word…', 45);
    await carregarScript('/vendor/mammoth.browser.min.js');
    const r = await window.mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() });
    return r.value.replace(/\n{3,}/g, '\n\n').trim();
  }
  if (nome.endsWith('.doc')) throw new Error('Ficheiros .doc antigos não são suportados. No Word, guarda como .docx ou PDF, ou cola o texto aqui.');
  throw new Error('Formato não suportado. Usa PDF, .docx ou .txt.');
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Volta a mostrar o envio do ficheiro (erro na leitura, texto curto demais…). */
function restaurarEnvio() {
  const caixa = $('#resultado-diagnostico');
  caixa.hidden = true;
  caixa.innerHTML = '';
  $('.analise-envio').hidden = false;
  $('#exemplo-relatorio').hidden = false;
}

/**
 * "A ler o teu CV": cartão com o ficheiro, os passos reais um a um e uma barra de progresso.
 * Pedido do dono: a pessoa tem de VER que está a funcionar — cada passo fica pelo menos ~0,8 s no ecrã,
 * mesmo quando a leitura é instantânea.
 */
function mostrarLeitura(nome) {
  const caixa = $('#resultado-diagnostico');
  $('.analise-envio').hidden = true;
  $('#exemplo-relatorio').hidden = true;
  caixa.hidden = false;
  caixa.innerHTML = `<div class="a-ler">
    <div class="a-ler-ficheiro"><span class="a-ler-icone">${ic('ficheiro')}<i class="a-ler-luz"></i></span>
      <div><strong>${esc(nome)}</strong><small data-ler-passo>A abrir o ficheiro…</small></div></div>
    <div class="a-ler-barra"><i></i></div>
    <p class="a-ler-pct"><span data-ler-pct>0</span>%</p>
  </div>`;
  scrollTo({ top: 0 });
  let fila = esperar(80);
  let ultimo = 0;
  const passo = (texto, pct) => {
    fila = fila.then(async () => {
      if (!caixa.querySelector('.a-ler')) return;
      $('[data-ler-passo]', caixa).textContent = texto;
      $('.a-ler-barra i', caixa).style.width = pct + '%';
      const de = ultimo; ultimo = pct;
      const t0 = performance.now();
      await new Promise((fim) => {
        const contar = (t) => {
          const k = Math.min(1, (t - t0) / 450);
          const el = caixa.querySelector('[data-ler-pct]');
          if (el) el.textContent = Math.round(de + (pct - de) * k);
          if (k < 1) requestAnimationFrame(contar); else fim();
        };
        requestAnimationFrame(contar);
      });
      await esperar(180);
    });
  };
  passo('A abrir o ficheiro…', 12);
  return {
    passo,
    async fim() {
      passo('A encontrar as secções do CV…', 80);
      passo('A organizar o que encontrámos…', 94);
      passo('Leitura concluída', 100);
      await fila;
      $('.a-ler', caixa)?.classList.add('lida');
      await esperar(450);
    },
  };
}

// O resultado só aparece depois de a pessoa enviar o CV NESTA visita ao ecrã (como na Enhancv):
// ao entrar em "Ver a nota", vê só o envio do ficheiro e um exemplo do relatório.
let analiseVisivel = false;

function desenharMelhorar() {
  const area = $('#texto-cv');
  if (document.activeElement !== area) area.value = analiseVisivel ? E.texto || '' : '';
  const estado = $('#estado-ficheiro');
  if (!analiseVisivel) {
    estado.innerHTML = E.diagnostico?.antes
      ? `<p class="ultima-analise">${ic('ficheiro')}<span>Já analisaste um CV neste telemóvel. <button class="ligacao" data-ver-ultima>Ver o último resultado</button></span></p>`
      : '';
  }
  desenharDiagnostico();
}

// Primeira página do CV original (só PDF), para o "antes": fica só em memória, nunca é guardada.
let imagemOriginal = '';

const corNota = (n) => (n >= 75 ? 'boa' : n >= 50 ? 'media' : 'fraca');

/** Mostrador semicircular com a nota (0–100). */
function htmlMostrador(nota, classe = '') {
  const comprimento = 251.3; // meia circunferência de raio 80
  return `<div class="mostrador ${classe} nota-${corNota(nota)}" data-nota="${nota}">
    <svg viewBox="0 0 200 112" aria-hidden="true"><path class="mostrador-fundo" d="M20 100a80 80 0 0 1 160 0"/><path class="mostrador-arco" d="M20 100a80 80 0 0 1 160 0" stroke-dasharray="${comprimento}" stroke-dashoffset="${comprimento * (1 - nota / 100)}"/></svg>
    <div class="mostrador-valor"><strong class="analise-nota">${nota}</strong><small>/100</small></div>
  </div>`;
}

function desenharDiagnostico(erro = '', { animar = false } = {}) {
  const caixa = $('#resultado-diagnostico');
  const d = E.diagnostico;
  $('#exemplo-relatorio').hidden = Boolean(analiseVisivel || erro);
  // com o resultado no ecrã, o envio sai: a nota fica logo no topo (sem descer para a ver)
  $('.analise-envio').hidden = Boolean(analiseVisivel && d?.antes && !erro);
  if ((!d?.antes || !analiseVisivel) && !erro) { caixa.hidden = true; caixa.innerHTML = ''; return; }
  caixa.hidden = false;
  if (erro) { caixa.innerHTML = aviso('atencao', esc(erro)); return; }
  const { antes, depois } = d;
  const cor = corNota(antes.nota);
  const veredito = { fraca: 'Precisa de atenção', media: 'Pode melhorar', boa: 'Bom CV' }[cor];
  const manchete = {
    fraca: 'O teu CV pode estar a fazer-te perder oportunidades',
    media: 'O teu CV tem uma boa base, mas ainda perde pontos importantes',
    boa: 'O teu CV está bom e pode ficar ainda melhor',
  }[cor];
  const categorias = antes.categorias.map((c, i) => {
    const falham = c.itens.filter((x) => !x.ok).length;
    return `
    <details class="cat" style="--pct:${c.pct}%;--i:${i}" ${c.pct < 100 ? 'open' : ''}>
      <summary>
        <span class="cat-icone nota-${corNota(c.pct)}">${ic(c.pct === 100 ? 'check' : 'alerta')}</span>
        <span class="cat-info"><span class="cat-nome">${esc(c.nome)}</span>
          <span class="cat-sub">${falham ? `${falham} ${falham === 1 ? 'ponto a melhorar' : 'pontos a melhorar'}` : 'Tudo certo'}</span></span>
        <span class="cat-pct nota-${corNota(c.pct)}">${c.pct}%</span>
        <span class="cat-barra nota-${corNota(c.pct)}"><i></i></span>
      </summary>
      <ul>${c.itens.map((x) => `<li class="${x.ok ? 'ok' : 'falha'}">${ic(x.ok ? 'check' : 'fechar')}<span>${esc(x.texto)}</span></li>`).join('')}</ul>
    </details>`;
  }).join('');
  const sobe = depois.nota > antes.nota;
  caixa.innerHTML = `
    <div class="analise">
      <section class="analise-topo nota-heroi heroi-${cor}">
        <div class="nota-heroi-mostrador">
          ${htmlMostrador(animar ? 0 : antes.nota, 'principal')}
          <span class="nota-veredito nota-${cor}">${veredito}</span>
        </div>
        <div class="nota-heroi-texto">
          <p class="sobretitulo">A nota do teu CV</p>
          <h2>${manchete}</h2>
          <p>${esc(antes.resumo)}</p>
          <p class="analise-conta">${ic('check')}${antes.verificacoes} verificações · <strong>${antes.problemas} ${antes.problemas === 1 ? 'ponto a melhorar' : 'pontos a melhorar'}</strong></p>
        </div>
        ${sobe ? `<div class="nota-potencial">
          <div class="pot-linha"><span>Agora</span><span class="pot-barra nota-${cor}"><i style="--v:${antes.nota}%"></i></span><b>${antes.nota}</b></div>
          <div class="pot-linha"><span>Organizado</span><span class="pot-barra nota-${corNota(depois.nota)}"><i style="--v:${depois.nota}%"></i></span><b>${depois.nota}</b></div>
          <p>E sobe ainda mais quando completares o que falta.</p>
        </div>` : ''}
        <button class="btn btn-grande btn-bloco btn-melhorar" data-organizar>${ic('ia')}Melhorar o meu CV${ic('seta')}</button>
        <p class="nota-gratis">Grátis para ver como fica · sem inventar nada</p>
      </section>
      ${htmlDores(antes)}
      <h3 class="sec-titulo">A nota por partes</h3>
      <div class="categorias">${categorias}</div>
      <h3 class="ad-titulo">Antes e depois</h3>
      <div class="ad-abas" role="tablist">
        <button class="ad-aba" role="tab" aria-selected="false" data-ad="antes"><span>Antes</span><b class="nota-${corNota(antes.nota)}">${antes.nota}/100</b></button>
        <button class="ad-aba ativa" role="tab" aria-selected="true" data-ad="depois"><span>Depois</span><b class="nota-${corNota(depois.nota)}">${depois.nota}/100</b></button>
      </div>
      <div class="ad-palco">
        <div class="folha-antes" data-painel="antes" hidden>${imagemOriginal ? `<img src="${imagemOriginal}" alt="O teu CV original">` : `<div class="texto-original">${esc((E.texto || '').slice(0, 2500))}</div>`}</div>
        <div class="folha-depois" data-painel="depois"><div class="previa" id="previa-depois"></div>
          <button class="btn btn-sec ad-ampliar" data-ampliar>${ic('olho')}Ver o CV em grande</button></div>
      </div>
      <p class="nota mesma-nota">${ic('info')}A nota é calculada por regras fixas: o mesmo CV tem sempre a mesma nota.</p>
      <p class="nota ad-nota">${sobe ? `Só por organizar o que já lá está num modelo profissional, a nota sobe de ${antes.nota} para ${depois.nota}. ` : ''}O que ainda falta completas nas perguntas${CONFIG.ia ? ', e depois do pagamento a IA melhora a escrita' : ''}.</p>
    </div>
    <p class="dica">Já organizámos o teu CV com o que lá está, sem inventar nada. Confirmas o que encontrámos e respondes só ao que falta.</p>
    <div class="barra-melhorar"><button class="btn" data-organizar>${ic('ia')}Melhorar o meu CV${ic('seta')}</button></div>
    <div class="navegacao acoes-fim" style="flex-direction:column">
      <button class="btn btn-grande" data-organizar>Melhorar o meu CV${ic('seta')}</button>
      <a class="btn btn-whats" target="_blank" rel="noopener" ${linkWhatsApp() ? `href="${esc(linkWhatsApp())}"` : 'hidden'}>${ic('conversa')}Prefiro que façam por mim</a>
      <button class="btn btn-suave" data-outro-cv>${ic('ficheiro')}Analisar outro CV</button>
    </div>`;
  // "depois": o mesmo conteúdo, já organizado no modelo recomendado (imagem com marca de água)
  const R = E.importado || lerCV(E.texto || '').R;
  const cv = compilarCV({ ...respostasNovas(), ...R });
  // o CV todo, com todas as páginas (nada cortado)
  const desenharDepois = () => desenharPrevia($('#previa-depois'), htmlCV(cv, { modelo: modeloRecomendado(R), cor: E.cor }), 2, { marcaAgua: true });
  $('.mostrador.principal', caixa).dataset.nota = String(antes.nota);
  if (!animar) { requestAnimationFrame(desenharDepois); ligarBarraMelhorar(caixa); return; }
  // Revelação (pedido do dono: "efeito uau", nunca só o ponteiro sozinho): o cartão da nota aparece
  // inteiro; a nota sobe enquanto as barras de cada parte enchem ao mesmo tempo; no fim, o veredito
  // salta, o cartão brilha e o botão chama. O CV "depois" só é desenhado no fim (pesa e travaria a animação).
  // (dez. 2026, pedido do dono: o ponteiro já subiu durante a análise, ponto a ponto; aqui não volta a contar)
  const ponteiro = $('.mostrador.principal', caixa);
  $('.analise-nota', ponteiro).textContent = antes.nota;
  $('.mostrador-arco', ponteiro).setAttribute('stroke-dashoffset', String(251.3 * (1 - antes.nota / 100)));
  ponteiro.className = ponteiro.className.replace(/nota-\w+/, `nota-${corNota(antes.nota)}`);
  ponteiro.dataset.final = '1';
  caixa.classList.add('analise-revelar');
  requestAnimationFrame(() => requestAnimationFrame(() => caixa.classList.add('a-encher')));
  setTimeout(() => {
    caixa.classList.add('revelada');
    setTimeout(() => caixa.classList.remove('analise-revelar', 'revelada', 'a-encher'), 1800);
    requestAnimationFrame(desenharDepois);
    ligarBarraMelhorar(caixa);
  }, 700);
}

/**
 * Barra fixa "Melhorar o meu CV": só aparece quando nenhum dos outros botões "Melhorar" está à vista
 * (nunca dois botões iguais no ecrã ao mesmo tempo).
 */
let observadorBarra = null;
function ligarBarraMelhorar(caixa) {
  observadorBarra?.disconnect();
  const barra = $('.barra-melhorar', caixa);
  // (nem por cima do CV: enquanto se lê o CV, o botão não tapa nada)
  const alvos = [$('.btn-melhorar', caixa), $('.ad-palco', caixa), $('.acoes-fim', caixa)].filter(Boolean);
  if (!barra || !alvos.length || !('IntersectionObserver' in window)) return;
  // decide sempre a partir das posições ATUAIS (não de avisos antigos): nunca fica presa à vista
  const atualizar = () => {
    if (!barra.isConnected) return removeEventListener('scroll', aoRolar);
    const algumVisto = alvos.some((a) => { const r = a.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; });
    barra.classList.toggle('visivel', !algumVisto);
  };
  let pedido = 0;
  const aoRolar = () => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(atualizar); };
  observadorBarra = new IntersectionObserver(atualizar);
  observadorBarra.disconnect = ((d) => () => { removeEventListener('scroll', aoRolar); d.call(observadorBarra); })(observadorBarra.disconnect);
  alvos.forEach((a) => observadorBarra.observe(a));
  addEventListener('scroll', aoRolar, { passive: true });
  atualizar();
}

/**
 * "Ver o CV em grande": a folha no tamanho real (A4), por cima de tudo; desliza-se para ler
 * (continua a ser imagem com marca de água: nada fica desbloqueado antes de pagar).
 */
function verCVEmGrande() {
  const R = E.importado || lerCV(E.texto || '').R;
  const cv = compilarCV({ ...respostasNovas(), ...R });
  verEmGrande(htmlCV(cv, { modelo: modeloRecomendado(R), cor: E.cor }), 'O teu CV, já organizado', 2, true);
}

/** A folha A4 em tamanho real, por cima de tudo (CV ou carta); o "voltar" do telemóvel fecha-a. */
function verEmGrande(html, titulo, maxPaginas, marcaAgua) {
  const camada = document.createElement('div');
  camada.className = 'ver-grande';
  camada.setAttribute('role', 'dialog');
  camada.setAttribute('aria-label', titulo);
  camada.innerHTML = `<div class="ver-grande-topo"><strong>${esc(titulo)}</strong><button class="btn btn-sec" data-fechar-grande>${ic('fechar')}Fechar</button></div>
    <div class="ver-grande-folha"><div class="previa" id="previa-grande"></div></div>`;
  document.body.appendChild(camada);
  document.body.classList.add('sem-scroll');
  const fechar = () => { camada.remove(); document.body.classList.remove('sem-scroll'); removeEventListener('popstate', fechar); };
  camada.addEventListener('click', (ev) => { if (ev.target.closest('[data-fechar-grande]')) history.back(); });
  history.pushState({ grande: true }, '');
  addEventListener('popstate', fechar);
  requestAnimationFrame(() => desenharPrevia($('#previa-grande'), html, maxPaginas, { marcaAgua, soPrimeira: maxPaginas === 1 }));
}

/** O que está a prejudicar o CV (os pontos que falham, por ordem de peso) e porque é que isso importa. */
function htmlDores(a) {
  const falhas = a.categorias.flatMap((c) => c.itens).filter((x) => !x.ok).sort((x, y) => y.peso - x.peso).slice(0, 3);
  if (!falhas.length) return `<div class="dores-cv ok"><strong>${ic('check')}O teu CV está bem organizado</strong><p>Num modelo profissional${CONFIG.ia ? ', com a escrita melhorada pela IA,' : ''} fica ainda mais forte.</p></div>`;
  return `<div class="dores-cv">
    <strong>${falhas.length === 1 ? 'O que está' : `As ${falhas.length} coisas que estão`} a prejudicar o teu CV</strong>
    <ol>${falhas.map((x, i) => `<li><b>${i + 1}</b><span>${esc(x.texto)}</span></li>`).join('')}</ol>
    <p class="dores-porque">${ic('info')}<span>Muitas empresas já usam sistemas automáticos e IA para filtrar CVs antes de uma pessoa os ler. Depois, quem recruta decide em poucos segundos. Pontos como estes podem fazer o teu CV ficar de fora sem ninguém saber o que vales.</span></p>
  </div>`;
}

/** Move o ponteiro de `de` para `para`, aos poucos (sem saltos). */
function moverMostrador(el, de, para, ms) {
  if (!el) return;
  const arco = $('.mostrador-arco', el);
  const valor = $('.analise-nota', el);
  const t0 = performance.now();
  const passo = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    const v = Math.round(de + (para - de) * (0.5 - 0.5 * Math.cos(Math.PI * k)));
    valor.textContent = v;
    arco.setAttribute('stroke-dashoffset', String(251.3 * (1 - v / 100)));
    el.className = el.className.replace(/nota-\w+/, `nota-${corNota(v)}`);
    if (k < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}


/**
 * Ecrã "A analisar…" (pedido do dono: "um por um, sem pressa"): as verificações aparecem agrupadas
 * por parte; cada uma começa a rodar e passa a ✓ ou ✗; em cima, a percentagem da análise.
 * Os mesmos tempos com "reduzir animações" (só sem movimento).
 */
function mostrarAAnalisar(categorias) {
  const caixa = $('#resultado-diagnostico');
  caixa.hidden = false;
  const total = categorias.reduce((n, c) => n + c.itens.length, 0) || 1;
  const passo = Math.max(280, Math.min(420, 6500 / total));
  // o ponteiro fica no topo e sobe a cada ✓ (cada ponto vale o seu peso: no fim dá exatamente a nota)
  const pesoTotal = categorias.reduce((n, c) => n + c.itens.reduce((m, x) => m + (x.peso || 1), 0), 0) || 1;
  caixa.innerHTML = `<div class="a-analisar"><div class="a-cabeca">
      ${htmlMostrador(0, 'ao-vivo')}
      <div class="a-cabeca-texto"><div class="a-cabeca-titulo"><div class="roda"></div><h2>A analisar o teu CV…</h2></div>
        <p class="a-conta"><span data-a-feitas>0</span> de ${total} verificações</p>
        <div class="a-progresso"><span class="a-barra"><i></i></span><b><span data-a-pct>0</span>%</b></div></div></div>
    <div class="a-grupos">${categorias.map((c) => `<section class="a-grupo"><h3>${esc(c.nome)}</h3>
      <ul>${c.itens.map((x) => `<li data-res="${x.ok ? 'ok' : 'falha'}"><span class="a-estado"><span class="mini-roda"></span>${ic('check')}${ic('fechar')}</span><span>${esc(x.texto)}</span></li>`).join('')}</ul></section>`).join('')}</div></div>`;
  scrollTo({ top: 0 });
  const lis = [...caixa.querySelectorAll('.a-analisar li')];
  const pesos = categorias.flatMap((c) => c.itens.map((x) => (x.ok ? x.peso || 1 : 0)));
  const ponteiro = $('.mostrador.ao-vivo', caixa);
  let somado = 0;
  let notaVista = 0;
  return new Promise((fimTudo) => {
    let i = 0;
    const seguinte = () => {
      if (!caixa.querySelector('.a-analisar')) return fimTudo();
      if (i >= lis.length) {
        $('.a-analisar h2', caixa).textContent = 'Análise concluída';
        $('.a-analisar', caixa).classList.add('concluida');
        if (ponteiro) ponteiro.dataset.final = '1';
        return setTimeout(fimTudo, 1300);
      }
      const li = lis[i];
      li.closest('.a-grupo').classList.add('ver');
      li.classList.add('ver');
      const r = li.getBoundingClientRect();
      if (r.bottom > innerHeight - 40) scrollBy({ top: r.bottom - innerHeight + 140, behavior: 'smooth' });
      setTimeout(() => {
        li.classList.add(li.dataset.res);
        somado += pesos[i];
        i++;
        const pct = Math.round((i / lis.length) * 100);
        $('.a-barra i', caixa).style.width = pct + '%';
        $('[data-a-pct]', caixa).textContent = pct;
        $('[data-a-feitas]', caixa).textContent = i;
        // ✓ → o ponteiro sobe aos poucos; ✗ → fica parado (a pessoa vê onde perde pontos)
        const alvo = Math.round((100 * somado) / pesoTotal);
        moverMostrador(ponteiro, notaVista, alvo, passo * 0.9);
        notaVista = alvo;
        setTimeout(seguinte, passo * 0.35);
      }, passo * 0.65);
    };
    setTimeout(seguinte, 400);
  });
}

/**
 * Análise grátis, NA HORA e SEM IA: o código lê o CV (só muda de sítio o que lá está)
 * e verifica factos. Nota de 0 a 100, por categorias, com o "depois" do mesmo conteúdo organizado.
 */
async function pedirDiagnostico() {
  const texto = (E.texto || $('#texto-cv').value || '').trim();
  E.texto = texto.slice(0, 20000);
  if (texto.length < 80) {
    guardar();
    restaurarEnvio();
    toast('Envia o teu CV em PDF ou Word, ou cola um pouco mais de texto (nome, experiência, formação…).', 'erro');
    return;
  }
  const { R } = lerCV(E.texto);
  E.importado = R;
  const antes = analisar(E.texto, R);
  const depois = analisar(E.texto, R, { depois: true });
  E.diagnostico = { antes, depois };
  registarEvento('analisou_cv');
  guardar();
  analiseVisivel = true;
  $('#exemplo-relatorio').hidden = true;
  $('.analise-envio').hidden = true;
  await mostrarAAnalisar(antes.categorias);
  // o ecrã "A analisar…" sai suavemente antes de a nota aparecer
  $('.a-analisar')?.classList.add('sair');
  await esperar(300);
  desenharDiagnostico('', { animar: true });
  scrollTo({ top: 0 });
}

/** Leva o CV lido para as perguntas, já preenchidas: a pessoa confirma ("Está certo ✓") ou corrige. */
function organizarImportado() {
  const R = { ...respostasNovas(), ...(E.importado || lerCV(E.texto || '').R) };
  // Modo "melhorar": 1) confirmar o que foi lido, 2) só as perguntas do que falta, 3) os modelos.
  E.assist = { R, pos: 0, ativo: true, fase: null, modo: 'melhorar', etapa: 'confirmar', faltam: calcularFaltam(R), notaInicial: E.diagnostico?.antes?.nota ?? analisar(E.texto || '', R).nota };
  E.cv = compilarCV(E.assist.R, E.cv.pessoal.foto);
  E.origem = 'criar';
  E.modeloEscolhido = false;
  registarEvento('importou_cv');
  guardar();
  location.hash = '#criar';
}

// ======================================================================
// Pagamento
// ======================================================================
let intervaloPagamento = null;


function desenharPagar() {
  const info = planoInfo(E.plano);
  // topo: o CV da pessoa (imagem com marca de água) e o título com o nome
  const nome = (E.cv.pessoal.nome || '').trim().split(/\s+/)[0];
  $('#pagar-titulo').textContent = nome ? `${nome}, o teu CV está pronto` : 'O teu CV está pronto';
  const mini = $('#previa-pagar');
  if (mini && cvTemConteudo() && !pago()) {
    mini.parentElement.hidden = false;
    requestAnimationFrame(() => desenharPrevia(mini, htmlCV(cvComSilhueta(), { modelo: E.modelo, cor: E.cor }), 2, { marcaAgua: true, soPrimeira: true }));
  } else if (mini) mini.parentElement.hidden = true;

  if (pago()) {
    $('#planos-escolha').innerHTML = aviso('ok', `Pagamento confirmado — ${esc(planoInfo(E.planoPago).nome)}. <a href="#criar">Ir para o meu CV</a>`);
  } else {
    // pedido do dono (dez. 2026): o plano já foi escolhido no ecrã do CV ("Desbloquear" ou "Também quero
    // a carta"); aqui não se escolhe outra vez — só o resumo do que vai levar, e logo "Como queres pagar?"
    $('#planos-escolha').innerHTML = (E.expirou ? aviso('info', esc(MSG_TERMINOU)) : '') + `
      <div class="resumo-compra">
        <div class="resumo-compra-cabeca"><strong class="plano-nome">${esc(info.nome)}</strong><span class="valor">${esc(valorPreco(info.preco))}<small> ${esc(moeda())}</small></span></div>
        <ul class="plano-lista">${vantagens(info.id).map((v) => `<li>${ic('check')}<span>${esc(v)}</span></li>`).join('')}</ul>
      </div>`;
  }
  const lembrete = $('#lembrete-whatsapp');
  const waLembrete = linkWhatsApp('Olá! Fiz o meu CV no CVCerto e quero terminar mais tarde. Podem lembrar-me?');
  lembrete.hidden = !waLembrete || pago();
  if (waLembrete) $('a', lembrete).href = waLembrete;
  // 2 avaliações reais (as mesmas da página de vendas, sem alterar nada)
  const av = $('#avaliacoes-pagar');
  if (av && !av.children.length) $$('#avaliacoes .avaliacao').slice(0, 2).forEach((f) => av.appendChild(f.cloneNode(true)));

  let avisoPag = '';
  if (E.origem === 'criar' && info.paginas === 1 && ultimaMedicao.paginas > 1) avisoPag = aviso('atencao', CONFIG.ia ? 'O teu CV ocupa mais de 1 página. Com este plano, a IA condensa o texto para caber numa página.' : 'O teu CV ocupa mais de 1 página.');
  $('#aviso-paginas').innerHTML = avisoPag;

  const tel = $('#telefone-pagamento');
  if (document.activeElement !== tel) tel.value = E.telefone || (normalizarTelefone(E.cv.pessoal.telefone) ? E.cv.pessoal.telefone : '');
  const botao = $('#btn-pagar');
  // Modo de teste (o dono a experimentar antes do lançamento): sem número, sem pagamento.
  const teste = Boolean(CONFIG.teste);
  ['#telefone-pagamento', 'label[for="telefone-pagamento"]', '#telefone-pagamento + .dica'].forEach((s) => { const el = $(s); if (el) el.hidden = teste; });
  if (teste) {
    botao.removeAttribute('href');
    botao.removeAttribute('aria-disabled');
    botao.style.pointerEvents = '';
    botao.style.opacity = '';
    botao.innerHTML = `${ic('cadeado')}Desbloquear grátis (modo de teste)`;
    if (!pago()) $('#estado-pagamento').innerHTML = aviso('info', 'Modo de teste ligado: não se cobra nada. Carrega no botão para ver o CV final e descarregar o PDF.');
  } else if (info.checkout) {
    const url = new URL(info.checkout);
    url.searchParams.set('utm_content', E.sessao);
    botao.href = url.toString();
    botao.removeAttribute('aria-disabled');
    botao.style.pointerEvents = '';
    botao.style.opacity = '';
    // pedido do dono: os botões nunca mostram o preço (o preço está só nos cartões dos planos)
    botao.innerHTML = angola() ? `${ic('cadeado')}Pagar<small class="metodos-ao">Multicaixa Express ou Referência</small>` : `${ic('cadeado')}Pagar ${CONFIG.emola ? 'por M-Pesa' : 'e desbloquear'}`;
  } else {
    botao.removeAttribute('href');
    botao.setAttribute('aria-disabled', 'true');
    botao.style.opacity = '.55';
    botao.textContent = 'Pagamentos indisponíveis de momento';
  }
  $('#cartao-pagamento').hidden = pago();
  // Pedido do dono (dez. 2026): um passo de cada vez.
  //  1) resumo + "Pagar agora" (nada mais);  2) "Como queres pagar?" (M-Pesa / e-Mola);
  //  3) só o método escolhido: M-Pesa → a página da EscalePay abre e aqui fica "Já paguei, verificar";
  //     e-Mola → número, comprovativo pelo WhatsApp e código.
  // Sem e-Mola (Angola): o "Pagar" é logo o link da EscalePay e depois aparece "Já paguei".
  const comEscolha = Boolean(CONFIG.emola) && !teste && !pago();
  const aEsperar = Boolean(E.aguardar) && Date.now() - E.aguardar.desde < 30 * 60 * 1000;
  let passo = '';
  if (pago()) passo = '';
  else if (teste) passo = 'direto';
  else if (!comEscolha) passo = aEsperar ? 'mpesa' : 'direto';
  else if (E.metodo === 'emola') passo = 'emola';
  else if (E.metodo === 'mpesa' && aEsperar) passo = 'mpesa';
  else passo = 'escolha';
  if (passo === 'escolha') E.metodo = null;
  if (passo === 'mpesa') E.metodo = 'mpesa';
  $('#cartao-pagamento').dataset.passo = passo;
  $('#escolha-metodo').hidden = passo !== 'escolha';
  $$('[data-metodo]').forEach((b) => b.setAttribute('aria-checked', 'false'));
  $('#via-mpesa').hidden = !['mpesa', 'direto'].includes(passo);
  $('#mpesa-titulo').hidden = passo !== 'mpesa';
  $('#btn-mudar-metodo').hidden = !(comEscolha && (passo === 'mpesa' || passo === 'emola'));
  // M-Pesa: tocar no símbolo abre logo a página da EscalePay
  const opMpesa = $('[data-metodo="mpesa"]');
  if (comEscolha && info.checkout) { const u = new URL(info.checkout); u.searchParams.set('utm_content', E.sessao); opMpesa.href = u.toString(); } else opMpesa.removeAttribute('href');
  $('#mpesa-info').hidden = true;
  // o pagamento reconhece-se pela sessão (e, em reserva, pelo telefone do CV): sem campo do número
  ['#telefone-pagamento', 'label[for="telefone-pagamento"]', '#telefone-pagamento + .dica'].forEach((s) => { const el = $(s); if (el) el.hidden = true; });
  const jaPaguei = $('#btn-ja-paguei');
  if (passo === 'mpesa') {
    // já foi para a página de pagamento: o principal é "Já paguei", e "Abrir outra vez" fica por baixo
    jaPaguei.hidden = false;
    jaPaguei.classList.remove('btn-sec');
    botao.hidden = !info.checkout;
    botao.classList.add('btn-sec'); botao.classList.remove('btn-pagar');
    botao.textContent = 'Abrir outra vez a página de pagamento';
  } else {
    jaPaguei.hidden = true;
    botao.hidden = passo !== 'direto';
    botao.classList.remove('btn-sec'); botao.classList.add('btn-pagar');
  }
  jaPaguei.parentElement.style.flexDirection = 'column';
  desenharEmola(info);
}

/** Resumo do CV em texto simples (para a mensagem do WhatsApp; sem foto nem BI). */
function textoResumoCV(cv) {
  const p = cv.pessoal || {};
  const linhas = [
    p.nome && `Nome: ${p.nome}`, p.titulo && `Objetivo: ${p.titulo}`, p.telefone && `Telefone: ${p.telefone}`, p.email && `E-mail: ${p.email}`,
    (cv.experiencias || []).filter((e) => e.cargo).length && 'Experiência:',
    ...(cv.experiencias || []).filter((e) => e.cargo).map((e) => `- ${e.cargo}${e.empresa ? ` — ${e.empresa}` : ''}${e.inicio ? ` (${e.inicio}–${e.fim || ''})` : ''}`),
    (cv.formacao || []).filter((f) => f.curso).length && 'Formação:',
    ...(cv.formacao || []).filter((f) => f.curso).map((f) => `- ${f.curso}${f.instituicao ? ` — ${f.instituicao}` : ''}`),
    (cv.competencias || []).length && `Competências: ${cv.competencias.join(', ')}`,
  ].filter(Boolean);
  return linhas.join('\n').slice(0, 1200);
}

/** e-Mola "manual": paga para o número do dono, manda o comprovativo e recebe um código de desbloqueio. */
function desenharEmola(info) {
  const caixa = $('#emola');
  const e = CONFIG.emola;
  caixa.hidden = !e || pago() || CONFIG.teste || E.metodo !== 'emola';
  if (!e) return;
  $('#emola-valor').textContent = precoTxt(info.preco);
  $('#emola-numero').textContent = e.numero.replace(/^(\d{2})(\d{3})(\d{4})$/, '$1 $2 $3');
  $('#emola-nome').textContent = e.nome;
  const nome = (E.cv.pessoal.nome || '').trim();
  const wa = linkWhatsApp(`Olá! Paguei ${precoTxt(info.preco)} por e-Mola no CVCerto (${info.nome}).${nome ? ` O meu nome: ${nome}.` : ''} Envio o comprovativo.`);
  $('#emola-wa').hidden = !wa;
  if (wa) $('#emola-wa').href = wa;
}

async function usarCodigo() {
  const campo = $('#codigo-desbloqueio');
  const codigo = campo.value.trim();
  if (!codigo) { toast('Escreve o código que recebeste no WhatsApp.', 'erro'); campo.focus(); return; }
  if (aVerificar || pago()) return;
  aVerificar = true;
  try {
    const r = await postar('/api/codigo', { acao: 'usar', codigo, sessao: E.sessao });
    E.token = r.token;
    E.planoPago = r.plano;
    E.plano = r.plano;
    E.aguardar = null;
    guardar();
    mostrarEstadoPagamento('');
    toast('Código aceite! O teu CV está desbloqueado.', 'ok');
    registarEvento('pagou');
    await depoisDoPagamento();
  } catch (e) {
    mostrarEstadoPagamento('erro', e.message);
  } finally {
    aVerificar = false;
  }
}

function mostrarEstadoPagamento(tipo, msg = '') {
  const c = $('#estado-pagamento');
  if (tipo === 'erro') {
    const wa = linkWhatsApp(`Olá! Paguei no CVCerto${E.telefone ? ` com o número ${E.telefone}` : ''} mas o site não reconheceu o pagamento.`);
    c.innerHTML = aviso('atencao', `${esc(msg)}${wa ? ` <a href="${esc(wa)}" target="_blank" rel="noopener">Pedir ajuda no WhatsApp</a>` : ''}`);
  } else {
    c.innerHTML = '';
  }
}

function telefoneDoFormulario() {
  const v = $('#telefone-pagamento').value;
  const n = normalizarTelefone(v);
  if (!n) {
    toast('Escreve o número de telemóvel com que vais pagar (ex.: 84 123 4567).', 'erro');
    $('#telefone-pagamento').focus();
    return '';
  }
  E.telefone = v.trim();
  return n;
}

/**
 * Vai para a página de pagamento da EscalePay NO MESMO SEPARADOR (pedido do dono, dez. 2026): o navegador
 * interno do Facebook/Instagram bloqueia ou perde os separadores novos (target="_blank"/window.open).
 * Antes de sair guarda tudo (o CV já vive no localStorage; aqui fica "à espera" e a sessão vai no link).
 * Ao voltar (botão "voltar" do telemóvel), o site abre no #pagar, no "Já paguei", e verifica sozinho.
 */
function irParaCheckout(url) {
  E.aguardar = { plano: E.plano, desde: Date.now() };
  if (!E.metodo) E.metodo = 'mpesa';
  guardar();
  registarEvento('clicou_pagar');
  if (location.hash !== '#pagar') history.replaceState(null, '', '#pagar');
  // um instante para o Pixel e o contador saírem antes de mudar de página
  setTimeout(() => { location.href = url; }, 350);
}

function aoClicarPagar(ev) {
  ev.preventDefault();
  if (CONFIG.teste) {
    registarEvento('clicou_pagar');
    desbloquearTeste();
    return;
  }
  const info = planoInfo(E.plano);
  const url = ev.currentTarget.getAttribute('href');
  if (!info.checkout || !url) return;
  irParaCheckout(url);
}

function iniciarVerificacao() {
  clearInterval(intervaloPagamento);
  intervaloPagamento = setInterval(() => {
    if (!E.aguardar || pago()) return clearInterval(intervaloPagamento);
    if (Date.now() - E.aguardar.desde > 30 * 60 * 1000) {
      clearInterval(intervaloPagamento);
      mostrarEstadoPagamento('erro', 'Ainda não recebemos a confirmação. Se já pagaste, carrega em “Já paguei, verificar”.');
      return;
    }
    if (document.visibilityState === 'visible') verificarPagamento(false);
  }, 6000);
}

let aVerificar = false;
async function verificarPagamento(manual) {
  if (aVerificar || pago()) return;
  // o número é opcional: o servidor reconhece primeiro o pagamento feito a partir deste telemóvel
  const tel = normalizarTelefone(E.telefone) || normalizarTelefone(E.cv.pessoal.telefone);
  aVerificar = true;
  try {
    const r = await postar('/api/verificar', { sessao: E.sessao, ...(tel ? { telefone: tel } : {}), plano: E.plano });
    if (r.pago) {
      E.token = r.token;
      E.planoPago = r.plano;
      E.plano = r.plano;
      E.aguardar = null;
      guardar();
      clearInterval(intervaloPagamento);
      mostrarEstadoPagamento('');
      toast('Pagamento confirmado! Obrigado.', 'ok');
      registarEvento('pagou');
      await depoisDoPagamento();
    } else if (r.motivo === 'usado' || r.motivo === 'plano_inferior' || r.motivo === 'expirado') {
      mostrarEstadoPagamento('erro', r.mensagem);
    } else if (manual) {
      mostrarEstadoPagamento('erro', 'Ainda não recebemos a confirmação. Pode demorar 1 a 2 minutos.');
    }
  } catch (e) {
    if (manual) mostrarEstadoPagamento('erro', e.message);
  } finally {
    aVerificar = false;
  }
}

/** Modo de teste: o servidor dá o acesso sem pagamento (só enquanto o modo de teste estiver ligado). */
async function desbloquearTeste() {
  if (aVerificar || pago()) return;
  aVerificar = true;
  try {
    const r = await postar('/api/verificar', { sessao: E.sessao, plano: E.plano, teste: true });
    if (!r.pago) throw new Error('Não foi possível desbloquear.');
    E.token = r.token;
    E.planoPago = r.plano;
    E.plano = r.plano;
    E.aguardar = null;
    guardar();
    mostrarEstadoPagamento('');
    toast('Desbloqueado (modo de teste, sem pagamento).', 'ok');
    await depoisDoPagamento();
  } catch (e) {
    mostrarEstadoPagamento('erro', e.message);
  } finally {
    aVerificar = false;
  }
}

async function depoisDoPagamento() {
  E.passo = 0;
  E.expirou = false;
  E.nomeFixo = '';
  guardar();
  location.hash = '#criar';
  await iaInicial();
}

// ======================================================================
// IA (só com pagamento)
// ======================================================================
async function chamarIA(acao, dados = {}) {
  const r = await postar('/api/ia', { token: E.token, acao, ...dados });
  if (typeof r.usosRestantes === 'number') E.usosRestantes = r.usosRestantes;
  return r;
}

function erroIA(e) {
  if (e.codigo === 'token') return 'O teu acesso pago terminou (dura 7 dias). Desbloqueia o CV de novo para continuar.';
  return e.message;
}

const ESPERA_IA = 'Pode levar até 40 segundos. Não feches esta página.';

async function iaInicial() {
  if (!CONFIG.ia || !pago() || E.iaInicial) return; // IA escondida: o CV fica como a pessoa o fez (sem erros nem avisos)
  const temTexto = (E.texto || '').trim().length >= 50;
  const importado = temTexto && (E.origem === 'melhorar' || !cvTemConteudo());
  if (!importado && !cvTemConteudo()) {
    toast('Preenche o teu CV e depois carrega em “Melhorar com IA”.');
    return;
  }
  carregando(importado ? 'A IA está a organizar o teu CV…' : 'A IA está a melhorar o teu CV…', ESPERA_IA);
  try {
    const r = importado ? await chamarIA('organizar', { texto: E.texto }) : await chamarIA('melhorar', { cv: cvSemFoto() });
    aplicarCV(r.cv);
    E.iaInicial = true;
    guardar();
    toast('Pronto! Revê o teu CV passo a passo e corrige o que for preciso.', 'ok');
  } catch (e) {
    toast(erroIA(e), 'erro');
  } finally {
    carregando(false);
    desenharFormulario();
  }
}

function aplicarCV(novo) {
  E.cvAnterior = JSON.parse(JSON.stringify(E.cv));
  const foto = E.cv.pessoal.foto;
  const base = cvVazio();
  E.cv = { ...base, ...novo, pessoal: { ...base.pessoal, ...(novo.pessoal || {}), foto } };
}

async function melhorarComIA() {
  if (!cvTemConteudo()) return toast('Preenche primeiro o teu CV.', 'erro');
  if (E.usosRestantes === 0) return toast('Já usaste todos os pedidos à IA deste CV.', 'erro');
  carregando('A IA está a melhorar o teu CV…', ESPERA_IA);
  try {
    const r = await chamarIA('melhorar', { cv: cvSemFoto() });
    aplicarCV(r.cv);
    E.iaInicial = true;
    guardar();
    toast('CV melhorado. Se preferires a versão anterior, carrega em “Desfazer IA”.', 'ok');
  } catch (e) {
    toast(erroIA(e), 'erro');
  } finally {
    carregando(false);
    desenharFormulario();
  }
}

async function atualizarUsos() {
  if (!pago()) return;
  try {
    const r = await chamarIA('estado');
    guardar();
    if (location.hash === '#criar') $('#faixa-pago').innerHTML = htmlFaixaPago();
    return r;
  } catch { /* sem rede: não faz mal */ }
}

// ======================================================================
// PDF
// ======================================================================
const nomeFicheiro = (prefixo) => `${prefixo}-${(E.cv.pessoal.nome || 'CVCerto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'CVCerto'}.pdf`;

const MSG_TERMINOU = `Os teus ${DIAS_ACESSO} dias para descarregar terminaram. O teu CV continua guardado: desbloqueia-o de novo para voltar a descarregar.`;

/** Pergunta ao servidor se o pagamento é verdadeiro (o telemóvel sozinho não chega). */
async function confirmarPagamentoNoServidor() {
  try {
    return await postar('/api/validar', { token: E.token });
  } catch (e) {
    if (e.codigo === 'token') {
      if (tokenExpirado()) { acessoTerminou(); setTimeout(() => { location.hash = '#pagar'; }, 0); throw new Error(MSG_TERMINOU); }
      // token que o servidor não aceita (ex.: desbloqueio antigo do modo de teste) → volta a marca de água
      acessoTerminou(); E.expirou = false; guardar(); setTimeout(() => { location.hash = '#pagar'; }, 0);
      throw new Error('Não conseguimos confirmar o teu pagamento. Se já pagaste, fala connosco pelo WhatsApp.');
    }
    throw e;
  }
}

async function descarregarCV() {
  if (pago() && tokenExpirado()) { acessoTerminou(); toast(MSG_TERMINOU, 'erro'); return (location.hash = '#pagar'); }
  if (!pago()) return (location.hash = '#pagar');
  if (nomeTrocado()) { toast(`Este CV foi desbloqueado para ${E.nomeFixo}. Repõe o nome ou faz um novo pagamento para outra pessoa.`, 'erro'); location.hash = '#criar'; return desenharFormulario(); }
  carregando('A preparar o PDF…', 'Só um momento.');
  try {
    const v = await confirmarPagamentoNoServidor();
    const n = await descarregarPDF(htmlCV(E.cv, { modelo: E.modelo, cor: E.cor }), { maxPaginas: v.paginas, nomeFicheiro: nomeFicheiro('CV') });
    fixarNome();
    toast(`PDF descarregado (${n} ${n === 1 ? 'página' : 'páginas'}). Procura-o na pasta “Transferências”.`, 'ok');
  } catch (e) {
    toast(e.message || 'Não foi possível criar o PDF.', 'erro');
  } finally {
    carregando(false);
  }
}

// ======================================================================
// Carta de candidatura
// ======================================================================
function dataHoje() {
  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const d = new Date();
  // só a cidade ("Maputo, 3 de dezembro de 2026"), nunca a morada completa
  const loc = E.cv.pessoal.localidade || '';
  const semAc = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const conhecida = [...CIDADES_MZ, ...CIDADES_AO].find((c) => new RegExp(`\\b${semAc(c)}\\b`).test(semAc(loc)));
  const primeira = loc.split(',')[0].trim();
  const cidade = conhecida || (primeira.split(/\s+/).length <= 3 && !/\d/.test(primeira) ? primeira : '');
  return `${cidade ? cidade + ', ' : ''}${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
}

function cartaParaHTML() {
  const t = E.carta.texto || {};
  // Estilo da carta (escolha do cliente): igual ao modelo do CV (por defeito) ou tradicional.
  const igual = E.carta.estilo !== 'tradicional';
  return htmlCarta(E.cv, { ...t, empresa: t.empresa || E.carta.empresa }, { data: dataHoje(), aCombinar: igual, modelo: E.modelo, cor: E.cor });
}

const cartaPaga = () => pago() && planoInfo(E.planoPago).carta;
const generoDoCV = () => E.assist?.R?.genero || '';
const listaCarta = () => sequenciaCarta(E.carta.r, { generoConhecido: Boolean(generoDoCV()) });

function desenharCarta() {
  const c = E.carta;
  c.r = c.r || {};
  const caixa = $('#formulario-carta');
  if (!cvTemConteudo()) {
    caixa.innerHTML = `<h2>Carta de candidatura</h2><p>Primeiro cria o teu CV: a carta usa o que está nele.</p><div class="navegacao"><a class="btn" href="#criar">Criar o meu CV${ic('seta')}</a></div>`;
    return;
  }
  if (!c.texto || c.etapa === 'perguntas') return desenharPerguntaCarta(caixa);
  desenharCartaPronta(caixa);
}

/** Uma pergunta por ecrã (o mesmo aspeto das perguntas do CV). */
function desenharPerguntaCarta(caixa) {
  const c = E.carta;
  const lista = listaCarta();
  c.pos = Math.min(Math.max(0, c.pos | 0), lista.length - 1);
  const id = lista[c.pos];
  const def = PERGUNTAS_CARTA[id];
  const r = c.r;
  // a vaga do anúncio costuma ser o cargo do CV; para estágio ou candidatura espontânea pergunta-se a área
  if (id === 'vaga' && !r.vaga && E.cv.pessoal.titulo && r.tipo === TIPOS.anuncio) r.vaga = E.cv.pessoal.titulo.replace(/[.;:,]+$/, '');
  const valor = (x) => (typeof x === 'function' ? x(r) : x);
  const pergunta = valor(def.pergunta);
  const ajuda = valor(def.ajuda);
  const v = r[id];
  let corpo = '';
  if (def.tipo === 'opcoes') {
    const ops = def.opcoes(r, E.cv);
    const ehOutro = def.outro && v && !ops.includes(v);
    corpo = `<div class="op-grelha">${ops.map((o) => `<button class="op ${o === v ? 'ativa' : ''}" data-c-escolha="${esc(o)}"><span>${esc(o)}</span><i class="op-marca"></i></button>`).join('')}
      ${def.outro ? `<button class="op op-outro ${ehOutro ? 'ativa' : ''}" data-c-outro><span>Outra resposta</span>${ic('lapis')}</button>` : ''}</div>
      ${ehOutro || c.outro ? `<div class="op-texto"><input type="text" id="carta-texto" maxlength="120" value="${esc(ehOutro ? v : '')}" placeholder="Escreve a tua resposta"><button class="btn" data-c-continuar aria-label="Continuar">${ic('seta')}</button></div>` : ''}`;
  } else if (def.tipo === 'multi') {
    const sel = Array.isArray(v) ? v : [];
    corpo = `<div class="op-grelha op-multi">${def.opcoes(r, E.cv).map((o) => `<button class="op ${sel.includes(o) ? 'ativa' : ''}" data-c-alternar="${esc(o)}"><span>${esc(o)}</span><i class="op-marca"></i></button>`).join('')}</div>
      <p class="contagem">${sel.length ? `${sel.length} selecionado${sel.length === 1 ? '' : 's'}` : 'Nenhum selecionado'} · máximo ${def.max}</p>
      <button class="btn btn-bloco btn-grande" data-c-continuar ${sel.length ? '' : 'disabled'}>Continuar${ic('seta')}</button>`;
  } else {
    corpo = `<div class="op-texto"><input type="text" id="carta-texto" maxlength="160" value="${esc(v || '')}" placeholder="${esc(valor(def.ph) || '')}"><button class="btn" data-c-continuar aria-label="Continuar">${ic('seta')}</button></div>`;
  }
  const pct = Math.round(((c.pos + 1) / lista.length) * 100);
  caixa.innerHTML = `
    <div class="assist-topo"><span class="seccao-nome">Carta de candidatura</span><span>Pergunta ${c.pos + 1} de ${lista.length}</span></div>
    <div class="assist-barra"><i style="width:${pct}%"></i></div>
    ${c.pos === 0 ? `<p class="incentivo">${ic('check')}<span>Já usamos o que está no teu CV. Faltam só algumas perguntas sobre a vaga.</span></p>` : ''}
    <h2 class="assist-pergunta">${esc(pergunta)}</h2>
    ${ajuda ? `<p class="assist-ajuda">${esc(ajuda)}</p>` : ''}
    ${corpo}
    <div class="assist-nav">
      <button class="btn btn-suave btn-peq" data-c-voltar>${ic('voltar')}${c.pos ? 'Voltar' : 'Voltar ao CV'}</button>
      ${def.saltar ? `<button class="btn btn-suave btn-peq" data-c-saltar>${esc(def.saltar)}${ic('seta')}</button>` : ''}
    </div>`;
  const inp = caixa.querySelector('#carta-texto');
  if (inp && def.tipo === 'texto') inp.focus({ preventScroll: true });
  atualizarPreviaCarta();
}

function avancarCarta() {
  const c = E.carta;
  const lista = listaCarta();
  c.outro = false;
  if (c.pos + 1 >= lista.length) {
    c.texto = montarCarta(E.cv, c.r, { genero: generoDoCV() });
    c.empresa = c.texto.empresa;
    c.vaga = c.r.vaga || '';
    c.etapa = 'pronta';
    registarEvento('carta_pronta');
  } else c.pos += 1;
  guardar();
  desenharCarta();
  $('#formulario-carta').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function desenharCartaPronta(caixa) {
  const t = E.carta.texto;
  const paga = cartaPaga();
  caixa.innerHTML = `
    <p class="sobretitulo">Carta de candidatura</p>
    <h2>A tua carta para ${esc(t.empresa || 'a empresa')} está pronta</h2>
    <p class="escolha-titulo">Escolhe o estilo da carta</p>
    <div class="estilo-carta" role="radiogroup" aria-label="Estilo da carta">
      ${[['cv', 'Igual ao meu CV', 'Mesmas cores e cabeçalho'], ['tradicional', 'Tradicional', 'Preto e branco, formal']].map(([id, nome, sub]) => `<button type="button" class="estilo-op" role="radio" data-estilo-carta="${id}" aria-checked="${(E.carta.estilo === 'tradicional' ? 'tradicional' : 'cv') === id}"><strong>${nome}</strong><small>${sub}</small></button>`).join('')}
    </div>
    <div class="previa-caixa ct-previa"><div class="previa" id="previa-carta-dentro"></div></div>
    <button class="btn btn-sec ad-ampliar" data-acao-carta="grande">${ic('olho')}Ver a carta em grande</button>
    ${paga ? `
      <h3 style="margin:18px 0 0">Rever e ajustar</h3>
      <label class="campo">Assunto<input type="text" data-texto="assunto" value="${esc(t.assunto)}" maxlength="150"></label>
      <label class="campo">Texto <small>(deixa uma linha em branco entre parágrafos)</small><textarea data-texto="paragrafos" rows="14" maxlength="6000">${esc((t.paragrafos || []).join('\n\n'))}</textarea></label>
      <div class="navegacao" style="flex-direction:column">
        <button class="btn btn-grande" data-acao-carta="pdf">${ic('descarregar')}Descarregar carta (PDF)</button>
        ${CONFIG.ia ? `<button class="btn btn-sec" data-acao-carta="gerar" ${E.usosRestantes === 0 ? 'disabled' : ''}>${ic('ia')}Reescrever com IA</button>` : ''}
      </div>` : pago() ? `
      <p class="nota">A carta está incluída no plano CV + Carta. Para a desbloquear, fala connosco no WhatsApp.</p>` : `
      <div class="desbloquear desbloquear-simples">
        <button class="btn btn-grande btn-bloco" data-acao-carta="desbloquear">${ic('cadeado')}Desbloquear CV + Carta</button>
      </div>`}
    <div class="navegacao" style="flex-wrap:wrap">
      <button class="btn btn-suave btn-peq" data-acao-carta="refazer">${ic('desfazer')}Mudar as respostas</button>
      <a class="btn btn-suave btn-peq" href="#criar">${ic('voltar')}Voltar ao CV</a>
    </div>`;
  requestAnimationFrame(() => atualizarPreviaCarta());
}

function atualizarPreviaCarta() {
  const html = cartaParaHTML();
  const marca = !cartaPaga() || nomeTrocado();
  const dentro = $('#previa-carta-dentro');
  if (dentro && E.carta.texto) desenharPrevia(dentro, html, 1, { marcaAgua: marca, soPrimeira: true });
  const lateral = $('#previa-carta');
  if (lateral?.offsetParent && E.carta.texto) desenharPrevia(lateral, html, 1, { marcaAgua: marca, soPrimeira: true });
  const janela = $('#janela-previa');
  if (!janela.hidden && janela.dataset.modo === 'carta') desenharPrevia($('#previa-janela'), html, 1, { marcaAgua: marca, soPrimeira: true });
}

function aoEscreverCarta(ev) {
  const el = ev.target;
  if (el.dataset.texto && E.carta.texto) {
    E.carta.texto[el.dataset.texto] = el.dataset.texto === 'paragrafos' ? el.value.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean) : el.value;
    guardar();
    clearTimeout(aoEscreverCarta.t);
    aoEscreverCarta.t = setTimeout(atualizarPreviaCarta, 300);
  }
}

function aoClicarPerguntaCarta(b) {
  const c = E.carta;
  const id = listaCarta()[c.pos];
  const def = PERGUNTAS_CARTA[id];
  if (b.hasAttribute('data-c-voltar')) {
    if (c.pos === 0) { location.hash = '#criar'; return true; }
    c.pos -= 1; c.outro = false; guardar(); desenharCarta(); return true;
  }
  if (b.dataset.cEscolha !== undefined) { c.r[id] = b.dataset.cEscolha; avancarCarta(); return true; }
  if (b.hasAttribute('data-c-outro')) { c.outro = true; desenharCarta(); return true; }
  if (b.dataset.cAlternar !== undefined) {
    const sel = Array.isArray(c.r[id]) ? [...c.r[id]] : [];
    const k = sel.indexOf(b.dataset.cAlternar);
    if (k >= 0) sel.splice(k, 1);
    else if (sel.length >= def.max) { toast(`Podes escolher no máximo ${def.max}.`, 'erro'); return true; }
    else sel.push(b.dataset.cAlternar);
    c.r[id] = sel; guardar(); desenharCarta(); return true;
  }
  if (b.hasAttribute('data-c-saltar')) { c.r[id] = def.tipo === 'multi' ? [] : ''; avancarCarta(); return true; }
  if (b.hasAttribute('data-c-continuar')) {
    if (def.tipo !== 'multi') {
      const txt = ($('#carta-texto')?.value || '').trim();
      if (!txt && (def.obrigatorio || def.tipo === 'opcoes')) { toast('Escreve a tua resposta para continuar.', 'erro'); return true; }
      if (txt) c.r[id] = txt.slice(0, 160);
    }
    avancarCarta(); return true;
  }
  return false;
}

async function aoClicarCarta(ev) {
  const bp = ev.target.closest('button');
  if (bp && aoClicarPerguntaCarta(bp)) return;
  const est = ev.target.closest('[data-estilo-carta]');
  if (est) {
    E.carta.estilo = est.dataset.estiloCarta;
    guardar();
    $$('[data-estilo-carta]').forEach((x) => x.setAttribute('aria-checked', String(x === est)));
    registarEvento('carta_estilo_' + E.carta.estilo);
    return atualizarPreviaCarta();
  }
  const b = ev.target.closest('[data-acao-carta]');
  if (!b) return;
  if (b.dataset.acaoCarta === 'desbloquear') {
    E.plano = 'carta';
    registarEvento('ir_pagamento');
    guardar();
    location.hash = '#pagar';
    return;
  }
  if (b.dataset.acaoCarta === 'grande') return verEmGrande(cartaParaHTML(), 'A tua carta de candidatura', 1, !cartaPaga() || nomeTrocado());
  if (b.dataset.acaoCarta === 'refazer') {
    E.carta.etapa = 'perguntas';
    E.carta.pos = 0;
    guardar();
    desenharCarta();
    return;
  }
  if (b.dataset.acaoCarta === 'gerar') {
    if (!E.carta.vaga.trim() || !E.carta.empresa.trim()) return toast('Indica a vaga e a empresa.', 'erro');
    carregando('A IA está a escrever a tua carta…', ESPERA_IA);
    try {
      const r = await chamarIA('carta', { cv: cvSemFoto(), vaga: E.carta.vaga, empresa: E.carta.empresa, notas: E.carta.notas });
      E.carta.texto = { ...E.carta.texto, ...r.carta, empresa: E.carta.empresa };
      guardar();
      toast('Carta pronta. Revê o texto antes de descarregar.', 'ok');
    } catch (e) {
      toast(erroIA(e), 'erro');
    } finally {
      carregando(false);
      desenharCarta();
    }
  } else if (b.dataset.acaoCarta === 'pdf') {
    carregando('A preparar o PDF…');
    try {
      if (nomeTrocado()) throw new Error(`Este CV foi desbloqueado para ${E.nomeFixo}. Repõe o nome no CV para descarregar a carta.`);
      const v = await confirmarPagamentoNoServidor();
      if (!v.carta) throw new Error('A carta de candidatura só está incluída no plano CV + Carta.');
      await descarregarPDF(cartaParaHTML(), { maxPaginas: 1, nomeFicheiro: nomeFicheiro('Carta') });
      fixarNome();
      toast('Carta descarregada. Procura-a na pasta “Transferências”.', 'ok');
    } catch (e) {
      toast(e.message || 'Não foi possível criar o PDF.', 'erro');
    } finally {
      carregando(false);
    }
  }
}

// ======================================================================
// Navegação entre ecrãs (#inicio, #criar, #melhorar, #pagar, #carta)
// ======================================================================
const ECRAS = ['inicio', 'criar', 'melhorar', 'pagar', 'carta'];

let rotaAtual = '';
function mostrarEcra() {
  // cvcerto.site/nota (anúncio da nota grátis) abre logo no ecrã da nota, sem #melhorar no endereço
  let rota = location.hash.slice(1) || (/^\/nota\/?$/.test(location.pathname) ? 'melhorar' : 'inicio');
  // a nota está escondida até haver IA: #melhorar e /nota levam a criar o CV
  if (rota === 'melhorar' && !notaAtiva()) { rota = 'criar'; history.replaceState(null, '', '/#criar'); }
  let ancora = null;
  if (!ECRAS.includes(rota)) { ancora = rota; rota = 'inicio'; }
  if (rota === 'carta' && !cvTemConteudo()) rota = 'criar';
  // Conta de amostra: sair do CV do Pedro para mostrar o percurso de um cliente novo
  if (E.demo && E.demoPedro && (rota === 'melhorar' || (rota === 'criar' && rotaAtual === 'inicio'))) E = demoFresco();
  if (rota === 'melhorar' && rotaAtual !== 'melhorar') analiseVisivel = false; // entrar de novo: começa limpo
  if (rota === 'melhorar' && pago()) { toast('Este CV já está pago: continua a editá-lo aqui.'); rota = 'criar'; }
  if (!pago() && (rota === 'criar' || rota === 'melhorar')) E.origem = rota;
  guardar();

  for (const id of ECRAS) $('#ecra-' + id).hidden = id !== rota;
  fecharJanela();
  posicionarWhats();
  if (rota === 'inicio') {
    desenharExemplo();
    if (ancora) document.getElementById(ancora)?.scrollIntoView();
    else window.scrollTo(0, 0);
  } else {
    window.scrollTo(0, 0);
  }
  rotaAtual = rota;
  if (rota === 'criar') desenharFormulario();
  if (rota === 'melhorar') desenharMelhorar();
  if (rota === 'pagar') desenharPagar();
  if (rota === 'carta') desenharCarta();
}

function novoCV() {
  if (E.demo) return sairDemo(); // na conta de amostra, "começar de novo" = sair da demonstração
  const msg = pago()
    ? 'Este CV já está pago. Se começares um novo, perdes o acesso a este (cada pagamento serve para um CV). Descarrega o PDF antes. Continuar?'
    : 'Apagar o CV deste telemóvel e começar de novo?';
  if (!confirm(msg)) return;
  E = estadoNovo();
  guardar();
  location.hash = '#inicio';
  mostrarEcra();
}

// ======================================================================
// Arranque
// ======================================================================
async function carregarConfig() {
  try {
    const r = await fetch('/api/config');
    if (r.ok) {
      const c = await r.json();
      if (Array.isArray(c.planos) && c.planos.length) CONFIG = { planos: c.planos, whatsapp: c.whatsapp || '', pais: c.pais || '', ia: c.ia === true, teste: c.teste === true, emola: c.emola?.numero ? c.emola : null, moeda: c.moeda === 'Kz' ? 'Kz' : 'MT' };
      aplicarModoIA();
      // Cidades, línguas e exemplos de telefone do país do cliente (pelo IP)
      definirPais(c.pais);
      $('#telefone-pagamento').placeholder = c.pais === 'AO' ? '923 456 789' : '84 123 4567';
    }
  } catch { /* fica com os preços de base */ }
  desenharPrecos();
  atualizarWhatsApp();
  if (location.hash === '#pagar') desenharPagar();
}

function ligarEventos() {
  window.addEventListener('hashchange', mostrarEcra);
  // Botão "voltar" do telemóvel durante as perguntas: volta à pergunta anterior em vez de sair
  window.addEventListener('popstate', () => {
    // com o CV aberto em grande, o "voltar" só fecha a folha (não volta à pergunta anterior)
    if (document.querySelector('.ver-grande')) return;
    if (rotaAtual === 'criar' && location.hash === '#criar') assistente.aoVoltarNoTelemovel();
  });
  // Botões "voltar" no topo dos ecrãs
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ir]');
    if (!b) return;
    if (b.dataset.ir === 'inicio') location.hash = '#inicio';
    if (b.dataset.ir === 'voltar-pagar') location.hash = !pago() && E.origem === 'melhorar' && !cvTemConteudo() ? '#melhorar' : '#criar';
  });
  document.addEventListener('contextmenu', (ev) => { if (ev.target.closest?.('.previa-protegida')) ev.preventDefault(); });
  document.addEventListener('dragstart', (ev) => { if (ev.target.closest?.('.previa-protegida')) ev.preventDefault(); });
  const f = $('#formulario');
  assistente.ligar(f);
  f.addEventListener('input', aoEscrever);
  f.addEventListener('change', (ev) => { aoMudarFicheiroFoto(ev); if (ev.target.tagName === 'SELECT') aoEscrever(ev); });
  f.addEventListener('click', aoClicarFormulario);
  $('#faixa-pago').addEventListener('click', aoClicarFormulario);
  $('#btn-ver-previa').addEventListener('click', () => abrirJanela('cv'));
  $('#btn-fechar-previa').addEventListener('click', fecharJanela);
  $('#btn-janela-continuar').addEventListener('click', () => {
    fecharJanela();
    if (modoAssistente()) E.assist.ativo = false;
    location.hash = '#pagar';
  });
  $('#btn-meu-cv').addEventListener('click', () => { location.hash = '#criar'; });
  $('#btn-novo-cv').addEventListener('click', novoCV);
  $('#lista-precos')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-escolher-plano]');
    if (!b) return;
    if (!pago()) E.plano = b.dataset.escolherPlano;
    guardar();
    location.hash = cvTemConteudo() || E.texto ? '#pagar' : '#criar';
  });

  // melhorar
  $('#texto-cv').addEventListener('input', (ev) => { E.texto = ev.target.value.slice(0, 20000); E.diagnostico = null; imagemOriginal = ''; guardar(); });
  $('#ficheiro-cv').addEventListener('change', async (ev) => {
    const ficheiro = ev.target.files?.[0];
    ev.target.value = '';
    if (!ficheiro) return;
    const estado = $('#estado-ficheiro');
    estado.innerHTML = '';
    const leitura = mostrarLeitura(ficheiro.name);
    try {
      const texto = await lerFicheiro(ficheiro, leitura.passo);
      await leitura.fim();
      E.texto = texto.slice(0, 20000);
      E.diagnostico = null;
      guardar();
      $('#texto-cv').value = E.texto;
      estado.innerHTML = aviso('ok', `Ficheiro lido: ${esc(ficheiro.name)}`);
      await pedirDiagnostico();
    } catch (e) {
      restaurarEnvio();
      estado.innerHTML = aviso('erro', esc(e.message || 'Não foi possível ler o ficheiro.'));
    }
  });
  $('#btn-diagnostico').addEventListener('click', pedirDiagnostico);
  $('#estado-ficheiro').addEventListener('click', (ev) => {
    if (!ev.target.closest('[data-ver-ultima]')) return;
    analiseVisivel = true;
    $('#estado-ficheiro').innerHTML = '';
    desenharMelhorar();
    $('#resultado-diagnostico').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#resultado-diagnostico').addEventListener('click', (ev) => {
    if (ev.target.closest('[data-organizar]')) return organizarImportado();
    if (ev.target.closest('[data-ampliar]')) return verCVEmGrande();
    if (ev.target.closest('[data-outro-cv]')) {
      analiseVisivel = false;
      desenharMelhorar();
      return scrollTo({ top: 0, behavior: 'smooth' });
    }
    const aba = ev.target.closest('[data-ad]');
    if (!aba) return;
    // "Antes" / "Depois": a mesma folha grande, troca o que se vê
    $$('#resultado-diagnostico .ad-aba').forEach((b) => { const sim = b === aba; b.classList.toggle('ativa', sim); b.setAttribute('aria-selected', String(sim)); });
    $$('#resultado-diagnostico [data-painel]').forEach((p) => { p.hidden = p.dataset.painel !== aba.dataset.ad; });
  });

  // pagar
  $('#telefone-pagamento').addEventListener('input', (ev) => { E.telefone = ev.target.value.trim(); guardar(); });
  $('#btn-pagar').addEventListener('click', aoClicarPagar);
  $('#btn-ja-paguei').addEventListener('click', () => verificarPagamento(true));
  $('#btn-codigo').addEventListener('click', usarCodigo);
  $('#emola-copiar').addEventListener('click', async () => {
    const n = String(CONFIG.emola?.numero || '');
    try { await navigator.clipboard.writeText(n); toast('Número copiado: ' + $('#emola-numero').textContent, 'ok'); } catch { toast('Número: ' + $('#emola-numero').textContent); }
    registarEvento('emola_copiou');
  });
  $('#btn-mudar-metodo').addEventListener('click', () => {
    E.metodo = null;
    mostrarEstadoPagamento('');
    guardar();
    desenharPagar();
  });
  $$('[data-metodo]').forEach((b) => b.addEventListener('click', (ev) => {
    E.metodo = b.dataset.metodo;
    if (E.metodo === 'mpesa') {
      // a página da EscalePay abre no MESMO separador (funciona no navegador do Facebook/Instagram)
      ev.preventDefault();
      const url = b.getAttribute('href');
      if (!url) return;
      registarEvento('metodo_mpesa');
      irParaCheckout(url);
      return;
    }
    guardar();
    desenharPagar();
    registarEvento('metodo_' + E.metodo);
  }));
  $('#codigo-desbloqueio').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') usarCodigo(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && E.aguardar && !pago()) verificarPagamento(false);
  });
  // de volta da EscalePay pelo botão "voltar": a página pode vir da memória do navegador (sem recarregar)
  addEventListener('pageshow', (ev) => {
    if (!ev.persisted) return;
    E = carregarEstado();
    if (E.aguardar && !pago()) { if (rotaAtual === 'pagar') desenharPagar(); iniciarVerificacao(); verificarPagamento(false); }
  });

  // carta
  const fc = $('#formulario-carta');
  fc.addEventListener('input', aoEscreverCarta);
  fc.addEventListener('click', aoClicarCarta);

  let larguraAntes = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === larguraAntes) return; // ignora o teclado a abrir/fechar
    larguraAntes = window.innerWidth;
    const rota = location.hash.slice(1);
    if (rota === 'criar') agendarPrevia();
    else if (rota === 'carta') atualizarPreviaCarta();
    else desenharExemplo();
  });
}

// ======================================================================
// Conta de amostra (pedido do dono, para apresentações): o admin.html pede ao servidor um token
// (só com a senha ADMIN_SENHA) e deixa-o em localStorage['cvcerto-demo']. Aqui abre-se o CV de exemplo
// já desbloqueado. O que estava antes neste aparelho fica guardado e volta ao carregar em "Sair".
const CHAVE_DEMO = 'cvcerto-demo';
const CHAVE_ANTES_DEMO = CHAVE + ':antes-demo';
function entrarDemo() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(CHAVE_DEMO) || 'null'); localStorage.removeItem(CHAVE_DEMO); } catch { d = null; }
  if (!d?.token || !d?.sessao) return false;
  try {
    const atual = localStorage.getItem(CHAVE);
    if (!E.demo && atual) localStorage.setItem(CHAVE_ANTES_DEMO, atual);
  } catch { /* sem espaço: segue na mesma */ }
  E = demoPedro(d.sessao, d.token);
  guardar();
  history.replaceState(null, '', '#criar');
  return true;
}
/** O CV do Pedro Langa já desbloqueado (CV + Carta). */
function demoPedro(sessao, token) {
  const base = estadoNovo();
  return {
    ...base, demo: true, demoPedro: true, demoSessao: sessao, demoToken: token,
    sessao, token, planoPago: 'carta', plano: 'carta', modelo: 'azul', modeloEscolhido: true,
    cv: JSON.parse(JSON.stringify(EXEMPLO)),
    carta: { ...base.carta, texto: { ...CARTA_EXEMPLO }, empresa: CARTA_EXEMPLO.empresa, etapa: 'pronta' },
    assist: { ...base.assist, ativo: false },
  };
}
/** Na demonstração, "Ver a nota" e "Criar o meu CV" começam do zero, como um cliente novo (com o pagamento normal). */
function demoFresco() {
  return { ...estadoNovo(), demo: true, demoPedro: false, demoSessao: E.demoSessao, demoToken: E.demoToken };
}
function voltarAoPedro() {
  if (!E.demoToken) return;
  E = demoPedro(E.demoSessao, E.demoToken);
  guardar();
  if (location.hash === '#criar') mostrarEcra(); else location.hash = '#criar';
}
function sairDemo() {
  try {
    const antes = localStorage.getItem(CHAVE_ANTES_DEMO);
    if (antes) localStorage.setItem(CHAVE, antes); else localStorage.removeItem(CHAVE);
    localStorage.removeItem(CHAVE_ANTES_DEMO);
  } catch { /* nada a fazer */ }
  history.replaceState(null, '', '/');
  location.reload();
}
entrarDemo();
if (location.hash === '#demo') history.replaceState(null, '', E.demo ? '#criar' : '#inicio');
$('#btn-sair-demo')?.addEventListener('click', sairDemo);
$('#btn-pedro-demo')?.addEventListener('click', voltarAoPedro);

// o acesso pago dura 7 dias: passado esse tempo, o CV volta a precisar de ser desbloqueado
if (pago() && !E.demo && tokenExpirado()) { acessoTerminou(); setTimeout(() => toast(MSG_TERMINOU, 'info'), 800); }
// confirma o desbloqueio guardado no telemóvel: se o servidor já não o aceita (ex.: modo de teste
// antigo), o CV volta a ter marca de água e a precisar de pagamento
if (pago() && !E.demo) {
  postar('/api/validar', { token: E.token }).catch((e) => {
    if (e.codigo !== 'token') return;
    acessoTerminou(); E.expirou = false; guardar();
    mostrarEcra();
  });
}
// "Não tens um CV? Criar um do zero": já respondeu à 1.ª pergunta do "Criar" ("Já tens um CV?" → Não)
document.addEventListener('click', (ev) => {
  if (!ev.target.closest('#btn-criar-sem-cv')) return;
  const a = E.assist;
  if (!a || a.modo === 'melhorar' || (a.R._import || []).length || a.R.area || (a.pos | 0) > 0) return;
  a.R.temCV = 'Não';
  a.pos = 1;
  registarEvento('tem_cv_nao');
  guardar();
}, true);
// cada toque num botão de WhatsApp conta (painel do dono + Meta), uma vez por tipo e por CV
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[href^="https://wa.me/"]');
  if (a) registarEvento(a.dataset.tipoWhats || tipoWhats(a.href));
}, true);
iniciarPixel({ demo: E.demo });
iniciarClarity({ demo: E.demo });
ligarEventos();
ligarExemplo();
ligarWhatsFlutuante();
ligarWhatsFixo();
// entradas da "nota do CV" só aparecem quando a nota estiver ligada (ver notaAtiva)
$$('[data-so-nota]').forEach((el) => { el.hidden = !notaAtiva(); });
ligarRevelar();
desenharPrecos();
atualizarTopo();
mostrarEcra();
carregarConfig();
// quem volta da página de pagamento: verifica logo (sem esperar 6 s) e continua a verificar
if (E.aguardar && !pago()) { iniciarVerificacao(); setTimeout(() => verificarPagamento(false), 800); }
if (pago()) atualizarUsos();
