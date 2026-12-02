# CVCerto — como publicar (passo a passo)

CVCerto (antes "Curriculum Certo") é um serviço da Ruqzora. O repositório chama-se `ruqzoracv`, mas o cliente só vê o nome CVCerto.

Este guia leva-te do código no GitHub até ao primeiro pagamento real.
Segue os passos **pela ordem**. Nunca coles chaves ou segredos em chats, e-mails ou no GitHub:
ficam **só** nas variáveis de ambiente da Vercel (passo 5).

Precisas de: conta no GitHub, conta na Vercel, conta na EscalePay, conta Google (para o Gemini) e um cartão para pagar o Gemini.

> **Nota sobre o plano da Vercel:** o plano grátis (Hobby) é, segundo as regras da Vercel, para uso pessoal e não comercial. Para vender, a Vercel pede o plano **Pro** (cerca de 20 USD por mês). Podes fazer os testes no Hobby e mudar para Pro antes de pôr os anúncios a correr (Settings → Billing).

---

## 1. GitHub

1.1. O código está no repositório `rosariocustodio/ruqzoracv`, no ramo `main`.

1.2. Confirma no GitHub que vês as pastas `public/`, `api/`, `servidor/` e os ficheiros `vercel.json` e `LEIA-ME.md`.

1.3. Nunca adiciones ao repositório um ficheiro `.env` nem chaves. O `.gitignore` já bloqueia o `.env`.

## 2. Vercel (alojamento)

2.1. Entra em https://vercel.com com **"Continue with GitHub"** (conta `rosariocustodio`).

2.2. Carrega em **Add New… → Project**. Na lista "Import Git Repository", carrega em **Import** ao lado de `ruqzoracv`.
   - Se o repositório não aparecer: carrega em **"Adjust GitHub App Permissions"**, escolhe `ruqzoracv` (ou "All repositories"), guarda e volta.

2.3. No ecrã de configuração:
   - **Project Name:** `cvcerto` (o site fica em `https://cvcerto.vercel.app`; se o nome estiver ocupado, a Vercel sugere outro).
   - **Framework Preset:** `Other`.
   - **Não alteres** "Build and Output Settings": o ficheiro `vercel.json` já diz tudo (comando `npm run build`, pasta `public`).
   - Não precisas de pôr variáveis agora (passo 5).

2.4. Carrega em **Deploy**. Espera 1 a 2 minutos. O build corre também os testes automáticos: se algum falhar, o site não é publicado (é uma proteção).

2.5. Quando aparecer "Congratulations", carrega em **Continue to Dashboard**. O endereço do site aparece em "Domains". Daqui em diante, chamamos-lhe **O_TEU_SITE** (ex.: `https://cvcerto.vercel.app`).

2.6. Abre O_TEU_SITE no telemóvel. A página de vendas e as perguntas do "Criar do zero" já funcionam. (Os pagamentos e a IA ainda não: faltam os passos 3 a 6.)

## 2B. Base de dados (Upstash Redis) — onde registamos pagamentos e limites

2B.1. No projeto da Vercel, abre o separador **Storage** e carrega em **Create Database** (ou "Connect Database").

