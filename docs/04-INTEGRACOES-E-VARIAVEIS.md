# 04 — Integrações Externas e Variáveis de Ambiente

> **Público deste documento:** Desenvolvedores, Sustentadores e Donos da GuinaCar

O sistema foi desenhado para operar em **dois modos automáticos** sem alterar código:
- **Modo Desenvolvimento / Sandbox:** quando as chaves opcionais de pagamento/frete/SMTP estão vazias, o sistema opera com fallback inteligente local para testes.
- **Modo Produção (CNPJ):** basta preencher as variáveis de ambiente no painel do **Render** e reiniciar o serviço.

---

## 1. Mapa de Integrações

### 1.1 Mercado Pago — Checkout Transparente (`MercadoPagoService.java`)
- **Finalidade:** processamento real de pagamentos (PIX com QR Code real, Cartão de Crédito tokenizado e Boleto Registrado com PDF) + estorno automático + webhook assinado.
- **Endpoints consumidos:**
  - `POST https://api.mercadopago.com/v1/payments` (com `X-Idempotency-Key` único por pedido)
  - `GET https://api.mercadopago.com/v1/payments/{id}` (revalidação oficial dentro do webhook)
  - `POST https://api.mercadopago.com/v1/payments/{id}/refunds` (estorno automático ao cancelar pedido pago)
- **Segurança PCI-DSS:** no Cartão de Crédito, o frontend carrega `https://sdk.mercadopago.com/js/v2`, tokeniza o cartão direto no navegador e envia ao backend apenas o `cardToken` (número e CVV nunca trafegam para a API da GuinaCar quando `MERCADOPAGO_ACCESS_TOKEN` está ativo).
- **Webhook recebido:** `POST https://guinacar-api.onrender.com/api/webhooks/mercadopago`
  - Valida assinatura HMAC-SHA256 do header `x-signature` usando `MERCADOPAGO_WEBHOOK_SECRET`.
  - Atualiza automaticamente o pedido para `CONFIRMADO`/`APROVADO` (disparando e-mail) ou `CANCELADO`/`ESTORNADO` (devolvendo estoque e cupom).
