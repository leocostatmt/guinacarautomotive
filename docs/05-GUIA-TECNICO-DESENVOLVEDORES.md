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
```powershell
git clone https://github.com/leocostatmt/guinacarautomotive.git
cd guinacarautomotive
# Opcional: copie .env.example para .env com DB_*, R2_*, GEMINI_API_KEY, FISCAL_*
.\mvnw.cmd clean compile
.\mvnw.cmd spring-boot:run
# API em http://localhost:8081 (GET /api/health)
```

### Rodando o Frontend localmente
```bash
cd frontend
npm install
npm run dev
# Vite em http://localhost:5174 (aponta para VITE_API_URL ou http://localhost:8081)
```

### Validação obrigatória antes de `git push`
```powershell
.\mvnw.cmd clean compile
.\mvnw.cmd test "-Dtest=FiscalValidationServiceTest,NotaFiscalServiceTest"
npm --prefix frontend run build
```

---

## 2. Estrutura Atual do Projeto (Monorepo)

```text
guinacarautomotive/
├── Dockerfile                  # Build multi-stage (Maven + Temurin 17 JRE · TZ=America/Sao_Paulo)
├── .env.example                # Modelo de variáveis de ambiente do backend
├── pom.xml                     # Spring Boot 4.1.0 + Java 17 + JUnit 5/Mockito
├── docs/                       # Documentação oficial completa (01 a 08)
├── pdv-desktop/                # Aplicativo Desktop Windows (.exe Electron p/ PDV 1 / PDV 2)
├── src/
│   ├── main/resources/
│   │   └── application.properties
│   ├── main/java/guinacar/guinacarautomotive/
│   │   ├── GuinacarautomotiveApplication.java  # TimeZone.setDefault(America/Sao_Paulo), @EnableScheduling, @EnableAsync
│   │   ├── config/             # SecurityConfig, DataSeeder, WebConfig
│   │   ├── controller/         # 24 controllers REST (/api/**, /api/admin/**, /api/pdv/**)
│   │   ├── dto/                # Contratos (admin, auth, common, fiscal, fornecedor, frete, pagamento, pdv, pedido, produto...)
│   │   ├── exception/          # GlobalExceptionHandler + exceções de domínio
│   │   ├── model/              # 32 tabelas JPA (E-commerce, PDV Multi-Terminal, Fornecedores, Fiscal/XML)
│   │   ├── repository/         # Repositories Spring Data JPA + JpaSpecificationExecutor
│   │   ├── security/           # JwtService, JwtAuthenticationFilter, RateLimitFilter, UserDetailsImpl
│   │   ├── service/            # Services: PdvService, NotaFiscalService, FiscalValidationService, ProdutoService,
│   │   │                       # ProdutoAssistenteService (Gemini IA), NfeXmlImportService, AdminExportService,
│   │   │                       # AdminDashboardService, AdminPedidoService, FornecedorService, PromocaoService, etc.
│   │   └── util/               # SpreadsheetExporter (.xlsx/.csv nativo sem POI)
│   └── test/java/guinacar/guinacarautomotive/
│       └── service/            # FiscalValidationServiceTest (7 testes) + NotaFiscalServiceTest (6 testes)
└── frontend/
    ├── vercel.json             # Rewrite SPA /* -> /index.html
    └── src/
        ├── App.jsx             # Rotas públicas, cliente, /pdv e /admin/**
        ├── components/         # Navbar, Footer, AdminLayout (Menu ERP Expansível + Breadcrumb),
        │                       # LiveClock (Brasília em tempo real), AdminExportButtons, PrivateRoute, AdminRoute
        ├── context/            # AuthContext, CartContext, FavoritesContext
        ├── pages/
        │   ├── pdv/            # PdvTerminal.jsx + PdvTerminal.css (5 etapas, PDV 1/2, Scanner [F3])
        │   └── admin/          # AdminDashboard, AdminPdvAudit, AdminOrders, AdminProducts, AdminSuppliers,
        │                       # AdminPromotions, AdminUsers, AdminNotasFiscais (Monitor Tempo Real), AdminReports
        ├── services/           # api.js, productsApi.js, adminApi.js (adminFetch, adminDownload, adminUploadFile)
        └── utils/              # formatCurrency.js, pdvReceipt.js (80mm + Redução Z), pdvSound.js (Bip varejo)
```

---

## 3. Arquitetura de Segurança

