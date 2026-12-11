// Pixel da Meta (anúncios no Facebook/Instagram). Carrega DEPOIS de a página abrir, para não a
// atrasar. Só envia etapas do percurso e valores — nunca o nome, o telefone, a foto ou o CV.
// Desligado em localhost (testes) e na conta de amostra.
const PIXEL = '30230295476574838';
let ativo = false;

function local() {
  return /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
}

export function iniciarPixel({ demo = false } = {}) {
  if (ativo || demo || local()) return;
  ativo = true;
  /* eslint-disable */
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
    f.__carregarPixel = () => { t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); };
  }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  // sem "eventos automáticos": a Meta deixava de contar cada botão/formulário como
  // SubscribedButtonClick ("Subscrição"); só vão os eventos que nós escolhemos
  window.fbq('set', 'autoConfig', false, PIXEL);
  window.fbq('init', PIXEL);
  window.fbq('track', 'PageView');
  const carregar = () => setTimeout(() => window.__carregarPixel?.(), 1500);
  if (document.readyState === 'complete') carregar(); else addEventListener('load', carregar, { once: true });
}

/** Envia um evento (padrão da Meta ou próprio). Os eventos ficam em fila até a biblioteca chegar. */
export function pixel(nome, dados = {}, opcoes) {
  if (!ativo || typeof window.fbq !== 'function') return;
  const padrao = ['ViewContent', 'Lead', 'InitiateCheckout', 'AddPaymentInfo', 'Purchase', 'CompleteRegistration', 'Contact'];
  try { window.fbq(padrao.includes(nome) ? 'track' : 'trackCustom', nome, dados, opcoes); } catch { /* nada */ }
}
