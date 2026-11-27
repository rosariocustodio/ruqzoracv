// Planos à venda. Os preços TÊM de ser iguais aos dos produtos na EscalePay.
// O "nivel" serve para saber se um pagamento cobre outro plano:
// um pagamento de nível superior também desbloqueia um plano inferior.

export const PLANOS = {
  cv1: { id: 'cv1', nome: 'CV 1 página', preco: 149, paginas: 1, carta: false, nivel: 1, variavel: 'PRODUCT_CV1' },
  cv2: { id: 'cv2', nome: 'CV 2 páginas', preco: 199, paginas: 2, carta: false, nivel: 2, variavel: 'PRODUCT_CV2' },
  carta: { id: 'carta', nome: 'CV + Carta de candidatura', preco: 249, paginas: 2, carta: true, nivel: 3, variavel: 'PRODUCT_CARTA' },
};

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
