# 02 — Arquitetura, Servidores e Infraestrutura em Nuvem

> **Público deste documento:** Desenvolvedores, Sustentadores de TI e Donos da GuinaCar

---

## 1. Arquitetura Geral em Produção (Omnichannel)

A plataforma utiliza arquitetura **desacoplada (SPA + Desktop Electron + API REST Stateless)** hospedada em nuvem com HTTPS automático e fuso horário padronizado em **Horário de Brasília (`America/Sao_Paulo`)**:

```mermaid
flowchart TD
    User["Cliente / Admin<br/>(Navegador Desktop ou Mobile)"]
    PdvExe["PDV de Balcão (Lojas Físicas)<br/>App Desktop Windows (.exe Electron)<br/>PDV 1 / PDV 2 · Scanner USB · Térmica 80mm"]

    subgraph FrontendCloud["Frontend — Vercel (CDN São Paulo gru1)"]
        SPA["React 19 + Vite 8 SPA<br/>https://guinacarautomotive.vercel.app"]
    end

    subgraph BackendCloud["Backend — Render (Container Docker)"]
        API["Spring Boot 4.1 + Java 17<br/>https://guinacar-api.onrender.com"]
    end

    subgraph DataCloud["Persistência em Nuvem"]
        Neon["PostgreSQL 17 — Neon<br/>AWS São Paulo (sa-east-1)<br/>Dados + XMLs Fiscais 4.00"]
        R2["Object Storage — Cloudflare R2<br/>Bucket: guinacar-produtos"]
    end

    subgraph ExternalAPIs["Integrações Externas"]
        MP["Mercado Pago API v1<br/>(PIX Site/PDV, Cartão SDK v2, Boleto, Webhooks)"]
        ME["Melhor Envio API v2<br/>(Cotação, Rastreio, Webhooks)"]
        FISCAL["SEFAZ-SP / Focus NFe<br/>(NFC-e 65, NF-e 55, Cancelamento, Inutilização)"]
        GEMINI["Google Gemini API (Free Tier)<br/>(Cadastro IA + Google Search Grounding)"]
        SMTP["E-mail Transacional & Clube GuinaCar<br/>(Resend / SMTP)"]
        ViaCEP["ViaCEP<br/>(Autocompletar Endereço)"]
    end

    User -->|"HTTPS"| SPA
    PdvExe -->|"Carrega /pdv + Impressão Térmica"| SPA
    User -->|"Carrega fotos (CDN)"| R2
    SPA -->|"REST JSON + JWT Bearer"| API
    SPA -->|"Tokenização de Cartão"| MP
    SPA -->|"Autocompletar CEP"| ViaCEP
    API -->|"JDBC + SSL (HikariCP)"| Neon
    API -->|"AWS SigV4 PUT"| R2
    API -->|"REST API"| MP
    API -->|"REST API"| ME
    API -->|"REST API (ou Simulado)"| FISCAL
    API -->|"REST API (fallback Motor Local)"| GEMINI
    API -->|"SMTP Assíncrono"| SMTP
    MP -.->|"POST /api/webhooks/mercadopago"| API
    ME -.->|"POST /api/webhooks/melhorenvio"| API
```

---

## 2. Mapa de Servidores, Domínios e Contas em Nuvem

> **Segurança:** nenhuma senha ou chave secreta é armazenada neste documento nem no Git. As credenciais reais residem exclusivamente nos cofres de **Environment Variables** do Render, da Vercel e no arquivo `.env` local (ignorado pelo `.gitignore`).