| Camada | Implementação | Arquivo |
| :--- | :--- | :--- |
| **Autenticação Stateless** | JWT HMAC-SHA256 (`Authorization: Bearer <token>`, validade 24h) | [JwtService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/security/JwtService.java) |
| **Hash & Política de Senha** | `BCryptPasswordEncoder` + mínimo 8 caracteres com maiúscula, minúscula e número | [SecurityConfig.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/config/SecurityConfig.java) |
| **RBAC Granular** | `@PreAuthorize` por rota (`USER`, `FUNCIONARIO`, `ADMIN`) + override de gerente no PDV (`/api/pdv/autorizar-gerente`) | Controllers + [PdvService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/PdvService.java) |
| **Rate Limiting** | Janela deslizante por IP (`X-Forwarded-For`): 20 req/min em auth, 6 req/min em contato/newsletter → HTTP `429` | [RateLimitFilter.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/security/RateLimitFilter.java) |
| **Integridade Financeira & Estoque** | Recálculo exclusivo no servidor + bloqueio otimista `@Version` em `Produto` | [PedidoService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/PedidoService.java), [PdvService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/PdvService.java) |
| **Integridade Fiscal** | Validação preventiva de NCM, CEST, CFOP, CSOSN, Origem, CPF/CNPJ e CEP antes do cadastro e da SEFAZ | [FiscalValidationService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/FiscalValidationService.java) |
| **Webhooks Assinados** | Validação HMAC-SHA256 (`x-signature` MP e `x-me-signature` Melhor Envio) | [MercadoPagoService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/MercadoPagoService.java) |

---

## 4. Catálogo Resumido de Endpoints REST

### 4.1 Loja Pública, Autenticação, Cliente & Webhooks
- `GET /api/health` · `GET /api/produtos[/{slug}]` · `GET /api/veiculos/montadoras`
- `POST /api/frete/cotar` · `POST /api/cupons/validar` · `GET /api/pagamentos/config`
- `POST /api/auth/{cadastro|login|recuperar-senha|redefinir-senha}` · `GET /api/auth/me`
- `PUT /api/conta/{perfil|senha}` · `POST/DELETE /api/conta/foto` (avatar de perfil JPG/PNG/WEBP ≤ 5 MB validado com magic bytes) · `CRUD /api/conta/enderecos` · `GET/PUT/DELETE /api/carrinho` · `GET/POST/DELETE /api/favoritos`
- `GET/POST /api/chat/contexto/{PEDIDO|ORDEM_SERVICO}/{id}[/mensagens]` · `GET/POST /api/chat/conversas/{id}[/mensagens]` · `GET /api/chat/{minhas-conversas|nao-lidas}` · `POST /api/chat/upload-anexo`
- `GET/POST /api/pedidos[/{id}]` · `PATCH /api/pedidos/{id}/cancelar` · `POST /api/pedidos/{id}/devolucao`
- `GET/PATCH /api/notificacoes/**` · `POST /api/webhooks/{mercadopago|melhorenvio}`

### 4.2 Módulo PDV de Balcão (`/api/pdv/**` — `ADMIN` e `FUNCIONARIO`)
- **Rotina Oficial por Terminal (`PDV-01` / `PDV-02`):** `GET /api/pdv/rotina/terminais`, `GET /api/pdv/rotina/hoje`, `POST /api/pdv/rotina/abrir-dia`, `POST /api/pdv/rotina/reduzir-dia`, `GET /api/pdv/rotina/consistencia` (`ADMIN`)
- **Caixa & Turnos:** `GET /api/pdv/caixa/atual`, `POST /api/pdv/caixa/{abrir|movimentacoes|fechar}`, `GET /api/pdv/caixa/historico` (filtros: `terminal`, `dataInicio`, `dataFim`, `status`), `GET /api/pdv/caixa/{sessaoId}/vendas`
- **Produtos, Scanner & Estoque:** `GET /api/pdv/produtos/{buscar|consultar|{produtoId}}`, `GET /api/pdv/estoque/consultar`, `PATCH /api/pdv/estoque/{produtoId}/{ajustar|status}`
- **Vendas, PIX, Orçamentos & Retiradas:** `POST /api/pdv/vendas`, `GET /api/pdv/vendas/{sessao|{id}}`, `POST /api/pdv/vendas/{id}/{cancelar|devolucao|reimpressao}`, `POST /api/pdv/autorizar-gerente`, `POST /api/pdv/pix/gerar`, `GET /api/pdv/pix/{paymentId}/status`, `GET/POST/PATCH /api/pdv/orcamentos/**`, `GET/POST /api/pdv/retiradas-online/**`
- **Relatórios & Auditoria PDV (`ADMIN`):** `GET /api/pdv/relatorio-diario` (`dataInicio`, `dataFim`, `terminal`, `operadorId`, `busca`), `GET /api/pdv/auditoria` (`acao`, `sessaoId`, `terminal`, `dataInicio`, `dataFim`, `busca`)

