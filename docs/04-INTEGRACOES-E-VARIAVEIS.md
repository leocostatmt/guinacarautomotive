# 04 — Integrações Externas e Variáveis de Ambiente

> **Público deste documento:** Desenvolvedores, Sustentadores e Donos da GuinaCar

O sistema foi desenhado para operar com **fallback inteligente local** sem alterar código: basta preencher as variáveis de ambiente no painel do **Render** (e na **Vercel** para o frontend) e reiniciar o serviço.

---

## 1. Mapa de Integrações

### 1.1 Mercado Pago — Checkout Online & PIX Dinâmico no PDV (`MercadoPagoService.java`)
- **E-commerce:** PIX (QR Code real + Copia e Cola), Cartão de Crédito (tokenização SDK v2 PCI-DSS no navegador), Boleto Registrado, estorno automático e webhook HMAC-SHA256 (`POST /api/webhooks/mercadopago`).
- **PDV de Balcão:** geração de PIX dinâmico com QR Code na tela do caixa (`POST /api/pdv/pix/gerar` + polling `GET /api/pdv/pix/{paymentId}/status`).

### 1.2 Melhor Envio — Cotação Multi-Transportadoras e Rastreamento (`MelhorEnvioService.java`)
- Cotação real por peso/dimensões em cm de cada produto + frete grátis acima de R\$ 300,00 + opção **Retirar na Loja (Barueri/SP — grátis)**.
- Webhook assinado (`POST /api/webhooks/melhorenvio`) atualizando `ENVIADO` e `ENTREGUE`.

### 1.3 Cloudflare R2 — CDN de Fotos (`CloudStorageService.java`)
- **Status:** **ATIVO EM PRODUÇÃO**. Upload via **AWS SigV4** nativo para o bucket `guinacar-produtos` (fallback local em `uploads/produtos/`).

### 1.4 Emissão Fiscal SEFAZ-SP — Focus NFe & Modo Simulado (`NotaFiscalService.java` + `FiscalValidationService.java`)
- **Pré-Validação Antifalhas:** ativa em **todos os modos** (`SIMULADO`, `HOMOLOGACAO` e `PRODUCAO`), impedindo envio com NCM, CEST, CFOP, CSOSN, Origem, CPF/CNPJ ou endereço inválidos.
- **Modo Simulado (padrão — R\$ 0,00):** gera chave de 44 dígitos válida, salva XML SEFAZ 4.00 no PostgreSQL e permite testar todo o fluxo sem custo.
- **Modo Real SEFAZ-SP (`FISCAL_PROVIDER=FOCUS_NFE`):** transmite NFC-e (Modelo 65), NF-e (Modelo 55), Consulta, Cancelamento e Inutilização de Numeração via Focus NFe v2 e baixa/salva o XML oficial no PostgreSQL.
- Consulte o [Doc 08 — Módulo Fiscal & Monitoramento SEFAZ](./08-MODULO-FISCAL-E-MONITORAMENTO-SEFAZ.md) para detalhes completos.

### 1.5 Google Gemini IA — Preenchimento Inteligente de Produtos (`ProdutoAssistenteService.java`)
- **Finalidade:** ao digitar nome/OEM/EAN de uma peça (ou clicar em *Preencher Aplicações com IA*), consulta a **Google Gemini API (Free Tier)** com **Google Search Grounding** e descoberta dinâmica de modelos ativos via `GET /v1beta/models` (filtrando partes `thought: true` do Gemini 2.5) para sugerir **NCM, CEST, CFOP, CSOSN, especificações técnicas, descrição e aplicações veiculares**.
- **Fallback R\$ 0,00:** se `GEMINI_API_KEY` estiver vazia ou a cota gratuita por minuto for atingida, aciona automaticamente o **Motor Inteligente Local de Autopeças**.

### 1.6 E-mails Transacionais & Clube GuinaCar (`EmailService.java`)
- Envio assíncrono (`CompletableFuture.runAsync`) para recuperação de senha, criação/aprovação/envio/entrega/cancelamento de pedidos, formulário de contato e **disparo de campanhas exclusivas do Clube GuinaCar** para clientes cadastrados ativos.

### 1.7 ViaCEP — Autocompletar Endereço
- Consulta gratuita direta pelo navegador (`https://viacep.com.br/ws/{cep}/json/`).

---

## 2. Referência Completa de Variáveis de Ambiente

### 2.1 Backend (Render → *Environment* ou `.env` local)

