# CVCerto — plano de trabalho (parte a parte, sem saltar nada)

Lista combinada com o dono. Cada parte é feita, testada e mostrada antes de passar à seguinte.
Legenda: [ ] por fazer · [~] em curso · [x] feito

## Antes de lançar

### Parte 1 — Segurança do pagamento e do código
- [x] 1.1 Antes de gerar qualquer PDF (CV ou carta), o servidor confirma que o pagamento é válido (o telemóvel sozinho já não basta).
- [x] 1.2 Na publicação, o código do site é comprimido e baralhado num só ficheiro (mais rápido em 3G e muito mais difícil de clonar e perceber).

### Parte 2 — Pré-visualização à prova de captura de ecrã
Nota honesta: nenhum site consegue bloquear o botão de captura do telemóvel. O objetivo é que a captura seja inútil.
- [x] 2.1 A pré-visualização sem pagamento passa a ser uma imagem de baixa resolução, com a marca de água gravada na imagem (não se apaga no navegador; ampliada ou impressa fica desfocada).
- [x] 2.2 Marca de água um pouco mais forte sobre o texto.
- [x] 2.3 Sem seleção/cópia de texto nem "guardar imagem" com toque longo na pré-visualização.

### Parte 3 — CV com ar mais profissional (sem IA, sem custo)
- [x] 3.1 Perfil gerado pelas respostas com frases naturais (acabar com "Pontos fortes: …").
- [x] 3.2 Campos moçambicanos opcionais: data de nascimento, nacionalidade, estado civil, nº do BI.
- [x] 3.3 Secção "Referências" (opcional: nomes e contactos, ou "Disponíveis mediante solicitação").

### Parte 3B — Escolher o estilo antes do preço e perguntas mais leves (pedido do dono)
- [x] 3B.1 "Ver o meu CV" → "A preparar o teu CV em 5 estilos…" → escolher o estilo a deslizar (no máximo 5, recomendado primeiro) → só depois o estilo escolhido com o preço.
- [x] 3B.2 Botão "Desbloquear o CV do/da Nome", "guardado neste telemóvel" e garantia junto ao pagamento.
- [x] 3B.3 Dados pessoais no fim; nacionalidade (pelo IP) e Português já escolhidos; BI só no formulário completo; datas de cada trabalho num só ecrã.
- [x] 3B.4 Marca de água quase invisível (o topo e o nome ficam limpos).
- [x] 3B.5 Contador: que estilo cada pessoa escolhe (`modelo_…`).

### Parte 3C — Modelos validados, foto e CV antigo sem IA (pedido do dono)
- [x] 3C.1 Modelos Petróleo e Cobre, Ardósia com Oval e Terracota, fiéis aos originais, com versão sem foto (9 modelos; no máximo 5 por área).
- [x] 3C.2 Foto pedida depois de ver o CV (silhueta "A tua foto aqui", respostas aos receios, "Continuar sem foto").
- [x] 3C.3 CV antigo organizado SEM IA (só muda de sítio o que lá está) + diagnóstico por regras na hora + "Está certo" em cada resposta.

### Parte 4 — Validação com quem contrata
- [ ] 4.1 Gerar PDFs de exemplo de perfis diferentes (motorista, contabilista, recém-formado, enfermeira) para o dono mostrar a pessoas de RH.
- [ ] 4.2 Ajustar o que os recrutadores apontarem.

### Parte 5 — Publicar e receber o primeiro pagamento (passos do LEIA-ME, feitos pelo dono)
- [ ] 5.1 Vercel + Upstash (passos 2 e 2B).
- [ ] 5.2 EscalePay (3 produtos), Gemini, variáveis, webhook (passos 3 a 6).
- [ ] 5.3 Teste com 258840000001, teste real de 199 MT, tirar ALLOW_TEST (passos 7 a 9).

## Depois do lançamento
### Parte 6 — PDF feito no servidor
- [ ] 6.1 O PDF final passa a ser criado no servidor só depois do pagamento: a versão limpa nunca chega ao telemóvel sem pagar (proteção completa contra cópia).
- [ ] 6.2 PDF com texto verdadeiro (selecionável, mais leve e legível por sistemas de recrutamento).

### Parte 7 — Mais vendas
- [ ] 7.1 CV em inglês (plano extra) para ONGs e multinacionais.
- [ ] 7.2 Analisar o contador do percurso (/api/evento) e ajustar onde as pessoas desistem.
- [ ] 7.3 Ver também `MELHORIAS.md`.

### Parte 8 — Expansão para outros países (a EscalePay aceita Kz, euros e pagamentos locais de Portugal, Angola, África do Sul e Brasil)
Ordem recomendada: Moçambique → Angola → Portugal → Brasil / África do Sul.
- [ ] 8.1 Base técnica: preços, moeda e produtos da EscalePay por país (ex.: `PRODUCT_CV1_AO`), escolhidos pelo país do visitante (já detetado pelo IP).
- [ ] 8.2 Indicativo do telemóvel pelo país do cliente: Portugal (+351) e Angola (+244) têm ambos 9 dígitos a começar por 9 — hoje "9xx xxx xxx" é tratado como Angola.
- [ ] 8.3 Angola: preços sugeridos 2.500 / 3.500 / 4.500 Kz (rever o câmbio a cada 3 meses); 3 produtos em Kz na EscalePay. Cidades e línguas já feitas.
- [ ] 8.4 Portugal: preços sugeridos 4,90 € / 6,90 € / 9,90 €; cidades portuguesas; CV ao estilo português (sem BI); política de privacidade (RGPD) e termos; falar com contabilista sobre IVA de vendas digitais na UE.
- [ ] 8.5 Brasil: versão em português do Brasil (textos e regras de CV); preços de partida R$ 14,90 / 19,90 / 29,90.
- [ ] 8.6 África do Sul: versão em inglês (junta-se com 7.1); preços de partida R 39 / 59 / 79.
