// Normaliza números de telefone para comparar o que o cliente escreve
// no site com o que a EscalePay envia no webhook.
//  - fica só com dígitos (tira espaços, +, -, parênteses)
//  - tira o "00" internacional do início
//  - 9 dígitos a começar por 8 → Moçambique (258)
//  - 9 dígitos a começar por 9 → Angola (244)

export function normalizarTelefone(valor) {
  let d = String(valor ?? '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9 && d.startsWith('8')) d = '258' + d;
  else if (d.length === 9 && d.startsWith('9')) d = '244' + d;
  if (d.length < 9 || d.length > 15) return '';
  return d;
}