| Variável | Obrigatória em Prod? | Valor Padrão (Dev) | Descrição |
| :--- | :---: | :--- | :--- |
| `PORT` | Automática no Render | `8081` | Porta HTTP do Tomcat. |
| `TZ` | Recomendado | `America/Sao_Paulo` | Fuso horário oficial de Brasília no container Docker. |
| `DB_URL` | **Sim** | `jdbc:postgresql://localhost:5432/guinacarautomotive` | URL JDBC do Neon com `?sslmode=require&prepareThreshold=0`. |
| `DB_USERNAME` | **Sim** | `postgres` | Usuário PostgreSQL (`guinacarautomotive_owner`). |
| `DB_PASSWORD` | **Sim** | `root` | Senha PostgreSQL no Neon. |
| `DB_POOL_MAX` | Não | `5` | Máximo de conexões simultâneas no HikariCP. |
| `JPA_DDL_AUTO` | Recomendado | `update` | `update` na evolução do schema; `validate` após estabilizar. |
| `JPA_SHOW_SQL` | Não | `false` | Deixar `false` em produção. |
| `JWT_SECRET` | **Sim** | *(fallback dev)* | Chave secreta HMAC-SHA256 (mín. 64 caracteres). |
| `JWT_EXPIRATION_MS` | Não | `86400000` | Validade do JWT em ms (24h). |
| `ADMIN_INITIAL_EMAIL` | Não | `admin@guinacar.com.br` | E-mail do Admin criado no primeiro boot. |
| `ADMIN_INITIAL_PASSWORD` | **Trocar em Prod** | `Admin@123` | Senha inicial do Admin (alterar imediatamente). |
| `FRONTEND_URL` | **Sim** | `http://localhost:5175` | URL pública do site (links de e-mail). |
| `CORS_ALLOWED_ORIGINS` | **Sim** | `http://localhost:5173,...` | Origens permitidas separadas por vírgula. |
| `R2_ENDPOINT` / `R2_BUCKET` / `R2_ACCESS_KEY` / `R2_SECRET_KEY` / `R2_PUBLIC_URL` | **Sim** | *(vazio)* | Credenciais e CDN pública do Cloudflare R2. |
| `MERCADOPAGO_ACCESS_TOKEN` / `PUBLIC_KEY` / `WEBHOOK_SECRET` / `NOTIFICATION_URL` | **Sim (ao vender)** | *(vazio = simulado)* | Credenciais Checkout Transparente e PIX PDV. |
| `ALLOW_SIMULATED_PAYMENT_CONFIRMATION` | **`false` em Prod** | `true` | Bloqueia aprovação simulada de pagamento online. |
| `MELHORENVIO_TOKEN` / `SANDBOX` / `ORIGIN_CEP` / `USER_AGENT` / `WEBHOOK_SECRET` | **Sim (ao vender)** | *(fallback CEP)* | Integração de frete e rastreamento automático. |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_USERNAME` / `MAIL_PASSWORD` / `CONTACT_NOTIFY_EMAIL` | **Sim (ao vender)** | *(log apenas)* | SMTP (Resend recomendado) para e-mails e Clube GuinaCar. |
| `FISCAL_PROVIDER` | Opcional | `SIMULADO` | `SIMULADO` (sem envio SEFAZ) ou `FOCUS_NFE` (transmissão real SEFAZ-SP). |
| `FOCUS_NFE_TOKEN` | Se `FOCUS_NFE` | *(vazio)* | Token de autenticação da conta Focus NFe. |
| `FOCUS_NFE_AMBIENTE` | Se `FOCUS_NFE` | `homologacao` | `homologacao` (testes) ou `producao` (validade jurídica). |
| `FISCAL_EMITENTE_CNPJ` | Recomendado | `24642205000139` | CNPJ da empresa emitente (14 dígitos válidos). |
| `FISCAL_EMITENTE_UF` | Recomendado | `SP` | Sigla UF do emitente (usada no cálculo de CFOP interno/interestadual). |
| `FISCAL_EMITENTE_CRT` | Recomendado | `1` | Código de Regime Tributário (`1` = Simples Nacional). |
| `GEMINI_API_KEY` | Opcional (Grátis) | *(vazio = Motor Local)* | Chave gratuita do Google AI Studio (`aistudio.google.com`) para IA no cadastro de produtos. |
| `GEMINI_MODEL` | Opcional | `gemini-2.5-flash` | Modelo preferencial (com descoberta dinâmica automática de fallback). |

### 2.2 Frontend (Vercel → *Settings → Environment Variables*)

| Variável | Obrigatória? | Valor em Produção | Descrição |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | **Sim** | `https://guinacar-api.onrender.com` | URL base da API backend consumida em [api.js](file:///c:/Software%20Projects/guinacarautomotive/frontend/src/services/api.js). |

> **Atenção:** variáveis `VITE_*` são embutidas em tempo de build. Após alterar `VITE_API_URL`, dispare um novo **Redeploy** na Vercel.
