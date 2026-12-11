# Documentação Oficial — GuinaCar Autopeças

Bem-vindo à documentação completa do sistema **GuinaCar Automotive** (E-commerce Full-Stack de Autopeças & Central do Vendedor).

---

## Guia Rápido por Público

### Para os Donos da GuinaCar (`ADMIN`)
- Leia primeiro o **[01 — Visão Geral e Funcionalidades](./01-VISAO-GERAL-E-FUNCIONALIDADES.md)** para conhecer todos os recursos da loja e do painel.
- Use o **[06 — Manual Operacional: Donos e Funcionários](./06-MANUAL-OPERACIONAL-DONOS-E-FUNCIONARIOS.md)** para gestão diária, criação de equipe/promoções/cupons e o **Checklist de Go-Live com CNPJ**.
- Consulte os custos e limites dos servidores em nuvem no **[02 — Arquitetura, Servidores e Infraestrutura em Nuvem](./02-ARQUITETURA-INFRAESTRUTURA-E-NUVEM.md)**.
- Planeje a expansão para lojas físicas e aplicativo no **[07 — Arquitetura Omnichannel: E-commerce, App Mobile e PDV de Balcão](./07-ARQUITETURA-OMNICHANNEL-MOBILE-E-PDV.md)**.

### Para Funcionários / Equipe de Loja e Estoque (`FUNCIONARIO`)
- Vá direto para o **[06 — Manual Operacional: Donos e Funcionários](./06-MANUAL-OPERACIONAL-DONOS-E-FUNCIONARIOS.md)** (seção 2: *Cadastro completo de peças com fotos e aplicações veiculares* + *Rotina diária de envios, romaneio e despacho*).

### Para Desenvolvedores e Sustentadores de TI
- **[02 — Arquitetura, Servidores e Infraestrutura em Nuvem](./02-ARQUITETURA-INFRAESTRUTURA-E-NUVEM.md)** — Vercel, Render, Neon, Cloudflare R2, Docker, CI/CD e Rollback.
- **[03 — Banco de Dados e Modelo de Dados](./03-BANCO-DE-DADOS-E-MODELO-DE-DADOS.md)** — Diagrama ER, catálogo das 19 tabelas PostgreSQL, HikariCP, `DataSeeder` e comandos de backup/restauração.
- **[04 — Integrações Externas e Variáveis de Ambiente](./04-INTEGRACOES-E-VARIAVEIS.md)** — Mercado Pago (SDK v2 + Webhooks), Melhor Envio (API v2 + Webhooks), Cloudflare R2 (SigV4), SMTP/Resend, ViaCEP e dicionário completo de variáveis.
- **[05 — Guia Técnico para Desenvolvedores e Sustentadores](./05-GUIA-TECNICO-DESENVOLVEDORES.md)** — Setup local, estrutura de pastas, segurança (JWT, RBAC, Rate Limit), catálogo completo de endpoints REST e Troubleshooting.
- **[07 — Arquitetura Omnichannel: E-commerce, App Mobile e PDV de Balcão](./07-ARQUITETURA-OMNICHANNEL-MOBILE-E-PDV.md)** — Evolução para PDV nas lojas físicas (React + Tauri), App Mobile iOS/Android (React Native + Expo), emissão fiscal (NFC-e/NF-e), multi-filial e roadmap em fases.

---

## Endereços Oficiais do Ambiente em Nuvem

| Componente | Endereço / Identificador |
| :--- | :--- |
| **Loja Online (Frontend — Vercel)** | `https://guinacarautomotive.vercel.app` |
| **API Backend (Render — Docker)** | `https://guinacar-api.onrender.com` (`GET /api/health`) |
| **Banco de Dados (Neon — São Paulo)** | Projeto `guinacar-prod` · Database `guinacarautomotive` |
| **Fotos / CDN (Cloudflare R2)** | Bucket `guinacar-produtos` · `https://pub-f0683d4068754fe1bfe3291c690d4f28.r2.dev` |
| **Repositório (GitHub)** | `https://github.com/leocostatmt/guinacarautomotive` (branch `main`) |

> **Aviso de Segurança:** nenhuma senha, token de API ou chave secreta está salva nesta documentação ou no Git. Todos os segredos são gerenciados exclusivamente nas *Environment Variables* do Render, da Vercel e no arquivo `.env` local (ignorado pelo `.gitignore`).