| Camada | Provedor | Identificação / URL Pública | Região | Repositório / Origem |
| :--- | :--- | :--- | :--- | :--- |
| **Código-Fonte** | GitHub | `https://github.com/leocostatmt/guinacarautomotive` (branch `main`) | Global | Monorepo (Backend raiz + `/frontend` + `/pdv-desktop` + `/docs`) |
| **Frontend (Site + ERP + PDV)** | Vercel | `https://guinacarautomotive.vercel.app` | CDN Global / Edge São Paulo (`gru1`) | Deploy automático na `main` (Root Directory: `frontend`) |
| **PDV Desktop (`.exe`)** | Electron (`pdv-desktop/`) | Instalador + Executável portátil Windows | Máquinas de caixa (PDV 1 / PDV 2) | Carrega `/pdv` em janela dedicada com menu de impressora térmica e servidor |
| **Backend (API)** | Render | `https://guinacar-api.onrender.com` | US East | Deploy automático via [Dockerfile](file:///c:/Software%20Projects/guinacarautomotive/Dockerfile) com `TZ=America/Sao_Paulo` |
| **Banco de Dados** | Neon | Projeto `guinacar-prod` · DB `guinacarautomotive` · Host `ep-plain-sun-b6urw7h6-pooler.c-2.sa-east-1.aws.neon.tech` | AWS São Paulo (`sa-east-1`) | PostgreSQL 17 gerenciado com SSL obrigatório, Connection Pooling e guarda definitiva de XMLs fiscais |
| **Imagens (CDN)** | Cloudflare R2 | Bucket `guinacar-produtos` · `https://pub-f0683d4068754fe1bfe3291c690d4f28.r2.dev` | Cloudflare Global Edge | Upload via AWS SigV4 a partir da API (`CloudStorageService`) |

---

## 3. Stack Tecnológica

### Backend (`/src` na raiz)
- **Linguagem / Runtime:** Java 17 (imagem Docker `eclipse-temurin:17-jre-alpine`, timezone `America/Sao_Paulo`)
- **Framework:** Spring Boot `4.1.0` (Spring MVC, Spring Data JPA, Spring Security, Spring Mail, Validation, Scheduling, Async)
- **ORM / Banco:** Hibernate 7 + PostgreSQL JDBC + HikariCP
- **Autenticação:** JWT (`io.jsonwebtoken:jjwt 0.12.6`) HMAC-SHA256 + `BCryptPasswordEncoder`
- **Exportação & Arquivos:** gerador nativo de planilhas `.xlsx` / `.csv` (`SpreadsheetExporter`, sem POI pesado) + empacotamento `.zip` nativo (`ZipOutputStream`) para lotes contábeis de XMLs
- **Testes Automatizados:** JUnit 5 + Mockito (`maven-surefire-plugin`)

### Frontend (`/frontend`)
- **Framework:** React `19.2.6` + Vite `8.x`
- **Roteamento:** React Router DOM `7.18.1` com sincronização de subabas ERP via `useSearchParams`
- **UI & Recursos:** Design system automotivo escuro (`Oswald`, `Inter`, `Roboto Mono`), Framer Motion `12.x`, React Icons, React Hot Toast, Web Audio API (bip de varejo no PDV), Relógio ao Vivo (`LiveClock.jsx`) e Mercado Pago JS SDK v2

### PDV Desktop Windows (`/pdv-desktop`)
- **Runtime:** Electron (`electron-builder` NSIS + Portable `.exe`) com suporte a impressão silenciosa 80mm e operação independente do navegador (sem conflito de sessão com a Central Admin)

---

## 4. Deploy Contínuo (CI/CD)

1. Validação local obrigatória:
   - `.\mvnw.cmd clean compile`
   - `.\mvnw.cmd test "-Dtest=FiscalValidationServiceTest,NotaFiscalServiceTest"`
   - `npm --prefix frontend run build`
2. `git push origin main`:
   - **Vercel** constrói `frontend/` e publica em ~30s (zero downtime).
   - **Render** executa o [Dockerfile](file:///c:/Software%20Projects/guinacarautomotive/Dockerfile) multi-stage (`maven:3.9.9` → `temurin:17-jre-alpine`), inicia como `appuser` não-root (`-XX:MaxRAMPercentage=75.0`) e valida `/api/health`.

---

## 5. Custos, Limites dos Planos e Recomendações para Produção

| Serviço | Plano Atual | Limite Gratuito | Recomendação em Produção (E-commerce + Loja Física) |
| :--- | :--- | :--- | :--- |
| **Vercel (Frontend)** | Hobby (Grátis) | 100 GB/mês, SSL grátis | Atende com folga. Conectar domínio próprio `guinacar.com.br`. |
| **Render (Backend)** | Free (Grátis) | Hiberna após 15 min sem acesso | **Migrar para Starter (~US\$ 7/mês)** ao operar loja física/e-commerce diariamente — elimina *cold start* no PDV e evita timeout em webhooks. |
| **Neon (PostgreSQL)** | Free (Grátis) | 0,5–1 GB armazenamento, autoscaling | Suporta milhares de peças, vendas e ~10.000 XMLs fiscais (~100 MB). Escalar para Launch (~US\$ 19/mês) apenas com crescimento intenso. |
| **Cloudflare R2 (Fotos)** | Free (Grátis) | 10 GB/mês, R\$ 0 de tráfego | Gratuito por anos. |
| **Google Gemini API (IA)** | Free Tier (Grátis) | Cota gratuita diária/minuto | Custo **R\$ 0,00** (com fallback automático para Motor Local Autopeças). |
| **Resend (E-mails + Clube)** | Free (Grátis) | 3.000 e-mails/mês (100/dia) | Configurar DNS (SPF/DKIM) do domínio `guinacar.com.br`. |
| **Focus NFe (SEFAZ-SP)** | Opcional (Simulado = R\$ 0) | 30 dias teste grátis | **Plano Solo R\$ 94,90/mês** (100 notas + R\$ 0,11 excedente) apenas quando a loja ativar emissão fiscal real. |
| **Domínio (.com.br)** | Registro.br | — | ~R\$ 40/ano. |

---

## 6. Rollback e Contingência

- **Frontend (Vercel):** *Deployments → Promote to Production* na última versão estável (~5s).
- **Backend (Render):** *Deploys → Rollback to this deploy*.
- **Banco (Neon):** *Point-in-Time Restore (PITR)* e criação de *Branches* instantâneas.
- **Healthcheck:** configurar monitor (ex.: UptimeRobot) em `GET https://guinacar-api.onrender.com/api/health` a cada 5 min.