### 4.3 Central Admin ERP (`/api/admin/**`)
- **Dashboard & Relatórios (`ADMIN`):** `GET /api/admin/dashboard`, `GET /api/admin/relatorios/vendas` (`inicio`, `fim`, `canal`, `terminal`), `GET /api/admin/exportar/{modulo}` (`formato=xlsx|csv`, `inicio`, `fim`, `canal`, `terminal`)
- **Pedidos E-commerce:** `GET /api/admin/pedidos` (`canal`, `terminal`, `dataInicio`, `dataFim`, `somenteEnvios`, `status`, `busca`), `PATCH /api/admin/pedidos/{id}/status`, `POST /api/admin/pedidos/{id}/{despachar|aprovar-devolucao|recusar-devolucao}`
- **Produtos, IA Gemini & Importador XML NF-e:** `CRUD /api/admin/produtos/**`, `POST /api/admin/uploads/produtos`, `GET /api/admin/produtos/assistente-ia/status`, `POST /api/admin/produtos/assistente-ia/sugerir`, `POST /api/admin/produtos/importar-nfe/{preview|confirmar}`
- **Fornecedores (`ADMIN`):** `CRUD /api/admin/fornecedores/**`, `GET /api/admin/fornecedores/resumo`
- **Promoções, Clube GuinaCar & Cupons (`ADMIN`):** `CRUD /api/admin/promocoes/**`, `GET /api/admin/promocoes/clube/resumo`, `GET /api/admin/promocoes/{id}/preview-email`, `POST /api/admin/promocoes/{id}/enviar-email-clube`, `CRUD /api/admin/cupons/**`
- **Clientes & Funcionários (`ADMIN`):** `CRUD /api/admin/usuarios/**`
- **Central de Atendimento & Auto-Atendimento (`/api/admin/chat/**`):** `GET /api/admin/chat/conversas` (`ADMIN`/`FUNCIONARIO`), `PATCH /api/admin/chat/conversas/{id}/status` (`ADMIN`/`FUNCIONARIO`), `GET /api/admin/chat/config` (`ADMIN`/`FUNCIONARIO`), `PUT /api/admin/chat/config/{PEDIDO|ORDEM_SERVICO}` (estritamente `ADMIN`).
- **Monitoramento Fiscal & XML (`/api/admin/notas-fiscais/**`):** catálogo completo de 20 endpoints no **[Doc 08](./08-MODULO-FISCAL-E-MONITORAMENTO-SEFAZ.md#5-endpoints-rest-do-módulo-fiscal-apiadminnotas-fiscais)**.

---

## 5. Convenções Críticas de Engenharia (Evite Bugs!)

1. **PostgreSQL `timestamp(6)` e fim do dia:** NUNCA use `LocalTime.MAX` (`23:59:59.999999999`) em queries PostgreSQL — ele arredonda para `00:00:00` do dia seguinte! Use sempre `LocalTime.of(23, 59, 59, 999_000_000)`.
2. **Datas locais no Frontend:** NUNCA use `new Date().toISOString().slice(0, 10)` para "Hoje" — após as 21h de Brasília (UTC-3), vira o dia seguinte! Formate sempre a partir de `getFullYear() / getMonth() / getDate()`.
3. **Spring Boot 4.1 + Hibernate 7 + PostgreSQL:** prefira `JpaSpecificationExecutor` (`Specification<T>`) em buscas com múltiplos filtros opcionais em vez de JPQL com parâmetros nullable (`could not determine data type of parameter`).
4. **Evolução segura de tabelas em produção:** jamais adicione coluna `@Column(nullable = false)` sem default em tabela já populada.
5. **Spring Boot 4.1 + Jackson 3:** use `RestClient` + `ParameterizedTypeReference<Map<String, Object>>` ou `JsonParserFactory`.
6. **Java 17 `Locale`:** use `Locale.forLanguageTag("pt-BR")` (nunca `Locale.of`).
7. **Proteção anti-corrida em filtros React:** use `useRef` (contador de requisição) e valide `/^\d{4}-\d{2}-\d{2}$/` antes de disparar requisições ao alterar `<input type="date">`.

---

## 6. Troubleshooting Rápido

| Sintoma | Causa Provável | Solução |
| :--- | :--- | :--- |
| Primeira requisição demora ~30–50s | Render no plano Free hibernou | Migrar Render para **Starter** (US\$ 7/mês). |
| Filtro de data retorna erro 400 ou dia errado | Data parcial ou fuso UTC | Já corrigido via validação `YYYY-MM-DD`, data local e `FIM_DIA_SEGURO`. |
| IA no cadastro cai no Motor Local | `GEMINI_API_KEY` ausente/nome incorreto no Render ou cota/minuto atingida | Conferir variável exata `GEMINI_API_KEY` no Render (o Motor Local garante operação sem falhas). |
| Nota fiscal bloqueada antes de enviar | Pré-validação detectou NCM/CEST/CFOP/CPF/CEP inválido | Abrir `/admin/notas-fiscais?tab=CATALOGO` ou clicar em **Corrigir & Emitir** no Painel Fiscal. |
| XML não encontrado após redeploy | Tentativa de salvar em disco local | Já resolvido: XMLs são salvos diretamente nas colunas `TEXT` do PostgreSQL. |
