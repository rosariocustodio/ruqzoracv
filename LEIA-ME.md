# Ruqzora CV — como publicar (passo a passo)

Este guia leva-te do código no GitHub até ao primeiro pagamento real.
Segue os passos **pela ordem**. Nunca coles chaves ou segredos em chats, e-mails ou no GitHub:
ficam **só** nas variáveis de ambiente do Netlify (passo 5).

Precisas de: conta no GitHub, conta no Netlify (grátis), conta na EscalePay, conta Google (para o Gemini) e um cartão para pagar o Gemini.

---

## 1. GitHub

1.1. O código está no repositório `rosariocustodio/ruqzoracv`, no ramo `main`.

1.2. Confirma no GitHub que vês as pastas `public/`, `netlify/` e os ficheiros `netlify.toml` e `LEIA-ME.md`.

1.3. Nunca adiciones ao repositório um ficheiro `.env` nem chaves. O `.gitignore` já bloqueia o `.env`.

## 2. Netlify (alojamento)

2.1. Entra em https://app.netlify.com e cria conta com o teu GitHub ("Sign up with GitHub").

2.2. Carrega em **Add new project → Import an existing project → GitHub** e autoriza o Netlify a ver o repositório `ruqzoracv`.

2.3. Escolhe o repositório `ruqzoracv` e o ramo `main`. **Não alteres nada** nas definições de build: o ficheiro `netlify.toml` já diz tudo (pasta `public`, funções em `netlify/functions`, comando `npm run build`).

2.4. Carrega em **Deploy**. Espera 1 a 2 minutos. O comando de build corre também os testes automáticos: se algum falhar, o site não é publicado (é uma proteção).

2.5. Em **Project configuration → Change project name**, escolhe um nome, por exemplo `ruqzora-cv`. O teu site fica em `https://ruqzora-cv.netlify.app`. Daqui em diante, chamamos-lhe **O_TEU_SITE**.

2.6. Abre O_TEU_SITE no telemóvel. A página de vendas deve aparecer. (Os pagamentos e a IA ainda não funcionam: faltam os passos 3 a 6.)

## 3. EscalePay — criar os 3 produtos

3.1. Na EscalePay, cria **3 produtos** com **exatamente** estes preços (têm de ser iguais aos do site):

| Produto | Preço |
|---|---|
| CV 1 página | 149 MT |
| CV 2 páginas | 199 MT |
| CV + Carta de candidatura | 249 MT |

3.2. Para cada produto, copia o **link de checkout**. Tem este formato: `https://checkout.escalepay.com/8686200`. O número no fim (`8686200`) é o **ID do produto**.

3.3. Anota os 3 IDs num papel ou bloco de notas (não são segredos, mas vais precisar deles no passo 5).

3.4. Se um dia mudares um preço na EscalePay, avisa o programador para mudar também no ficheiro `netlify/lib/planos.mjs`.

## 4. Google Gemini (a IA)

4.1. Entra em https://aistudio.google.com com a tua conta Google.

4.2. Carrega em **Get API key → Create API key**. Copia a chave **só para colar no Netlify** (passo 5). Não a envies a ninguém.

4.3. Ativa a faturação ("billing") nesse projeto Google: é a API paga. No uso normal, cada CV custa bem menos de 10 MT de IA.

4.4. Na lista de modelos do AI Studio, escolhe um modelo **Flash** e copia o nome exato (por exemplo `gemini-3.5-flash`). Se não puseres nada, o site usa `gemini-3.5-flash`.

4.5. Recomendado: no Google Cloud, define um **alerta de orçamento** (Billing → Budgets & alerts), por exemplo 10 USD por mês.

## 5. Variáveis de ambiente no Netlify (segredos e configuração)

5.1. No Netlify, abre o teu projeto e vai a **Project configuration → Environment variables → Add a variable → Add a single variable**.

5.2. Cria estas variáveis, uma a uma (o nome tem de ser **exatamente** igual):

| Nome | O que pôr |
|---|---|
| `GEMINI_API_KEY` | a chave do passo 4.2 (secreta) |
| `GEMINI_MODEL` | o nome do modelo do passo 4.4, ex.: `gemini-3.5-flash` |
| `APP_SECRET` | uma frase secreta inventada por ti, com **pelo menos 32** letras e números ao acaso (ex.: gera uma num gerador de palavras-passe). Não a reutilizes noutros sítios. |
| `WEBHOOK_SECRET` | o **Secret Token** da EscalePay (vês no passo 6.3; podes voltar aqui depois) |
| `PRODUCT_CV1` | ID do produto "CV 1 página" (passo 3.2) |
| `PRODUCT_CV2` | ID do produto "CV 2 páginas" |
| `PRODUCT_CARTA` | ID do produto "CV + Carta" |
| `SUPPORT_WHATSAPP` | o teu número de WhatsApp com indicativo, só números, ex.: `258841234567` |
| `ALLOW_TEST` | `1` (só durante os testes, ver passo 9) |

5.3. Ao criar cada variável, marca **"Contains secret values"** nas variáveis `GEMINI_API_KEY`, `APP_SECRET` e `WEBHOOK_SECRET`.

