# 02 — Arquitetura, Servidores e Infraestrutura em Nuvem

> **Público deste documento:** Desenvolvedores, Sustentadores de TI e Donos da GuinaCar

---

## 1. Arquitetura Geral em Produção

A plataforma utiliza arquitetura **desacoplada (JAMstack + API REST Stateless)** hospedada 100% em nuvem com HTTPS automático em todos os pontos:

```mermaid
flowchart TD
    User["Cliente / Admin<br/>(Navegador Desktop ou Mobile)"]

    subgraph FrontendCloud["Frontend — Vercel (CDN São Paulo gru1)"]
        SPA["React 19 + Vite 8 SPA<br/>https://guinacarautomotive.vercel.app"]
    end

    subgraph BackendCloud["Backend — Render (Container Docker)"]
        API["Spring Boot 4.1 + Java 17<br/>https://guinacar-api.onrender.com"]
    end

    subgraph DataCloud["Persistência em Nuvem"]
        Neon["PostgreSQL 17 — Neon<br/>AWS São Paulo (sa-east-1)"]
        R2["Object Storage — Cloudflare R2<br/>Bucket: guinacar-produtos"]
    end

    subgraph ExternalAPIs["Integrações Externas"]
        MP["Mercado Pago API v1<br/>(PIX, Cartão SDK v2, Boleto, Webhooks)"]
        ME["Melhor Envio API v2<br/>(Cotação, Rastreio, Webhooks)"]
        SMTP["E-mail Transacional<br/>(Resend / SMTP)"]
        ViaCEP["ViaCEP<br/>(Consulta de Endereço)"]
    end

    User -->|"HTTPS"| SPA
    User -->|"Carrega fotos (CDN)"| R2
    SPA -->|"REST JSON + JWT Bearer"| API
    SPA -->|"Tokenização de Cartão"| MP
    SPA -->|"Autocompletar CEP"| ViaCEP
    API -->|"JDBC + SSL (HikariCP)"| Neon
    API -->|"AWS SigV4 PUT"| R2
    API -->|"REST API"| MP
    API -->|"REST API"| ME
    API -->|"SMTP Assíncrono"| SMTP
    MP -.->|"POST /api/webhooks/mercadopago"| API
    ME -.->|"POST /api/webhooks/melhorenvio"| API
```

---

## 2. Mapa de Servidores, Domínios e Contas em Nuvem

> **Segurança:** nenhuma senha ou chave secreta é armazenada neste documento nem no Git. As credenciais reais residem exclusivamente nos cofres de **Environment Variables** do Render, da Vercel e no arquivo `.env` local (ignorado pelo `.gitignore`).

