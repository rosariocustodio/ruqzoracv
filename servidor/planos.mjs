// Planos à venda. Os preços TÊM de ser iguais aos dos produtos na EscalePay.
// O "nivel" serve para saber se um pagamento cobre outro plano:
// um pagamento de nível superior também desbloqueia um plano inferior.

// À venda: "CV Profissional" (199 MT, 1 ou 2 páginas conforme o CV precisar — o site decide sozinho)
// e "CV + Carta" (249 MT). O "cv1" (CV 1 página, 149 MT) já NÃO está à venda: fica só para que
// pagamentos antigos desse produto continuem a funcionar.
export const PLANOS = {
  cv1: { id: 'cv1', nome: 'CV 1 página', preco: 149, paginas: 1, carta: false, nivel: 1, variavel: 'PRODUCT_CV1', venda: false },
  cv2: { id: 'cv2', nome: 'CV Profissional', preco: 199, paginas: 2, carta: false, nivel: 2, variavel: 'PRODUCT_CV2', venda: true },
  carta: { id: 'carta', nome: 'CV + Carta de candidatura', preco: 249, paginas: 2, carta: true, nivel: 3, variavel: 'PRODUCT_CARTA', venda: true },
};

// MODO DE TESTE (pedido do dono, antes do lançamento): ninguém paga — o botão "Desbloquear grátis"
// dá logo acesso ao CV/carta sem marca de água. Para começar a cobrar: mudar TESTE_GRATIS para false
// (ou, sem mexer no código, pôr MODO_TESTE=0 nas variáveis da Vercel e publicar de novo).
export const TESTE_GRATIS = true;
export const modoTeste = () => (process.env.MODO_TESTE ? process.env.MODO_TESTE === '1' : TESTE_GRATIS);

export function idProduto(plano) {
  const p = PLANOS[plano];
  return p ? String(process.env[p.variavel] || '').trim() : '';
}

/** Descobre o plano a partir do ID do produto da EscalePay (ou null). */
export function planoPorProduto(produtoId) {
  const id = String(produtoId ?? '').trim();
  if (!id) return null;
  for (const p of Object.values(PLANOS)) {
    if (idProduto(p.id) === id) return p.id;
  }
  return null;
}

/** true se um pagamento do plano `pago` serve para o plano `pedido`. */
export function cobre(pago, pedido) {
  const a = PLANOS[pago];
  const b = PLANOS[pedido];
  return Boolean(a && b && a.nivel >= b.nivel);
}

export function linkCheckout(plano) {
  const id = idProduto(plano);
  return id ? `https://checkout.escalepay.com/${encodeURIComponent(id)}` : '';
}

// e-Mola "manual" (a EscalePay ainda não aceita e-Mola): o cliente paga para este número, manda o
// comprovativo pelo WhatsApp e o dono dá-lhe um código de desbloqueio (/admin.html → /api/codigo).
// Pode mudar-se sem mexer no código com EMOLA_NUMERO / EMOLA_NOME na Vercel (EMOLA_NUMERO=0 desliga).
export function contaEmola() {
  const numero = String(process.env.EMOLA_NUMERO ?? '871768651').replace(/\D/g, '');
  if (numero.length < 9) return null;
  return { numero, nome: String(process.env.EMOLA_NOME ?? 'Rosario').trim().slice(0, 40) };
}