5.4. Importante: depois de criar ou mudar variáveis, vai a **Deploys → Trigger deploy → Deploy project** para o site passar a usá-las.

5.5. Confirma: abre `O_TEU_SITE/api/config`. Deves ver os 3 preços e 3 links `https://checkout.escalepay.com/...` com os teus IDs. (Esta página não mostra segredos: é normal ser pública.)

## 6. Configurar o webhook na EscalePay

6.1. Na EscalePay, abre a área de **Webhooks** e cria um webhook novo.

6.2. URL: `O_TEU_SITE/api/webhook` (exemplo: `https://ruqzora-cv.netlify.app/api/webhook`).

6.3. Seleciona pelo menos o evento **payment_confirmed** (podes deixar os outros: o site ignora-os). Copia o **Secret Token** do webhook.

6.4. Cola o Secret Token na variável `WEBHOOK_SECRET` do Netlify (passo 5.2) e faz de novo o passo 5.4 (Trigger deploy).

## 7. Teste com pagamento de teste (número 258840000001)

7.1. Confirma que `ALLOW_TEST` está em `1` (passo 5.2).

7.2. No telemóvel, abre O_TEU_SITE → **Criar do zero**. Responde às perguntas até aparecer **"O teu CV está pronto!"**, carrega em **Ver o meu CV** e depois em **Gostei, continuar**.

7.3. Escolhe **CV 1 página**. No campo do número, escreve `840000001` e carrega em **Pagar 149 MT**.

7.4. No checkout da EscalePay em modo de teste, paga com o número **258840000001** (pagamento confirmado).

7.5. Volta ao separador do site. Em menos de ~10 segundos deve aparecer **"Pagamento confirmado"**, e a IA melhora o CV.

7.6. Revê o CV e carrega em **Descarregar PDF**. Confirma que o PDF tem 1 página e não tem marca de água.

7.7. Se não funcionar, vai ao Netlify → **Logs → Functions → webhook** e vê a mensagem. Os erros mais comuns são:
- `assinatura inválida` → o `WEBHOOK_SECRET` não é igual ao Secret Token (ou faltou o passo 5.4).
- `produto desconhecido` → os IDs em `PRODUCT_CV1/2/CARTA` não estão certos.
- `ignorado: teste` → falta `ALLOW_TEST=1` (ou faltou o passo 5.4).

7.8. Testa também o caminho **Melhorar o meu CV antigo**: carrega um PDF ou .docx teu e vê o diagnóstico grátis. Se der erro de IA, vê Netlify → Logs → Functions → `diagnostico` (normalmente a chave ou o nome do modelo Gemini estão errados).

7.9. Opcional: testa os números 258840000002 (pendente) e 258840000003 (recusado). Nesses casos o site **não** deve desbloquear o CV.

## 8. Teste real de 149 MT

8.1. Usa outro telemóvel (ou uma janela anónima do navegador) para começares um CV novo.

8.2. Faz o pagamento real de 149 MT com o teu M-Pesa ou e-Mola, escrevendo no site **o mesmo número** com que vais pagar.

8.3. Confirma que o CV é desbloqueado, que a IA funciona e que o PDF descarrega.

8.4. Confirma na EscalePay que o pagamento aparece e que o webhook respondeu com sucesso (status 200).

## 9. Desligar os pagamentos de teste

9.1. No Netlify, apaga a variável `ALLOW_TEST` (ou muda-a para `0`).

9.2. Faz **Deploys → Trigger deploy → Deploy project**.

9.3. A partir de agora, pagamentos de teste são ignorados e só pagamentos reais desbloqueiam CVs. **Estás pronto para pôr os anúncios a correr.**

---

## Dúvidas frequentes do dono

**Um cliente diz que pagou mas o site não reconheceu.**
Pede-lhe o número com que pagou e a referência (order_id). Vê na EscalePay se o pagamento está confirmado e se o webhook teve sucesso. Causa mais comum: o cliente escreveu no site um número diferente daquele com que pagou. Nesse caso, pede-lhe para mudar o número no site e carregar em "Já paguei, verificar" (funciona até 6 horas depois do pagamento).

**Onde vejo os pagamentos registados?**
Netlify → o teu projeto → **Blobs** → loja `pagamentos`. Cada pagamento aparece em `pedido/<order_id>`.

**Quanto custa a IA?**
Vês o consumo no Google AI Studio / Google Cloud Billing. Cada CV pago pode usar no máximo 6 pedidos à IA. O diagnóstico grátis está limitado a 2 por pessoa (IP) por dia.

**Mudei alguma coisa e o site deixou de atualizar.**
Vê Netlify → **Deploys**: se o último deploy falhou, abre-o e lê o erro (muitas vezes é um teste automático que falhou de propósito para proteger o site).

---

## Para programadores

- `npm test` — testes das funções (sem Internet)
- `npm run test:e2e` — teste no navegador (Playwright + Chromium), com IA falsa
- `npm run local` — site local em http://localhost:8888 com IA falsa e pagamentos simulados
- Arquitetura e regras: ver `CLAUDE.md`. Ideias para depois: `MELHORIAS.md`.
