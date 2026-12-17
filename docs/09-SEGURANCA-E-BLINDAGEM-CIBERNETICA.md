# 09 — Segurança Cibernética, Auditoria & Blindagem do Sistema

Este documento registra a auditoria de cibersegurança e todas as camadas defensivas implementadas no **Backend (Spring Boot)**, **Frontend (React + Vercel)** e **PDV Desktop (Electron `.exe`)** para proteger dados pessoais de **clientes, fornecedores, funcionários** e registros financeiros/fiscais da **GuinaCar Autopeças** (em conformidade com OWASP Top 10 e LGPD).

---

## 1. Matriz de Vulnerabilidades Identificadas e Corrigidas

| Severidade | Camada | Risco Identificado na Auditoria | Blindagem Aplicada |
| :---: | :--- | :--- | :--- |
| **CRÍTICA** | Backend (`JwtAuthenticationFilter`) | Conta desativada (`ativo = false`, ex.: funcionário demitido) continuava autenticando enquanto o JWT antigo (24h) não expirasse. | Validação estrita de `isEnabled()`, `isAccountNonLocked()`, `isAccountNonExpired()` e `isCredentialsNonExpired()` em toda requisição + limpeza imediata do `SecurityContext`. Bloqueio também aplicado na recuperação/redefinição de senha (`AuthService`). |
| **ALTA** | Backend (`PdvController` / `PdvService`) | `GET /api/pdv/auditoria` estava acessível a `FUNCIONARIO`; `GET /api/pdv/vendas/{id}`, `GET /api/pdv/caixa/{sessaoId}/vendas` e `POST /api/pdv/vendas/{id}/devolucao` não validavam propriedade da sessão/canal (`BALCAO`), permitindo acesso cruzado (IDOR) a pedidos online ou caixas de outros operadores. | `/api/pdv/auditoria`, `/api/pdv/relatorio-diario` e `/api/pdv/rotina/consistencia` bloqueados estritamente para `ROLE_ADMIN` no `SecurityFilterChain` e via `@PreAuthorize`. Validação de propriedade de sessão/vendedor e restrição exclusiva a `CanalVenda.BALCAO` para operadores não-admin. |
| **ALTA** | Backend (`AdminUploadController` / `CloudStorageService`) | Upload de fotos validava apenas o header HTTP `Content-Type` (forjável) sem checar bytes reais do arquivo; sem teto de arquivos por requisição; headers `X-Forwarded-Proto`/`Host` usados sem validação. | Criado `ImageMagicBytesValidator` para validar assinatura binária real (**JPEG, PNG, GIF, WEBP**), bloqueando HTML/SVG/JS disfarçados; teto de 10 imagens/requisição; validação canônica contra Path Traversal (`destino.startsWith(pastaDestino)`); sanitização de `X-Forwarded-Proto`/`Host`. |
| **ALTA** | Backend (`SpreadsheetExporter`) | Exportações CSV e XLSX de clientes, fornecedores, funcionários e vendas não neutralizavam **Formula Injection** (`=`, `+`, `-`, `@`, `\t`, `\r`) em campos de texto. | Implementado `SpreadsheetExporter.neutralizarFormula(...)` para prefixar células de texto e cabeçalhos suspeitos com apóstrofo simples (`'`) em CSV e XLSX, preservando números reais intactos (`CURRENCY`, `DECIMAL`, `INTEGER`). |
| **ALTA** | Frontend (`vercel.json`) & Backend (`SecurityConfig`) | Ausência de cabeçalhos HTTP defensivos (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`). | Adicionados cabeçalhos completos no `SecurityConfig` (API) e no `frontend/vercel.json` (SPA + CSP compatível com Mercado Pago, ViaCEP, R2 e Google Fonts). |
| **ALTA** | Desktop (`pdv-desktop/main.cjs`) | `sandbox: false` na janela principal; ausência de trava `will-navigate`; handlers IPC aceitavam chamadas sem validar origem; `saveConfig` aceitava qualquer URL; HTML de impressão térmica não filtrava tags perigosas. | Ativado `sandbox: true` + `webSecurity: true`; trava `will-navigate` restrita às origens oficiais; validação `assertTrustedIpcSender` em todos os canais IPC; whitelist estrita em `saveConfig`/`ALLOWED_PDV_URLS`; sanitização de HTML (`sanitizePrintHtml`) e bloqueio de navegação na janela de impressão. |
| **MÉDIA** | Backend (`RateLimitFilter`) | Mapa de rate-limit em memória sem teto/expiração (risco de Memory DoS por IPs aleatórios); rotas críticas (`/api/pdv/autorizar-gerente`, `/api/cupons/validar`, `/api/frete/cotar`) sem rate-limit dedicado. | Limpeza automática + teto `MAX_BUCKETS = 10_000`; limites dedicados por rota (login: 10/min, gerente PDV: 6/min, cupons: 20/min, frete: 30/min, contato: 6/min); resposta HTTP `429` com header `Retry-After: 60`. |
| **MÉDIA** | Backend (`MercadoPagoService` / `MelhorEnvioService`) | Comparação de assinaturas HMAC com `.equals()` / `.equalsIgnoreCase()` (sujeita a *timing attack*) e falta de validação de formato em `dataId` antes de compor URI `/v1/payments/{id}`. | Comparação em tempo constante via `MessageDigest.isEqual(...)`; validação regex `^[a-zA-Z0-9_-]{1,64}$` para `dataId`/`paymentId`; alerta de segurança no log se token de produção estiver ativo sem `WEBHOOK_SECRET`. |
| **MÉDIA** | Backend (`AuthService` / `JwtService` / `PdvService`) | E-mails sem normalização case-insensitive no cadastro/login; token de recuperação via `UUID`; mensagens distintas em `validarCredenciaisGerente` permitindo enumeração de e-mails ADMIN. | Normalização `trim().toLowerCase()` + consultas `IgnoreCase`; token de recuperação com `SecureRandom` (256 bits Base64URL); validação de chave JWT mínima (256 bits) + `issuer`/`jti`; mensagem única uniforme na validação de gerente. |
| **MÉDIA** | Backend (`NfeImportService` / `GlobalExceptionHandler` / `application.properties`) | Exceção crua de parser SAX retornada na mensagem ao cliente; sem limite explícito de tamanho de XML; flags `server.error.include-*` implícitas. | Limite de 5 MB para XML; `ACCESS_EXTERNAL_DTD=""` e `ACCESS_EXTERNAL_SCHEMA=""` somados ao bloqueio de `DOCTYPE`/XXE; mensagem genérica segura; tratamento explícito de JSON malformado (400) e arquivo grande (413); `server.error.include-stacktrace=never` / `include-message=never` / `include-exception=false`. |
| **MÉDIA** | Frontend (`pdvReceipt.js`, `Checkout.jsx`) | `escapeHtml` não escapava aspas simples (`'`) e omitia escape em datas/labels; janela de impressão mantinha referência `window.opener`; `boletoUrl` sem validação de protocolo. | Criado `safeExternalUrl()` (`https:`/`http:` apenas); `escapeHtml` completo + escape em todos os campos de recibo/fechamento/Redução Z; `win.opener = null` na janela de impressão. |

---

## 2. Proteção de Dados Sensíveis (LGPD)

- **Senhas:** armazenadas exclusivamente como hash **BCrypt** (`BCryptPasswordEncoder`) com política de complexidade (`PasswordPolicyValidator`). Nenhuma senha em texto puro é logada ou retornada em DTOs.
- **Isolamento de Dados de Clientes:** todos os endpoints de conta (`/api/conta/**`, `/api/pedidos/**`, `/api/notificacoes/**`, `/api/favoritos/**`, `/api/carrinho/**`) extraem o dono do recurso a partir do `@AuthenticationPrincipal` (JWT validado no servidor), bloqueando acesso cruzado (IDOR).
- **Segregação de Funções (RBAC):**
  - `USER`: apenas dados próprios e catálogo público.
  - `FUNCIONARIO`: operação de PDV de balcão (restrito às próprias sessões de caixa), consulta/edição operacional de pedidos/estoque e emissão/consulta de notas fiscais — **sem acesso** a dashboard financeiro, exportações de planilhas, gestão de funcionários/clientes, cancelamento/inutilização fiscal ou logs de auditoria.
  - `ADMIN`: controle total da Central Admin, auditorias, exportações e configurações críticas.
- **Anti-Cache em API:** o Spring Security aplica `Cache-Control: no-store` nas respostas da API, impedindo que navegadores em computadores compartilhados da loja armazenem dados de clientes e vendas em cache local.

---

## 3. Testes Automatizados de Segurança

A suíte `src/test/java/guinacar/guinacarautomotive/security/SecurityHardeningTest.java` valida continuamente:
1. Bloqueio imediato de JWT de conta desativada (`ativo = false`);
2. Autenticação válida para conta ativa e rejeição de segredo JWT abaixo de 256 bits;
3. Bloqueio HTTP `429` com header `Retry-After` sob tentativas repetidas em `/api/pdv/autorizar-gerente`;
4. Neutralização de Formula Injection em planilhas CSV e XLSX preservando valores numéricos;
5. Detecção de magic bytes reais (JPEG/PNG/WEBP/GIF) e rejeição de HTML/SVG disfarçados;
6. Bloqueio de XML com `<!DOCTYPE>` / entidade externa (XXE) sem vazamento de exceções SAX.

Execute localmente com:
```bash
./mvnw test -Dtest=SecurityHardeningTest,FiscalValidationServiceTest,NotaFiscalServiceTest
```

---

## 4. Checklist de Segurança em Produção (Render + Vercel + Neon)

1. **`JWT_SECRET` (Render):** garantir chave aleatória de no mínimo 64 caracteres (nunca deixar o valor padrão de desenvolvimento).
2. **`ADMIN_INITIAL_PASSWORD` (Render) / Senha do Admin:** alterar a senha inicial padrão imediatamente após o primeiro login.
3. **`ALLOW_SIMULATED_PAYMENT_CONFIRMATION=false` (Render):** desativar confirmação simulada assim que o `MERCADOPAGO_ACCESS_TOKEN` de produção estiver ativo.
4. **`MERCADOPAGO_WEBHOOK_SECRET` e `MELHORENVIO_WEBHOOK_SECRET` (Render):** sempre preencher junto aos tokens de produção para ativar validação HMAC-SHA256.
5. **`CORS_ALLOWED_ORIGINS` (Render):** manter estritamente `https://guinacarautomotive.vercel.app` (e domínios próprios futuros, nunca `*`).
6. **Contas de Funcionários:** ao desligar um funcionário, desativar imediatamente em **Central Admin > Funcionários** — o acesso ao PDV e à API é revogado instantaneamente na próxima requisição.
7. **Estações Windows da Loja:** utilizar usuários individuais para cada operador (nunca compartilhar senha do `ADMIN` no balcão), manter o Windows atualizado e ativar bloqueio automático de tela por inatividade.