| Camada | Provedor | Identificação / URL Pública | Região | Repositório / Origem |
| :--- | :--- | :--- | :--- | :--- |
| **Código-Fonte** | GitHub | `https://github.com/leocostatmt/guinacarautomotive` (branch `main`) | Global | Fonte única (Backend na raiz + Frontend em `/frontend`) |
| **Frontend (Site)** | Vercel | `https://guinacarautomotive.vercel.app` | CDN Global / Edge São Paulo (`gru1`) | Deploy automático a cada push na `main` (Root Directory: `frontend`) |
| **Backend (API)** | Render | `https://guinacar-api.onrender.com` | US East (`Ohio` / `Virginia`) | Deploy automático via [Dockerfile](file:///c:/Software%20Projects/guinacarautomotive/Dockerfile) na `main` |
| **Banco de Dados** | Neon | Projeto `guinacar-prod` · DB `guinacarautomotive` · Host `ep-plain-sun-b6urw7h6-pooler.c-2.sa-east-1.aws.neon.tech` | AWS São Paulo (`sa-east-1`) | PostgreSQL 17 gerenciado com SSL obrigatório e Connection Pooling |
| **Imagens (CDN)** | Cloudflare R2 | Bucket `guinacar-produtos` · URL pública `https://pub-f0683d4068754fe1bfe3291c690d4f28.r2.dev` | Cloudflare Global Edge | Upload via AWS SigV4 a partir da API (`CloudStorageService`) |

---

## 3. Stack Tecnológica

### Backend (`/src` na raiz)
- **Linguagem / Runtime:** Java 17 (compilação e imagem Docker `eclipse-temurin:17-jre-alpine`)
- **Framework:** Spring Boot `4.1.0` (Spring MVC, Spring Data JPA, Spring Security, Spring Mail, Validation, Scheduling, Async)
- **ORM / Banco:** Hibernate 7 + Driver PostgreSQL JDBC + HikariCP (pool configurado para nuvem)
- **Autenticação:** JWT (`io.jsonwebtoken:jjwt 0.12.6`) com HMAC-SHA256 + senhas com `BCryptPasswordEncoder`
- **Build & Empacotamento:** Apache Maven (`3.9.9` no Docker multi-stage)

### Frontend (`/frontend`)
- **Framework:** React `19.2.6` + Vite `8.x`
- **Roteamento:** React Router DOM `7.18.1` (com rewrites SPA em [vercel.json](file:///c:/Software%20Projects/guinacarautomotive/frontend/vercel.json) e [_redirects](file:///c:/Software%20Projects/guinacarautomotive/frontend/public/_redirects))
- **UI & Animações:** CSS customizado com design system próprio (`Oswald`, `Inter`, `Roboto Mono`), Framer Motion `12.x`, React Icons e React Hot Toast
- **Pagamentos no Navegador:** Mercado Pago JS SDK v2 (`https://sdk.mercadopago.com/js/v2`) carregado sob demanda no Checkout

---

## 4. Como Funciona o Deploy Contínuo (CI/CD)

Tanto o **Render** quanto a **Vercel** estão conectados diretamente à branch **`main`** do GitHub:

1. O desenvolvedor faz alterações locais, valida o build (`.\mvnw.cmd clean compile` e `npm --prefix frontend run build`) e faz `git push origin main`.
2. **Vercel** detecta o commit, entra em `frontend/`, roda `npm install` + `npm run build` e publica `frontend/dist/` em ~30 segundos (zero downtime).
3. **Render** detecta o commit, executa o [Dockerfile](file:///c:/Software%20Projects/guinacarautomotive/Dockerfile) multi-stage:
   - *Estágio 1 (`maven:3.9.9-eclipse-temurin-17-alpine`):* baixa dependências e gera o JAR executável (`mvn clean package -DskipTests -B`).
   - *Estágio 2 (`eclipse-temurin:17-jre-alpine`):* copia apenas o `app.jar`, executa como usuário não-root (`appuser`), limita heap JVM (`-XX:MaxRAMPercentage=75.0`) e valida a saúde via `GET /api/health`.
4. Assim que `/api/health` responde `200 OK`, o Render redireciona o tráfego para a nova versão (zero downtime no plano pago).

---

## 5. Custos, Limites dos Planos e Upgrade Recomendado para Produção

| Serviço | Plano Atual | Limite Gratuito | O que fazer ao abrir para vendas reais |
| :--- | :--- | :--- | :--- |
| **Vercel (Frontend)** | Hobby (Grátis) | 100 GB banda/mês, SSL grátis | Pode continuar no plano grátis (ou Pro quando houver equipe grande). Conectar domínio próprio `guinacar.com.br`. |
| **Render (Backend)** | Free (Grátis) | **Hiberna após 15 min sem acesso** (cold start ~30–50s) | **Obrigatório migrar para Starter (~US\$ 7/mês)** ao ativar Mercado Pago/Melhor Envio — webhooks não podem sofrer timeout por hibernação! |
| **Neon (PostgreSQL)** | Free (Grátis) | 1 GB de armazenamento, escala para zero, autoscaling 2 CU | Atende muito bem o início (milhares de peças e pedidos). Monitorar em *Neon → Monitoring* e fazer upgrade (Launch ~US\$ 19/mês) se o volume crescer. |
| **Cloudflare R2 (Fotos)** | Free (Grátis) | **10 GB/mês**, 1M uploads/mês, 10M leituras/mês, **R\$ 0 de tráfego** | Praticamente gratuito por anos. Ao adicionar domínio próprio no Cloudflare, trocar `r2.dev` por Custom Domain (`cdn.guinacar.com.br`). |
| **Resend (E-mails)** | Free (Grátis) | 3.000 e-mails/mês (100/dia) | Configurar DNS (SPF/DKIM) do domínio `guinacar.com.br` e preencher `MAIL_*` no Render. |
| **Domínio (.com.br)** | Registro.br | — | ~R\$ 40/ano (`guinacar.com.br`). |

---

## 6. Procedimento de Rollback e Contingência

- **Rollback de Frontend (Vercel):** acessar *Vercel → guinacarautomotive → Deployments*, localizar o último deploy verde estável, clicar nos `...` → **Promote to Production** (efeito em ~5 segundos).
- **Rollback de Backend (Render):** acessar *Render → guinacar-api → Deploys*, clicar em **Rollback to this deploy** na versão anterior estável.
- **Recuperação de Banco (Neon):** o Neon possui *Point-in-Time Restore (PITR)* e criação de *Branches* instantâneas — em *Neon → Backup & Restore*, é possível restaurar o banco para qualquer minuto anterior dentro da janela de retenção do plano.
- **Healthcheck / Monitoramento:** configurar um monitor gratuito (ex.: **UptimeRobot** ou **Better Stack**) checando `GET https://guinacar-api.onrender.com/api/health` a cada 5 minutos com alerta por e-mail/WhatsApp em caso de indisponibilidade.
