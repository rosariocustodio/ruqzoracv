// Microsoft Clarity (mapas de toques e gravações ANÓNIMAS). Tudo o que está dentro do <body> vai
// mascarado (data-clarity-mask), menos a página de vendas (data-clarity-unmask): o Clarity nunca vê
// o nome, o telefone, as respostas nem o texto do CV. Carrega depois de a página abrir.
// Desligado em localhost (testes) e na conta de amostra.
const PROJETO = 'zq9d3yi4kl';
let ativo = false;

export function iniciarClarity({ demo = false } = {}) {
  if (ativo || demo || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname)) return;
  ativo = true;
  const carregar = () => setTimeout(() => {
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    const t = document.createElement('script');
    t.async = true;
    t.src = 'https://www.clarity.ms/tag/' + PROJETO;
    document.head.appendChild(t);
  }, 2000);
  if (document.readyState === 'complete') carregar(); else addEventListener('load', carregar, { once: true });
}
