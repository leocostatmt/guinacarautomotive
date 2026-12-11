# GuinaCar Autopeças — Plataforma E-commerce Full-Stack

Plataforma completa de e-commerce de autopeças e gestão operacional da **GuinaCar Autopeças** (`CNPJ 24.642.205/0001-39` — Barueri/SP), construída com **Spring Boot 4.1 (Java 17)**, **React 19 + Vite**, **PostgreSQL (Neon)** e **Cloudflare R2**.

- **Loja Online (Vercel):** https://guinacarautomotive.vercel.app
- **API Backend (Render):** https://guinacar-api.onrender.com (`/api/health`)

---

## Documentação Completa (`/docs`)

Toda a documentação operacional, arquitetural e técnica para **Desenvolvedores, Sustentadores, Donos e Funcionários** está organizada na pasta [`docs/`](./docs/README.md):

| Documento | Conteúdo | Público Principal |
| :--- | :--- | :--- |
| **[Índice da Documentação](./docs/README.md)** | Guia rápido de navegação e links do ambiente | Todos |
| **[01 — Visão Geral e Funcionalidades](./docs/01-VISAO-GERAL-E-FUNCIONALIDADES.md)** | Tudo o que a loja, a área do cliente e o painel `/admin` fazem + fluxo completo de venda | Todos |
| **[02 — Arquitetura e Infraestrutura em Nuvem](./docs/02-ARQUITETURA-INFRAESTRUTURA-E-NUVEM.md)** | Vercel, Render, Neon, Cloudflare R2, CI/CD, custos/planos e rollback | Devs & Donos |
| **[03 — Banco de Dados e Modelo de Dados](./docs/03-BANCO-DE-DADOS-E-MODELO-DE-DADOS.md)** | Diagrama ER, todas as 19 tabelas PostgreSQL, concorrência (`@Version`) e backup/restore | Devs & Sustentadores |
| **[04 — Integrações e Variáveis de Ambiente](./docs/04-INTEGRACOES-E-VARIAVEIS.md)** | Mercado Pago, Melhor Envio, Cloudflare R2, SMTP/Resend, ViaCEP e tabela completa de variáveis | Devs & Donos |
| **[05 — Guia Técnico para Desenvolvedores](./docs/05-GUIA-TECNICO-DESENVOLVEDORES.md)** | Setup local, segurança (JWT/RBAC/Rate Limit), catálogo completo de endpoints REST e troubleshooting | Devs & Sustentadores |
| **[06 — Manual Operacional (Donos e Funcionários)](./docs/06-MANUAL-OPERACIONAL-DONOS-E-FUNCIONARIOS.md)** | Passo a passo de cadastro de peças, galeria, aplicações, fila de envios, romaneio e checklist de Go-Live | Donos & Funcionários |
| **[07 — Arquitetura Omnichannel (Mobile & PDV)](./docs/07-ARQUITETURA-OMNICHANNEL-MOBILE-E-PDV.md)** | Plano técnico completo para App Mobile (React Native + Expo), PDV de Balcão (React + Tauri), NFC-e/NF-e e base unificada | Devs & Donos |

---

## Execução Rápida em Desenvolvimento

### Backend (Java 17 + Spring Boot 4.1)
```powershell
# Opcional: copie .env.example para .env e preencha DB_* / R2_*
.\mvnw.cmd clean compile
.\mvnw.cmd spring-boot:run
# API em http://localhost:8081
```

### Frontend (React 19 + Vite)
```bash
cd frontend
npm install
npm run dev
# Site em http://localhost:5174
```

### Build de Verificação antes do Deploy
```powershell
.\mvnw.cmd clean compile
npm --prefix frontend run build
```
