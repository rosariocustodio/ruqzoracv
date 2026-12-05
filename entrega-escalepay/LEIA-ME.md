# Ficheiros para os produtos da EscalePay

A EscalePay pede um ficheiro para entregar ao cliente depois de pagar. O CV é feito no próprio site, por isso estes PDFs só explicam como descarregar o CV (e a carta).

- `CVCerto-CV-Profissional.pdf` → produto **CV Profissional** (199 MT)
- `CVCerto-CV-e-Carta.pdf` → produto **CV + Carta de candidatura** (249 MT)

Para refazer (ex.: mudar o endereço do site): `node entrega-escalepay/gerar.cjs` (os PDFs são escritos nesta pasta).

- `capa-cv-profissional.png` e `capa-cv-e-carta.png` → capas (1080×1080) dos produtos. Feitas com o CV de exemplo (Pedro Langa, fictício); scripts `folhas.cjs` + `capas.cjs`.
