const { chromium } = require('playwright');
const D = __dirname;
const img = (f) => 'data:image/png;base64,' + require('fs').readFileSync(`${D}/${f}`).toString('base64');
const ic = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#2ed3a8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const capa = (titulo, sub, itens, folhas, selo) => `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box} body{margin:0;width:1080px;height:1080px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;
background:radial-gradient(circle at 85% 15%,#1d4ed8 0,#0d1b2a 55%);color:#fff;position:relative}
.marca{position:absolute;top:64px;left:72px;font-size:44px;font-weight:700;letter-spacing:-1px}.marca span{color:#2ed3a8}
.selo{position:absolute;top:66px;right:72px;background:#2ed3a8;color:#0d1b2a;font-weight:700;font-size:24px;padding:10px 22px;border-radius:999px}
h1{position:absolute;top:150px;left:72px;margin:0;font-size:76px;line-height:1.02;letter-spacing:-2px;width:560px}
.sub{position:absolute;top:var(--subtop);left:72px;width:420px;font-size:28px;line-height:1.35;color:#c7d3df;margin:0}
ul{position:absolute;bottom:80px;left:72px;margin:0;padding:0;list-style:none;width:560px}
li{display:flex;gap:14px;align-items:center;font-size:27px;margin-top:20px;font-weight:600}
.folha{position:absolute;background:#fff;border-radius:10px;box-shadow:0 30px 70px rgba(0,0,0,.55);overflow:hidden}
.folha img{width:100%;display:block}
.ex{position:absolute;right:56px;bottom:40px;font-size:18px;color:#8fa3b8}
</style><body style="--subtop:${titulo.split('<br>').length > 2 ? 412 : 330}px">
<div class="marca">CV<span>Certo</span></div>${selo ? `<div class="selo">${selo}</div>` : ''}
<h1>${titulo}</h1><p class="sub">${sub}</p>
<ul>${itens.map((t) => `<li>${ic}<span>${t}</span></li>`).join('')}</ul>
${folhas}<div class="ex">Exemplo ilustrativo</div></body>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
  const cv = img('cv.png'), carta = img('carta.png');
  const capas = [
    ['capa-cv-profissional.png', capa('CV<br>Profissional', 'Feito por ti no telemóvel, em minutos, com perguntas simples.',
      ['PDF sem marcas, pronto a enviar', 'Lido pelos sistemas automáticos', '1 ou 2 páginas, à tua medida'],
      `<div class="folha" style="width:440px;right:70px;top:220px;transform:rotate(3deg)"><img src="${cv}"></div>`)],
    ['capa-cv-e-carta.png', capa('<span style="font-size:64px">CV +<br>Carta de<br>candidatura</span>', 'O teu CV e uma carta formal para a vaga.',
      ['CV e carta em PDF, sem marcas', 'Carta para a vaga e a empresa', 'Lidos pelos sistemas automáticos'],
      `<div class="folha" style="width:320px;right:230px;top:300px;transform:rotate(-6deg)"><img src="${carta}"></div><div class="folha" style="width:360px;right:56px;top:230px;transform:rotate(4deg)"><img src="${cv}"></div>`, 'Recomendado')],
  ];
  for (const [nome, html] of capas) { await p.setContent(html); await p.screenshot({ path: `${D}/${nome}` }); }
  await b.close();
})();
