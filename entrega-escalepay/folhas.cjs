const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const dados = fs.readFileSync(process.argv[2] + '/dados.js', 'utf8');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:8890/');
  for (const [nome, tipo] of [['cv', 'cv'], ['carta', 'carta']]) {
    await p.evaluate(async ([dados, tipo]) => {
      const { htmlCV, htmlCarta, paginar, CORES } = await import('/cv.js');
      const f = new Function(dados + '; return [EXEMPLO, CARTA_EXEMPLO];');
      const [EXEMPLO, CARTA_EXEMPLO] = f();
      document.body.innerHTML = '<div id="palco" style="position:absolute;left:0;top:0;width:794px;background:#fff"></div>';
      document.body.style.margin = '0';
      const pal = document.getElementById('palco');
      pal.innerHTML = tipo === 'cv' ? htmlCV(EXEMPLO, { modelo: 'azul', cor: CORES[0] }) : htmlCarta(EXEMPLO, CARTA_EXEMPLO, { modelo: 'azul', cor: CORES[0], data: 'Maputo, 6 de novembro de 2026' });
      paginar(pal.firstElementChild, 1);
      await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })));
    }, [dados, tipo]);
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${process.argv[2]}/${nome}.png`, clip: { x: 0, y: 0, width: 794, height: 1123 } });
  }
  await b.close();
})();
