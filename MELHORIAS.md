# Ideias de melhoria (para DEPOIS da v1)

Anotadas durante a construção da v1. Nenhuma está implementada. Escolhe as que fazem sentido quando o site já estiver a vender.

## Pagamentos
- **Ligar o pagamento pela sessão (UTM):** o link de checkout já leva `utm_content=<sessão>` e o webhook já guarda `utm_content` se a EscalePay o enviar. Se passar a enviar, o `/api/verificar` pode desbloquear pela sessão, sem depender do número de telefone.
- **Proteção extra contra "roubo" de pagamento:** hoje, quem souber o número de alguém que acabou de pagar (e ainda não abriu o CV) poderia reclamar esse pagamento. É um risco pequeno, mas pode-se pedir também os últimos dígitos da referência da EscalePay.
- Tratar os eventos `reembolso` e `chargeback` (bloquear o token desse pedido).
- Limitar o número de verificações por IP (hoje o site verifica de 6 em 6 segundos, durante 30 minutos no máximo).
- Página simples de "recuperar o meu CV pago" noutro telemóvel (hoje, um pagamento fica preso à sessão do navegador onde foi reclamado).

## PDF e CV
- **PDF com texto selecionável** (hoje cada página é uma imagem de alta qualidade): melhor para sistemas automáticos de recrutamento (ATS) e ficheiros mais pequenos.
- Mais modelos de CV e mais cores.
- Permitir arrastar para reordenar secções.
- Exportar também em Word (.docx).
- Ler PDFs digitalizados (fotografias) com OCR.

## IA
- Botões de IA por secção ("melhorar só o perfil"), mais baratos que melhorar o CV inteiro.
- Adaptar o CV a uma vaga concreta (palavras-chave do anúncio).
- Registar o custo real por CV (tokens) num painel simples.

## Vendas e marketing
- Imagem de partilha (og:image) para os anúncios do Facebook/WhatsApp.
- Pixel do Facebook/TikTok e eventos de conversão (com aviso de privacidade).
- Domínio próprio (ex.: cvcerto.co.mz).
- Versão para Angola: preços em Kz, produtos próprios na EscalePay, textos com ligeiras adaptações. (Já feito: cidades, línguas e exemplo de telefone de Angola para visitantes de Angola, pelo IP. Os preços ainda aparecem em MT.)
- Cupões de desconto.

## Operação
- Painel simples para o dono ver pagamentos e pedidos de ajuda.
- Alerta (e-mail/WhatsApp) quando um webhook falha.

## Cartas extra por vaga (depois do lançamento)
- Quem já pagou CV + Carta poder comprar mais cartas para outras vagas (ex.: ~49 MT cada), com as mesmas perguntas. Decidir com o dono o preço e se vira produto na EscalePay.
