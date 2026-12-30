# GuinaCar Automotive — Plataforma Omnichannel (E-commerce, PDV de Balcão, Oficina Mecânica & ERP Fiscal)

> **Documentação Oficial:** `Versão 4.2` (Dezembro/2026)

Plataforma completa de **E-commerce de Autopeças**, **Centro Automotivo / Oficina Mecânica**, **PDV de Balcão Multi-Terminal (Web + `.exe` Windows)**, **Central Admin ERP**, **Chat de Atendimento estilo Mercado Livre** e **Monitoramento Fiscal SEFAZ-SP** da **GuinaCar Autopeças** (`CNPJ 24.642.205/0001-39` — Barueri/SP), construída com **Spring Boot 4.1 (Java 17)**, **React 19 + Vite**, **Electron (PDV Desktop)**, **PostgreSQL 17 (Neon)** e **Cloudflare R2**.

- **Loja Online & Central Admin (Vercel):** https://guinacarautomotive.vercel.app
- **PDV de Balcão (Web / `.exe`):** https://guinacarautomotive.vercel.app/pdv
- **API Backend (Render):** https://guinacar-api.onrender.com (`/api/health`)

---

## Principais Módulos Já Desenvolvidos

- **Loja Virtual & Catálogo Veicular:** busca por Montadora → Modelo → Ano (24 montadoras / 236+ modelos), galeria R2, promoções, Clube GuinaCar, cupons, checkout transparente Mercado Pago (PIX, Cartão, Boleto), Melhor Envio e devoluções online.
- **PDV de Balcão Multi-Terminal (`PDV 1` / `PDV 2`) + App Desktop `.exe` (`pdv-desktop/`):** rotina guiada em 5 etapas (Abertura do Dia → Entrada de Operador → Vendas/Troca de Turno → Fechamento → Redução Z), leitor de código de barras (vendas + consulta instantânea `[F3]`), desconto por item/global com override de gerente, PIX dinâmico no balcão, orçamentos, retiradas online, impressão térmica 80mm e auditoria imutável.
- **Central Admin ERP com Menu Lateral Expansível:** busca rápida de telas, breadcrumb de localização, Relatórios & Consistência PDV por terminal, Fornecedores, Importação de XML NF-e de compra (com fracionamento automático de caixas para unidade), Assistente de Cadastro com **Google Gemini IA + Motor Local Autopeças (R\$ 0,00)**, precificação por **Markup sobre Custo** e Exportação Excel/CSV (`.xlsx` com 13 abas).
- **Módulo Fiscal Antifalhas & Monitoramento em Tempo Real (`/admin/notas-fiscais`):** trava preventiva de NCM/CEST/CFOP/CSOSN/Origem no cadastro, pré-validação completa antes da SEFAZ, monitoramento ao vivo, Central de Tratamento de Rejeições com correção inline + reemissão, inutilização de numeração, auditoria de saúde fiscal do catálogo e guarda definitiva de XMLs no PostgreSQL com download em `.zip` para a contabilidade.

---

## Documentação Completa (`/docs`)

Toda a documentação operacional, arquitetural e técnica para **Desenvolvedores, Sustentadores, Donos e Funcionários** está organizada na pasta [`docs/`](./docs/README.md):

| Documento | Conteúdo | Público Principal |
| :--- | :--- | :--- |
| **[Índice da Documentação](./docs/README.md)** | Guia rápido de navegação e endereços do ambiente | Todos |
| **[01 — Visão Geral e Funcionalidades](./docs/01-VISAO-GERAL-E-FUNCIONALIDADES.md)** | Todos os módulos da Loja, PDV Multi-Terminal, Central ERP, Clube GuinaCar e Fiscal | Todos |
| **[02 — Arquitetura e Infraestrutura em Nuvem](./docs/02-ARQUITETURA-INFRAESTRUTURA-E-NUVEM.md)** | Vercel, Render, Neon, Cloudflare R2, Electron `.exe`, CI/CD, custos/planos e rollback | Devs & Donos |
| **[03 — Banco de Dados e Modelo de Dados](./docs/03-BANCO-DE-DADOS-E-MODELO-DE-DADOS.md)** | Diagrama ER, todas as 30+ tabelas PostgreSQL (E-commerce, PDV, Fornecedores e Fiscal) e backup/restore | Devs & Sustentadores |
| **[04 — Integrações e Variáveis de Ambiente](./docs/04-INTEGRACOES-E-VARIAVEIS.md)** | Mercado Pago, Melhor Envio, Cloudflare R2, Focus NFe/SEFAZ, Google Gemini IA, SMTP/Resend e ViaCEP | Devs & Donos |
| **[05 — Guia Técnico para Desenvolvedores](./docs/05-GUIA-TECNICO-DESENVOLVEDORES.md)** | Setup local, segurança, catálogo completo de endpoints REST (Loja, Admin, PDV e Fiscal), testes e troubleshooting | Devs & Sustentadores |
| **[06 — Manual Operacional (Donos e Funcionários)](./docs/06-MANUAL-OPERACIONAL-DONOS-E-FUNCIONARIOS.md)** | Passo a passo do Menu ERP, Cadastro c/ IA, Importação XML NF-e, Rotina do PDV 1/2, Painel Fiscal e Go-Live | Donos & Funcionários |
| **[07 — Arquitetura Omnichannel (PDV & Mobile)](./docs/07-ARQUITETURA-OMNICHANNEL-MOBILE-E-PDV.md)** | Implementação atual do PDV Web + Desktop `.exe` e roadmap do App Mobile (React Native + Expo) | Devs & Donos |
| **[08 — Módulo Fiscal & Monitoramento SEFAZ](./docs/08-MODULO-FISCAL-E-MONITORAMENTO-SEFAZ.md)** | Motor antifalhas, pré-validação, tratamento de rejeições, inutilização, guarda de XML no PostgreSQL e testes JUnit | Todos |
| **[09 — Segurança & Blindagem Cibernética](./docs/09-SEGURANCA-E-BLINDAGEM-CIBERNETICA.md)** | Blindagem JWT, RBAC/IDOR, Magic Bytes, XXE, HMAC, CSP/HSTS, LGPD e Electron Sandbox | Devs & Segurança |
| **[10 — Módulo Centro Automotivo (Oficina Mecânica)](./docs/10-MODULO-OFICINA-CENTRO-AUTOMOTIVO.md)** | Switch Autopeças ⇄ Oficina, Kanban de Boxes, Linha do Tempo de 5 Etapas, OS em 4 Passos, Semáforo e Agendamento Online | Todos |
| **[Manual Prático do Usuário (PDF — Normas ABNT)](./docs/manual-usuario/Manual-do-Usuario-GuinaCar-Autopecas-ABNT.pdf)** | Manual ilustrado passo a passo em linguagem simples para Donos e Operadores (PDV 1/2, Estoque, XML, Oficina, Chat e Cartão de Atalhos) | Cliente / Equipe |

---

## Execução Rápida e Validação

### Backend (Java 17 + Spring Boot 4.1)
```powershell
.\mvnw.cmd clean compile
.\mvnw.cmd test "-Dtest=FiscalValidationServiceTest,NotaFiscalServiceTest"
.\mvnw.cmd spring-boot:run
```

### Frontend (React 19 + Vite)
```bash
cd frontend
npm install
npm run dev
# Build de produção:
npm --prefix frontend run build
```

### PDV Desktop Windows (`.exe` Electron)
Consulte [pdv-desktop/README.md](./pdv-desktop/README.md) para gerar o instalador e o executável portátil.