2B.2. Escolhe **Upstash → Upstash for Redis** (Marketplace) e carrega em **Continue**/**Install**.

2B.3. Plano: **Free**. Região: **us-east-1** (Washington/Virgínia), que fica perto do sítio onde a Vercel corre as funções. Nome: `cvcerto`.

2B.4. Quando perguntar a que projeto ligar, escolhe `cvcerto`, com todos os ambientes (Production, Preview, Development), e confirma.

2B.5. Isto cria sozinho as variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN` (ou `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`). **Não lhes mexas.** Ficam visíveis em Settings → Environment Variables.

2B.6. Aqui não guardamos nenhum CV: só o registo dos pagamentos (número, plano, referência) e contadores de limites. Os registos apagam-se sozinhos ao fim de 90 dias.

## 3. EscalePay — criar os 2 produtos

3.1. Na EscalePay, cria **2 produtos** com **exatamente** estes preços (têm de ser iguais aos do site):

| Produto | Preço | Variável na Vercel |
|---|---|---|
| CV Profissional | 199 MT | `PRODUCT_CV2` |
| CV + Carta de candidatura | 249 MT | `PRODUCT_CARTA` |

(O antigo "CV 1 página" de 149 MT já não está à venda. Se já o tinhas criado, podes desativá-lo na EscalePay e deixar `PRODUCT_CV1` vazio. Se alguém já o tiver pago, o site continua a aceitar esse pagamento.)

3.2. Para cada produto, copia o **link de checkout**. Tem este formato: `https://checkout.escalepay.com/8686200`. O número no fim (`8686200`) é o **ID do produto**.

3.3. Anota os 2 IDs num papel ou bloco de notas (não são segredos, mas vais precisar deles no passo 5).

3.4. Se um dia mudares um preço na EscalePay, avisa o programador para mudar também no ficheiro `servidor/planos.mjs`.

## 4. Google Gemini (a IA)

4.1. Entra em https://aistudio.google.com com a tua conta Google.

4.2. Carrega em **Get API key → Create API key**. Copia a chave **só para colar na Vercel** (passo 5). Não a envies a ninguém.

4.3. Ativa a faturação ("billing") nesse projeto Google: é a API paga. No uso normal, cada CV custa bem menos de 10 MT de IA.

4.4. Na lista de modelos do AI Studio, escolhe um modelo **Flash** e copia o nome exato (por exemplo `gemini-3.5-flash`). Se não puseres nada, o site usa `gemini-3.5-flash`.

4.5. Recomendado: no Google Cloud, define um **alerta de orçamento** (Billing → Budgets & alerts), por exemplo 10 USD por mês.

## 5. Variáveis de ambiente na Vercel (segredos e configuração)

5.1. No projeto da Vercel, vai a **Settings → Environment Variables**.

5.2. Cria estas variáveis, uma a uma (Key = nome, Value = valor; o nome tem de ser **exatamente** igual). Em "Environments" deixa marcado **Production** e **Preview**:

| Nome | O que pôr |
|---|---|
| `GEMINI_API_KEY` | a chave do passo 4.2 (secreta) |
| `GEMINI_MODEL` | o nome do modelo do passo 4.4, ex.: `gemini-3.5-flash` |
| `APP_SECRET` | uma frase secreta inventada por ti, com **pelo menos 32** letras e números ao acaso (ex.: gera uma num gerador de palavras-passe). Não a reutilizes noutros sítios. |
| `WEBHOOK_SECRET` | o **Secret Token** da EscalePay (vês no passo 6.3; podes voltar aqui depois) |
| `PRODUCT_CV1` | (opcional) ID do antigo "CV 1 página", só se alguém já o pagou |
| `PRODUCT_CV2` | ID do produto "CV Profissional" (199 MT, passo 3.2) |
| `PRODUCT_CARTA` | ID do produto "CV + Carta" |
| `SUPPORT_WHATSAPP` | o teu número de WhatsApp com indicativo, só números, ex.: `258841234567` |
| `ALLOW_TEST` | `1` (só durante os testes, ver passo 9) |
| `IA_ATIVA` | não criar (ou `0`): a IA fica escondida e o site funciona sem ela. Só com `1` (e a `GEMINI_API_KEY`) é que os botões e textos da IA voltam a aparecer |

5.3. Nas variáveis `GEMINI_API_KEY`, `APP_SECRET` e `WEBHOOK_SECRET`, liga a opção **Sensitive** (assim ninguém as consegue voltar a ler, nem tu; se perderes uma, crias outra).

5.4. Importante: depois de criar ou mudar variáveis, vai a **Deployments**, carrega nos **três pontos (⋯)** do deploy mais recente e escolhe **Redeploy**. Só assim o site passa a usá-las.

5.5. Confirma: abre `O_TEU_SITE/api/config`. Deves ver os 2 preços (199 e 249) e 2 links `https://checkout.escalepay.com/...` com os teus IDs. (Esta página não mostra segredos: é normal ser pública.)

## 6. Configurar o webhook na EscalePay

6.1. Na EscalePay, abre a área de **Webhooks** e cria um webhook novo.

6.2. URL: `O_TEU_SITE/api/webhook` (exemplo: `https://cvcerto.vercel.app/api/webhook`).

6.3. Seleciona pelo menos o evento **payment_confirmed** (podes deixar os outros: o site ignora-os). Copia o **Secret Token** do webhook.

6.4. Cola o Secret Token na variável `WEBHOOK_SECRET` da Vercel (passo 5.2) e faz de novo o passo 5.4 (Redeploy).

## 7. Teste com pagamento de teste (número 258840000001)

7.1. Confirma que `ALLOW_TEST` está em `1` (passo 5.2).

7.2. No telemóvel, abre O_TEU_SITE → **Criar do zero**. Responde às perguntas até aparecer **"O teu CV está pronto!"**, carrega em **Ver o meu CV**, escolhe um estilo em **Escolher este estilo** e depois carrega em **Desbloquear**.

7.3. Escolhe **CV Profissional**. No campo do número, escreve `840000001` e carrega em **Pagar 199 MT e desbloquear**.

7.4. No checkout da EscalePay em modo de teste, paga com o número **258840000001** (pagamento confirmado).

7.5. Volta ao separador do site. Em menos de ~10 segundos deve aparecer **"Pagamento confirmado"**, e a IA melhora o CV.

7.6. Revê o CV e carrega em **Descarregar PDF**. Confirma que o PDF tem 1 página e não tem marca de água.

7.7. Se não funcionar, vai à Vercel → o teu projeto → **Logs** e escreve `/api/webhook` na pesquisa para veres as mensagens. Os erros mais comuns são:
- `assinatura inválida` → o `WEBHOOK_SECRET` não é igual ao Secret Token (ou faltou o passo 5.4).
- `produto desconhecido` → os IDs em `PRODUCT_CV1/2/CARTA` não estão certos.
- `ignorado: teste` → falta `ALLOW_TEST=1` (ou faltou o passo 5.4).

7.8. Testa também **Ver a nota do meu CV**: envia um PDF ou .docx teu e vê a nota de 0 a 100 (não usa IA, por isso funciona mesmo sem a chave do Gemini).

7.9. Opcional: testa os números 258840000002 (pendente) e 258840000003 (recusado). Nesses casos o site **não** deve desbloquear o CV.

## 8. Teste real de 199 MT

8.1. Usa outro telemóvel (ou uma janela anónima do navegador) para começares um CV novo.

8.2. Faz o pagamento real de 199 MT com o teu M-Pesa ou e-Mola, escrevendo no site **o mesmo número** com que vais pagar.

8.3. Confirma que o CV é desbloqueado, que a IA funciona e que o PDF descarrega.

8.4. Confirma na EscalePay que o pagamento aparece e que o webhook respondeu com sucesso (status 200).

## 9. Desligar os pagamentos de teste

9.1. Na Vercel, em Settings → Environment Variables, apaga a variável `ALLOW_TEST` (ou muda-a para `0`).

9.2. Faz **Redeploy** (passo 5.4).

9.3. A partir de agora, pagamentos de teste são ignorados e só pagamentos reais desbloqueiam CVs. **Estás pronto para pôr os anúncios a correr.**

---

## Dúvidas frequentes do dono

**Um cliente diz que pagou mas o site não reconheceu.**
Pede-lhe o número com que pagou e a referência (order_id). Vê na EscalePay se o pagamento está confirmado e se o webhook teve sucesso. Causa mais comum: o cliente escreveu no site um número diferente daquele com que pagou. Nesse caso, pede-lhe para mudar o número no site e carregar em "Já paguei, verificar" (funciona até 6 horas depois do pagamento).

**Onde vejo os pagamentos registados?**
Vercel → o teu projeto → **Storage** → a base `cvcerto` → **Open in Upstash** → **Data Browser**. Cada pagamento aparece em `pag:pedido:<order_id>`.

**Quantas pessoas chegam a cada passo? (onde desistem)**
O site conta, sem nenhum dado pessoal, quantas pessoas por dia: carregam um CV antigo e o organizam (`importou_cv`), começam as perguntas (`inicio_perguntas`), terminam (`fim_perguntas`), carregam em "Ver o meu CV" (`ver_cv`), escolhem um estilo (`escolheu_modelo`, e qual: `modelo_azul`, `modelo_terracota`, …), põem foto (`adicionou_foto`) ou seguem sem foto (`sem_foto`), carregam em "Desbloquear" (`ir_pagamento`), carregam em "Pagar" (`clicou_pagar`) e têm o pagamento confirmado (`pagou`).
Para ver: Vercel → o teu projeto → **Storage** → a base `cvcerto` → **Open in Upstash** → **Data Browser** e procura `funil:` (ex.: `funil:2026-12-01:ver_cv`). Os `modelo_…` dizem-te que estilos as pessoas preferem (para escolher os 5 a mostrar). Se muita gente chega a `ver_cv` mas poucas a `clicou_pagar`, o problema está no preço ou na página de pagamento; se poucas chegam a `fim_perguntas`, as perguntas estão longas demais.

**Quanto custa a IA?**
Vês o consumo no Google AI Studio / Google Cloud Billing. Cada CV pago pode usar no máximo 6 pedidos à IA. O diagnóstico grátis está limitado a 2 por pessoa (IP) por dia.

**Mudei alguma coisa e o site deixou de atualizar.**
Vê Vercel → **Deployments**: se o último deploy falhou (aparece a vermelho, "Error"), abre-o e lê o erro (muitas vezes é um teste automático que falhou de propósito para proteger o site).

---

## Para programadores

- `npm test` — testes das funções (sem Internet)
- `npm run test:e2e` — teste no navegador (Playwright + Chromium), com IA falsa
- `npm run local` — site local em http://localhost:8888 com IA falsa, pagamentos simulados e base de dados em memória
- Arquitetura e regras: ver `CLAUDE.md`. Ideias para depois: `MELHORIAS.md`.
