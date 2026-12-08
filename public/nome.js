// Um pagamento = o CV de UMA pessoa (pedido do dono, contra burlas).
// Depois do primeiro PDF descarregado, o nome fica fixo, mas aceita pequenas correções:
// gralhas, acentos e acrescentar ou tirar apelidos/nomes do meio.

const partes = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ').filter(Boolean);

function distancia(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let antes = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, antes + (a[i - 1] === b[j - 1] ? 0 : 1));
      antes = t;
    }
  }
  return d[b.length];
}

const parecida = (a, b) => distancia(a, b) <= (Math.min(a.length, b.length) >= 5 ? 2 : 1);

/** Todas as palavras de `poucas` aparecem em `muitas`, pela mesma ordem (com uma gralha cada). */
function contidas(poucas, muitas) {
  let j = 0;
  for (const p of poucas) {
    while (j < muitas.length && !parecida(p, muitas[j])) j++;
    if (j >= muitas.length) return false;
    j++;
  }
  return true;
}

/** true se `novo` é o mesmo nome que `fixo` (com pequenas correções); false se é outra pessoa. */
export function mesmoNomeCorrigido(novo, fixo) {
  const b = partes(fixo);
  if (!b.length) return true;
  const a = partes(novo);
  if (!a.length) return false;
  if (distancia(a.join(' '), b.join(' ')) <= 3) return true;
  if (!parecida(a[0], b[0])) return false; // o primeiro nome tem de ser o mesmo
  return contidas(b, a) || contidas(a, b);
}
