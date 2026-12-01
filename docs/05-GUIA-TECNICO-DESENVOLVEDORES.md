# 05 — Guia Técnico para Desenvolvedores e Sustentadores

> **Público deste documento:** Desenvolvedores Java/React, DevOps e Equipe de Sustentação

---

## 1. Pré-requisitos e Setup Local

### Ferramentas necessárias
- **Java JDK 17+** (compilação alvo `release 17`)
- **Node.js 20+** e **npm**
- **Git**
- **PostgreSQL 16–18 local** *ou* acesso ao banco **Neon** via arquivo `.env`

### Rodando o Backend localmente
1. Clone o repositório:
   ```bash
   git clone https://github.com/leocostatmt/guinacarautomotive.git
   cd guinacarautomotive
   ```
2. *(Opcional — para apontar para o Neon/R2)* copie [.env.example](file:///c:/Software%20Projects/guinacarautomotive/.env.example) para `.env` na raiz e preencha `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` (e `R2_*` se quiser testar upload na nuvem). O Spring Boot lê o `.env` automaticamente via `spring.config.import=optional:file:.env[.properties]`.
3. Compile e execute:
   ```powershell
   .\mvnw.cmd clean compile
   .\mvnw.cmd spring-boot:run
   ```
   A API sobe em `http://localhost:8081` (teste rápido: `GET http://localhost:8081/api/health`).

### Rodando o Frontend localmente
```bash
cd frontend
npm install
npm run dev
```
O Vite sobe em `http://localhost:5174` apontando por padrão para `http://localhost:8081` (configurável via `frontend/.env` com `VITE_API_URL=...`).

### Comandos obrigatórios de validação antes de fazer `git push`
```powershell
.\mvnw.cmd clean compile
npm --prefix frontend run build
```

---

## 2. Estrutura do Projeto

```text
guinacarautomotive/
├── Dockerfile                  # Build multi-stage (Maven + Temurin 17 JRE) para Render/Railway
├── .dockerignore               # Exclui frontend/, target/, .env e uploads/ da imagem Docker
├── .env.example                # Modelo de variáveis de ambiente do backend
├── pom.xml                     # Dependências Spring Boot 4.1.0 + Java 17
├── docs/                       # Esta documentação completa
├── src/main/
│   ├── resources/
│   │   └── application.properties
│   └── java/guinacar/guinacarautomotive/
│       ├── GuinacarautomotiveApplication.java  # @SpringBootApplication, @EnableScheduling, @EnableAsync
│       ├── config/             # SecurityConfig, DataSeeder, WebConfig
│       ├── controller/         # 19 controllers REST (/api/**)
│       ├── dto/                # Contratos de entrada/saída (admin, auth, common, frete, pagamento, pedido, produto...)
│       ├── exception/          # GlobalExceptionHandler + exceções de domínio
│       ├── model/              # 19 entidades JPA + 6 enums
│       ├── repository/         # 12+ interfaces Spring Data JPA
│       ├── security/           # JwtService, JwtAuthenticationFilter, RateLimitFilter, UserDetailsImpl
│       └── service/            # 19 services + PedidoExpiracaoScheduler
└── frontend/
    ├── vercel.json             # Rewrite SPA /* -> /index.html (Vercel)
    ├── public/
    │   ├── _redirects          # Rewrite SPA (Cloudflare Pages / Netlify)
    │   └── images/             # Assets estáticos da marca e banners da Home
    ├── index.html              # Favicon + Meta tags SEO / Open Graph
    └── src/
        ├── App.jsx             # Mapa de todas as rotas públicas, privadas e /admin
        ├── components/         # Navbar, Footer, ProductCard, ScrollMotion, PrivateRoute, AdminRoute, AdminLayout
        ├── context/            # AuthContext, CartContext, FavoritesContext
        ├── data/               # Fallback local e metadados de categorias/marcas
        ├── pages/              # 20 páginas da loja + 6 páginas em pages/admin/
        ├── services/           # api.js (API_BASE_URL), productsApi.js, adminApi.js
        └── utils/              # formatCurrency.js
```

---

## 3. Arquitetura de Segurança

| Camada | Implementação | Arquivo |
| :--- | :--- | :--- |
| **Autenticação Stateless** | JWT assinado com HMAC-SHA256 (`Authorization: Bearer <token>`), validade padrão 24h | [JwtService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/security/JwtService.java) |
| **Hash de Senhas** | `BCryptPasswordEncoder` + política forte (mín. 8 chars, maiúscula, minúscula, número) | [SecurityConfig.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/config/SecurityConfig.java), [PasswordPolicyValidator.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/PasswordPolicyValidator.java) |
| **Autorização (RBAC)** | Regras por rota no `SecurityFilterChain` reforçadas por `@PreAuthorize` nos controllers (`USER`, `FUNCIONARIO`, `ADMIN`) | [SecurityConfig.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/config/SecurityConfig.java) |
| **Rate Limiting** | Janela deslizante em memória por IP (respeita `X-Forwarded-For`): 20 req/min em auth, 6 req/min em contato/newsletter → HTTP `429` | [RateLimitFilter.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/security/RateLimitFilter.java) |
| **Integridade Financeira** | Preço, promoção, cupom, desconto PIX e frete são **sempre recalculados no servidor**; baixa de estoque protegida por `@Version` (HTTP `409` em concorrência) | [PedidoService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/PedidoService.java) |
| **Webhooks Assinados** | Verificação HMAC-SHA256 (`x-signature` no Mercado Pago; `x-me-signature` no Melhor Envio) + reconsulta oficial na API do MP | [MercadoPagoService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/MercadoPagoService.java), [MelhorEnvioService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/MelhorEnvioService.java) |
| **Validação de CPF** | Verificação real dos 2 dígitos verificadores no cadastro | [CpfValidator.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/CpfValidator.java) |

---

## 4. Catálogo Completo de Endpoints REST

### 4.1 Rotas Públicas (sem autenticação)
| Método | Endpoint | Descrição |
| :---: | :--- | :--- |
| `GET` | `/api/health` | Healthcheck da aplicação (`{"status":"UP"}`) |
| `GET` | `/api/produtos` | Lista paginada de produtos ativos com promoções aplicadas |
| `GET` | `/api/produtos/{slug}` | Detalhe completo do produto (galeria, specs, compatibilidades, peso/dimensões) |
| `GET` | `/api/veiculos/montadoras` | Lista pública de todas as montadoras e modelos do banco |
| `POST` | `/api/frete/cotar` | Cotação de frete por CEP + itens (Melhor Envio / fallback + Retirada) |
| `POST` | `/api/cupons/validar` | Valida código de cupom e retorna desconto calculado para o subtotal |
| `GET` | `/api/pagamentos/config` | Configuração pública de pagamento (`gateway`, `publicKey`, `mercadoPagoAtivo`, `allowSimulatedConfirmation`) |
| `POST` | `/api/contato` | Salva mensagem de contato no banco e notifica equipe por e-mail |
| `POST` | `/api/newsletter` | Inscreve e-mail na newsletter (idempotente) |
| `POST` | `/api/auth/cadastro` | Cria nova conta de cliente (`USER`) |
| `POST` | `/api/auth/login` | Autentica e retorna `{ token, tipo, usuario }` |
| `POST` | `/api/auth/recuperar-senha` | Gera token de 30 min e envia e-mail de redefinição |
| `POST` | `/api/auth/redefinir-senha` | Aplica nova senha a partir do token de recuperação |

### 4.2 Webhooks (chamados por provedores externos — protegidos por HMAC)
| Método | Endpoint | Origem |
| :---: | :--- | :--- |
| `POST` | `/api/webhooks/mercadopago` | Notificações de pagamento do Mercado Pago (`x-signature`) |
| `POST` | `/api/webhooks/melhorenvio` | Eventos de rastreamento do Melhor Envio (`x-me-signature`) |

### 4.3 Rotas do Cliente Autenticado (`USER`, `FUNCIONARIO` ou `ADMIN`)
| Método | Endpoint | Descrição |
| :---: | :--- | :--- |
| `GET` | `/api/auth/me` | Dados do usuário autenticado |
| `PUT` | `/api/conta/perfil` | Atualiza nome e telefone |
| `PUT` | `/api/conta/senha` | Altera senha validando a senha atual |
| `GET/POST/PUT/PATCH/DELETE` | `/api/conta/enderecos[/{id}[/principal]]` | CRUD completo de endereços do cliente |
| `GET/PUT/DELETE` | `/api/carrinho` | Leitura, sincronização e limpeza do carrinho salvo no banco |
| `GET/POST/DELETE` | `/api/favoritos[/{produtoSlug}]` | Lista, adiciona e remove favoritos |
| `POST` | `/api/pedidos` | Cria pedido (recalcula tudo no servidor, baixa estoque e cria cobrança) |
| `GET` | `/api/pedidos` | Lista pedidos do cliente autenticado |
| `GET` | `/api/pedidos/{id}` | Consulta pedido específico do cliente (usado no polling de PIX) |
| `POST` | `/api/pedidos/{id}/confirmar-pagamento` | Confirmação simulada *(bloqueada automaticamente quando Mercado Pago está ativo ou `ALLOW_SIMULATED_PAYMENT_CONFIRMATION=false`)* |
| `PATCH` | `/api/pedidos/{id}/cancelar` | Cancela pedido antes do envio (devolve estoque, cupom e solicita estorno MP) |

### 4.4 Rotas da Central do Vendedor (`/api/admin/**`)
| Escopo | Método | Endpoint | Permissão |
| :--- | :---: | :--- | :--- |
| **Dashboard & Relatórios** | `GET` | `/api/admin/dashboard` | `ADMIN` |
| **Dashboard & Relatórios** | `GET` | `/api/admin/relatorios/vendas` | `ADMIN` |
| **Pedidos** | `GET` | `/api/admin/pedidos` (`somenteEnvios`, `status`, `busca`, `page`, `size`) | `ADMIN`, `FUNCIONARIO` |
| **Pedidos** | `PATCH` | `/api/admin/pedidos/{id}/status` | `ADMIN`, `FUNCIONARIO` |
| **Pedidos** | `POST` | `/api/admin/pedidos/{id}/despachar` | `ADMIN`, `FUNCIONARIO` |
| **Produtos & Catálogo** | `GET/POST/PUT` | `/api/admin/produtos[/{id}]` | `ADMIN`, `FUNCIONARIO` |
| **Produtos & Catálogo** | `PATCH` | `/api/admin/produtos/{id}/status`, `/api/admin/produtos/{id}/estoque` | `ADMIN`, `FUNCIONARIO` |
| **Produtos & Catálogo** | `DELETE` | `/api/admin/produtos/{id}` | `ADMIN` |
| **Uploads (R2)** | `POST` | `/api/admin/uploads/produtos` (`multipart/form-data`, campo `files`) | `ADMIN`, `FUNCIONARIO` |
| **Veículos & Opções** | `GET/POST` | `/api/admin/categorias`, `/api/admin/montadoras[/{id}/modelos]`, `/api/admin/aplicacoes/opcoes` | `ADMIN`, `FUNCIONARIO` |
| **Promoções** | `GET/POST/PUT/PATCH/DELETE` | `/api/admin/promocoes[/{id}[/status]]` | `ADMIN` |
| **Cupons** | `GET/POST/PUT/PATCH/DELETE` | `/api/admin/cupons[/{id}[/status]]` | `ADMIN` |
| **Usuários & Equipe** | `GET/POST/PUT/PATCH/DELETE` | `/api/admin/usuarios[/{id}[/status]]` | `ADMIN` |

---

## 5. Convenções Técnicas & Cuidados Conhecidos (Evite Retrabalho!)

1. **Spring Boot 4.1.0 + Jackson 3:** o projeto usa Jackson 3 (`tools.jackson.*`). Prefira `RestClient` + `ParameterizedTypeReference<Map<String, Object>>` (ou `JsonParserFactory`) para chamadas HTTP externas, sem misturar `com.fasterxml.jackson`.
2. **Java 17 `Locale`:** `Locale.of("pt", "BR")` só existe no Java 19+. Use sempre `Locale.forLanguageTag("pt-BR")`.
3. **Nunca versionar `frontend/node_modules/` ou `.env`:** commits de `node_modules` feitos no Windows quebram a permissão `+x` do Vite no Linux da Vercel (`exit 126`). O [.gitignore](file:///c:/Software%20Projects/guinacarautomotive/.gitignore) já protege ambos.
4. **Inputs controlados no React:** nunca use `.toUpperCase()` dentro de `onChange` (causa salto do cursor). Use `style={{ textTransform: 'uppercase' }}` e normalize no `onBlur`/`onSubmit`.
5. **Responsividade CSS:** use `minmax(0, 1fr)` em grids e `min-width: 0` em inputs dentro de flex containers para evitar estouro horizontal no celular.
6. **Spring DevTools + `mvnw clean`:** se executar `mvnw clean` enquanto o Spring Boot estiver rodando na IDE, clique em **Restart** na IDE para evitar reload inconsistente do classloader.

---

## 6. Troubleshooting Rápido (Problemas Comuns)

| Sintoma | Causa Provável | Solução |
| :--- | :--- | :--- |
| Primeira requisição no site demora ~30–50s | Render no plano **Free** hiberna após 15 min sem uso | Aguardar acordar (em testes) ou migrar o Render para **Starter** (US\$ 7/mês) em produção. |
| Erro de CORS no console do navegador | Domínio novo (ex.: `guinacar.com.br`) não está listado em `CORS_ALLOWED_ORIGINS` | Adicionar o domínio (separado por vírgula, sem barra final) em `CORS_ALLOWED_ORIGINS` no Render e reiniciar. |
| Erro `404` ao dar `F5` em `/produto/...` ou `/admin` | Rewrite SPA ausente no servidor estático | Manter [frontend/vercel.json](file:///c:/Software%20Projects/guinacarautomotive/frontend/vercel.json) e [frontend/public/_redirects](file:///c:/Software%20Projects/guinacarautomotive/frontend/public/_redirects). |
| Fotos somem após deploy no Render | Variáveis `R2_*` vazias (caiu no fallback de disco local) | Confirmar `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY`, `R2_SECRET_KEY` e `R2_PUBLIC_URL` no Render. |
| Erro `PSQLException` ao conectar no Neon | Senha incorreta ou uso de `channel_binding=require` na URL JDBC | Usar `?sslmode=require&prepareThreshold=0` na `DB_URL` e validar `DB_PASSWORD`. |
| HTTP `429 Too Many Requests` no login | `RateLimitFilter` atingiu 20 tentativas/min pelo mesmo IP | Aguardar 60 segundos; é proteção ativa contra força bruta. |
| Pagamento PIX aprovado no Mercado Pago mas pedido segue pendente | Webhook não configurado, URL sem HTTPS, ou `MERCADOPAGO_WEBHOOK_SECRET` divergente | Conferir URL `https://<api>/api/webhooks/mercadopago` no painel MP + logs em *Render → Logs*. |