- **Trava de segurança:** assim que `MERCADOPAGO_ACCESS_TOKEN` está preenchido (ou `ALLOW_SIMULATED_PAYMENT_CONFIRMATION=false`), o endpoint manual `POST /api/pedidos/{id}/confirmar-pagamento` é bloqueado e os botões simulados somem do Checkout.
- **Onde obter as chaves:** [mercadopago.com.br/developers](https://www.mercadopago.com.br/developers/pt) → *Suas integrações* → *Checkout Transparente* (credenciais `TEST-...` para Sandbox ou `APP_USR-...` para Produção com CNPJ).

### 1.2 Melhor Envio — Cotação Multi-transportadoras e Rastreamento (`MelhorEnvioService.java`)
- **Finalidade:** cálculo de frete real usando o **peso e dimensões (cm)** de cada peça cadastrada no banco + rastreamento automático via webhook.
- **Endpoints consumidos:**
  - Sandbox (`MELHORENVIO_SANDBOX=true`): `https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate`
  - Produção (`MELHORENVIO_SANDBOX=false`): `https://melhorenvio.com.br/api/v2/me/shipment/calculate`
- **Regras de negócio aplicadas no servidor:**
  - Sempre recalcula o frete no servidor durante `POST /api/pedidos` (nunca confia no valor vindo do navegador).
  - Pedidos com subtotal ≥ **R\$ 300,00** ganham **Frete Grátis** na modalidade econômica padrão.
  - Sempre disponibiliza a opção **Retirar na Loja · Barueri/SP** (R\$ 0,00 — pronto em até 2h úteis).
  - Sem token preenchido, aplica tabela inteligente por faixa de CEP (saindo de Barueri/SP `06445-060`) + peso real das peças.
- **Webhook recebido:** `POST https://guinacar-api.onrender.com/api/webhooks/melhorenvio`
  - Valida assinatura HMAC-SHA256 (`x-me-signature`) com `MELHORENVIO_WEBHOOK_SECRET`.
  - Atualiza automaticamente `ENVIADO` (`order.posted` / `order.released`) e `ENTREGUE` (`order.delivered`) com código de rastreio e dispara e-mail ao cliente.
- **Onde obter o token:** [sandbox.melhorenvio.com.br](https://sandbox.melhorenvio.com.br) (testes) ou [melhorenvio.com.br](https://melhorenvio.com.br) (produção) → *Integrações* → *Permissões de acesso* → *Gerenciar tokens*.

### 1.3 Cloudflare R2 — Armazenamento de Fotos em Nuvem (`CloudStorageService.java`)
- **Status:** **ATIVO EM PRODUÇÃO**.
- **Funcionamento:** assina requisições `PUT` via **AWS Signature Version 4 (`AWS4-HMAC-SHA256`)** nativo em Java 17 (sem SDK externo) e envia as fotos para o bucket `guinacar-produtos` com cabeçalho `Cache-Control: public, max-age=31536000, immutable`.
- **Fallback:** se `R2_ENDPOINT`/`R2_BUCKET`/`R2_ACCESS_KEY`/`R2_SECRET_KEY` estiverem vazios, salva localmente em `uploads/produtos/`.

### 1.4 E-mails Transacionais — SMTP / Resend (`EmailService.java`)
- **Envio 100% assíncrono** (`CompletableFuture.runAsync`) para nunca travar o checkout ou webhooks.
- **Eventos disparados automaticamente:**
  1. Recuperação de senha (`/redefinir-senha?token=...`)
  2. Pedido criado (resumo dos itens, frete, total + código PIX ou link do boleto)
  3. Pagamento aprovado
  4. Pedido enviado (transportadora + código de rastreio)
  5. Pedido entregue
  6. Pedido cancelado
  7. Nova mensagem recebida pelo formulário de `/contato` (enviada para `CONTACT_NOTIFY_EMAIL`)
- **Provedor recomendado:** **Resend** (`smtp.resend.com`, porta `587`, usuário `resend`, senha `re_...`) — 3.000 e-mails/mês grátis com domínio próprio.

### 1.5 ViaCEP — Autocompletar Endereço no Checkout
- Chamado diretamente pelo navegador (`https://viacep.com.br/ws/{cep}/json/`) ao digitar 8 dígitos no campo CEP do Checkout ou em Minha Conta. Gratuito e sem chave de API.

---

## 2. Referência Completa de Variáveis de Ambiente

### 2.1 Backend (Render → *Environment* ou `.env` local)

| Variável | Obrigatória em Prod? | Valor Padrão (Dev) | Descrição |
| :--- | :---: | :--- | :--- |
| `PORT` | Automática no Render | `8081` | Porta HTTP do Tomcat (Render injeta `10000` automaticamente). |
| `DB_URL` | **Sim** | `jdbc:postgresql://localhost:5432/guinacarautomotive` | URL JDBC do Neon com `?sslmode=require&prepareThreshold=0`. |
| `DB_USERNAME` | **Sim** | `postgres` | Usuário do PostgreSQL (`guinacarautomotive_owner`). |
| `DB_PASSWORD` | **Sim** | `root` | Senha do PostgreSQL no Neon. |
| `DB_POOL_MAX` | Não | `5` | Máximo de conexões simultâneas no HikariCP. |
| `JPA_DDL_AUTO` | Recomendado | `update` | Usar `update` durante evolução e `validate` após estabilizar esquema. |
| `JPA_SHOW_SQL` | Não | `false` | Deixar `false` em produção para performance e logs limpos. |
| `JWT_SECRET` | **Sim** | *(fallback dev)* | Chave secreta HMAC-SHA256 com mínimo 64 caracteres aleatórios. |
| `JWT_EXPIRATION_MS` | Não | `86400000` | Validade do token JWT em ms (padrão: 24 horas). |
| `ADMIN_INITIAL_EMAIL` | Não | `admin@guinacar.com.br` | E-mail da conta Admin criada pelo `DataSeeder` se não houver nenhum `ADMIN`. |
| `ADMIN_INITIAL_PASSWORD` | **Trocar em Prod** | `Admin@123` | Senha inicial do Admin no primeiro boot (altere pela conta após entrar). |
| `FRONTEND_URL` | **Sim** | `http://localhost:5175` | URL pública do site usada nos links de e-mail (ex.: `https://guinacarautomotive.vercel.app`). |
| `CORS_ALLOWED_ORIGINS` | **Sim** | `http://localhost:5173,...` | Lista separada por vírgula de origens autorizadas a chamar a API. |
| `PUBLIC_BASE_URL` | Não | *(auto)* | URL pública da API caso use fallback local de upload atrás de proxy. |
| `R2_ENDPOINT` | **Sim** | *(vazio)* | Endpoint S3 do Cloudflare R2 (`https://<account_id>.r2.cloudflarestorage.com`). |
| `R2_BUCKET` | **Sim** | *(vazio)* | Nome do bucket (`guinacar-produtos`). |
| `R2_ACCESS_KEY` | **Sim** | *(vazio)* | Access Key ID do token R2 (`Object Read & Write`). |
| `R2_SECRET_KEY` | **Sim** | *(vazio)* | Secret Access Key do token R2. |
| `R2_PUBLIC_URL` | **Sim** | *(vazio)* | URL pública CDN das imagens (`https://pub-....r2.dev` ou `https://cdn.guinacar.com.br`). |
| `R2_REGION` | Não | `auto` | Região S3 (`auto` para Cloudflare R2). |
| `MERCADOPAGO_ACCESS_TOKEN` | **Sim (ao vender)** | *(vazio = simulado)* | Access Token do Mercado Pago (`TEST-...` ou `APP_USR-...`). |
| `MERCADOPAGO_PUBLIC_KEY` | **Sim (ao vender)** | *(vazio)* | Public Key do Mercado Pago enviada ao SDK v2 no navegador. |
| `MERCADOPAGO_WEBHOOK_SECRET` | **Sim (ao vender)** | *(vazio)* | Assinatura secreta do webhook cadastrada no painel do Mercado Pago. |
| `MERCADOPAGO_NOTIFICATION_URL` | **Sim (ao vender)** | *(vazio)* | URL pública `https://<api>/api/webhooks/mercadopago`. |
| `ALLOW_SIMULATED_PAYMENT_CONFIRMATION` | **Sim (`false` em Prod)** | `true` | Quando `false`, bloqueia qualquer aprovação manual/simulada de pagamento. |
| `MELHORENVIO_TOKEN` | **Sim (ao vender)** | *(vazio = fallback)* | Token JWT gerado no Melhor Envio (Sandbox ou Produção). |
| `MELHORENVIO_SANDBOX` | **Sim** | `true` | `true` para Sandbox; `false` para Produção. |
| `MELHORENVIO_ORIGIN_CEP` | **Sim** | `06445060` | CEP de origem de despacho da GuinaCar (Barueri/SP). |
| `MELHORENVIO_USER_AGENT` | Recomendado | `GuinaCar Automotive (...)` | Identificação técnica com e-mail exigida pela API do Melhor Envio. |
| `MELHORENVIO_WEBHOOK_SECRET` | **Sim (ao vender)** | *(vazio)* | Chave secreta do webhook de rastreamento do Melhor Envio. |
| `MAIL_HOST` | **Sim (ao vender)** | `smtp.gmail.com` | Host SMTP (ex.: `smtp.resend.com`). |
| `MAIL_PORT` | **Sim (ao vender)** | `587` | Porta SMTP com STARTTLS. |
| `MAIL_USERNAME` | **Sim (ao vender)** | *(vazio = log apenas)* | Usuário SMTP (no Resend: `resend`). |
| `MAIL_PASSWORD` | **Sim (ao vender)** | *(vazio)* | Senha / API Key SMTP (no Resend: `re_...`). |
| `CONTACT_NOTIFY_EMAIL` | Não | `guinacarautomotive@guinacar.com.br` | E-mail da equipe que recebe cópia das mensagens de `/contato`. |

### 2.2 Frontend (Vercel → *Settings → Environment Variables*)

| Variável | Obrigatória? | Valor em Produção | Descrição |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | **Sim** | `https://guinacar-api.onrender.com` | URL base da API backend consumida em [api.js](file:///c:/Software%20Projects/guinacarautomotive/frontend/src/services/api.js). |

> **Atenção:** na Vercel, variáveis `VITE_*` são embutidas no bundle em **tempo de build**. Sempre que alterar `VITE_API_URL`, dispare um novo **Redeploy** na Vercel.
