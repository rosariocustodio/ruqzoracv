const { chromium } = require('playwright');
const D = __dirname; // os PDFs ficam nesta pasta
const pagina = (titulo, itens) => `<!doctype html><html lang="pt"><meta charset="utf-8"><style>
  @page { size: A4; margin: 0 }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #14202b; }
  .topo { background: #0d1b2a; color: #fff; padding: 46px 64px 38px; }
  .marca { font-size: 30px; font-weight: 700; letter-spacing: -.5px; } .marca span { color: #2ed3a8; }
  .topo p { margin: 10px 0 0; color: #b9c6d3; font-size: 15px; }
  main { padding: 44px 64px; }
  h1 { font-size: 27px; margin: 0 0 10px; }
  .sub { font-size: 16px; color: #3b4b5a; margin: 0 0 30px; line-height: 1.5; }
  ol { padding: 0; margin: 0; list-style: none; counter-reset: n; }
  li { counter-increment: n; position: relative; padding: 0 0 22px 56px; font-size: 16px; line-height: 1.55; }
  li::before { content: counter(n); position: absolute; left: 0; top: -2px; width: 36px; height: 36px; border-radius: 50%; background: #2ed3a8; color: #0d1b2a; font-weight: 700; display: flex; align-items: center; justify-content: center; font-size: 17px; }
  .link { display: inline-block; margin-top: 4px; font-weight: 700; color: #0b7a5f; font-size: 17px; }
  .caixa { margin-top: 18px; border: 1.5px solid #d5e0ea; border-radius: 12px; padding: 20px 24px; background: #f5f9fc; font-size: 15px; line-height: 1.55; }
  .caixa strong { display: block; font-size: 16px; margin-bottom: 4px; }
  footer { position: absolute; bottom: 36px; left: 64px; right: 64px; font-size: 12px; color: #7a8896; border-top: 1px solid #e3e9ef; padding-top: 12px; }
</style><body>
<div class="topo"><div class="marca">CV<span>Certo</span></div><p>Obrigado pela tua compra!</p></div>
<main>
  <h1>${titulo}</h1>
  <p class="sub">O pagamento foi confirmado. O teu documento é feito por ti no site e fica pronto lá — este ficheiro só explica como o descarregar.</p>
  <ol>${itens.map((i) => `<li>${i}</li>`).join('')}</ol>
  <div class="caixa"><strong>Precisas de ajuda?</strong>Se o CV não aparecer desbloqueado em poucos minutos, ou se quiseres algum ajuste, fala connosco pelo WhatsApp (o botão verde no site). Se não gostares, ajustamos sem custo.</div>
</main>
<footer>CVCerto · serviço da Ruqzora · Moçambique e Angola · O teu CV fica guardado só no teu telemóvel.</footer>
</body></html>`;
const comuns = [
  'Volta ao site <b>no mesmo telemóvel</b> (e no mesmo navegador) onde fizeste o CV:<br><span class="link">cvcerto.site</span>',
  'Se ainda não aparecer “Pagamento confirmado”, carrega em <b>“Já paguei, verificar”</b> e escreve o número com que pagaste.',
];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [nome, titulo, extra] of [
    ['CVCerto-CV-Profissional.pdf', 'O teu CV Profissional está desbloqueado', ['Revê o teu CV e carrega em <b>“Descarregar PDF”</b>. Recebes o CV em PDF, sem marca de água, pronto a enviar às empresas.']],
    ['CVCerto-CV-e-Carta.pdf', 'O teu CV e a tua carta estão desbloqueados', ['Revê o teu CV e carrega em <b>“Descarregar PDF”</b>.', 'Depois carrega em <b>“Carta de candidatura”</b>, revê o texto e carrega em <b>“Descarregar carta (PDF)”</b>.']],
  ]) {
    await p.setContent(pagina(titulo, [...comuns, ...extra]));
    await p.pdf({ path: `${D}/${nome}`, format: 'A4', printBackground: true });
  }
  await p.setContent(pagina('O teu CV e a tua carta estão desbloqueados', [...comuns, 'Revê o teu CV e carrega em <b>“Descarregar PDF”</b>.', 'Depois carrega em <b>“Carta de candidatura”</b>, revê o texto e carrega em <b>“Descarregar carta (PDF)”</b>.']));
  await p.setViewportSize({ width: 794, height: 1123 });
  await p.screenshot({ path: `${D}/previa.png` });
  await b.close();
})();
