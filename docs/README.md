# Documentação Oficial — GuinaCar Autopeças (Versão 4.2)

> **Versão da Documentação:** `v4.2` (Atualizada em Dezembro/2026) — inclui roteamento inteligente por perfil (Mecânico direto no Pátio da Oficina), interface enxuta com revelação progressiva (PDV contextual, Cadastro de Produto em 5 abas com *Essencial & Preço* separado de *Fiscal & Frete*, Minha Conta em 3 abas, Busca Unificada no Catálogo), menu ERP/Conta recolhível em tablets/celulares e transições fluidas em todas as telas operacionais.

Bem-vindo à documentação completa do ecossistema **GuinaCar Automotive** (**E-commerce Full-Stack**, **PDV de Balcão Multi-Terminal Web + `.exe`**, **Central Admin ERP**, **Centro Automotivo / Oficina Mecânica** e **Monitoramento Fiscal SEFAZ-SP**).

---

## Guia Rápido por Público

### Para os Donos da GuinaCar (`ADMIN`)
- **Imprima ou compartilhe com a equipe:** **[Manual Prático do Usuário em PDF — Versão 4.2 (Edição Visual ABNT com 13 Prints Reais)](./manual-usuario/Manual-do-Usuario-GuinaCar-Autopecas-ABNT.pdf)** — guia passo a passo ilustrado com **prints reais das telas oficiais e marcadores numerados (`1`, `2`, `3`, `4`)** em linguagem simples (sem termos técnicos), cobrindo Login com roteamento direto por perfil, Foto de Perfil, Autopeças, PDV 1/2 com barra simplificada, Estoque/XML (5 abas enxutas), Clientes PF/CNPJ, Financeiro, **Chat estilo Mercado Livre & Mensagens Automáticas**, **Oficina Mecânica completa (Kanban de Boxes, Linha do Tempo de 5 Etapas, OS em 4 passos, Inspeção Semáforo, Portal do Cliente com Agendamento Online & Minha Garagem)** e cartão de atalhos imprimível.
- Leia o **[01 — Visão Geral e Funcionalidades](./01-VISAO-GERAL-E-FUNCIONALIDADES.md)** para conhecer todos os módulos (E-commerce, PDV 1/2, ERP, Clube GuinaCar, IA e Exportações Excel).
- Use o **[06 — Manual Operacional: Donos e Funcionários](./06-MANUAL-OPERACIONAL-DONOS-E-FUNCIONARIOS.md)** para rotina diária de PDV (Abertura → Turnos → Redução Z), cadastro com IA, importação de XML de compra, gestão de fornecedores e Checklist de Go-Live.
- Consulte o **[08 — Módulo Fiscal & Monitoramento SEFAZ](./08-MODULO-FISCAL-E-MONITORAMENTO-SEFAZ.md)** para acompanhar notas em tempo real, tratar rejeições, inutilizar numeração e baixar lotes `.zip` de XMLs para o contador.
- Veja custos e planos em nuvem no **[02 — Arquitetura, Servidores e Infraestrutura em Nuvem](./02-ARQUITETURA-INFRAESTRUTURA-E-NUVEM.md)**.

### Para Funcionários / Operadores de Caixa e Estoque (`FUNCIONARIO`)
- Vá direto para o **[06 — Manual Operacional: Donos e Funcionários](./06-MANUAL-OPERACIONAL-DONOS-E-FUNCIONARIOS.md)** — cobre passo a passo o **PDV de Balcão (`/pdv`)**, consulta por scanner de código de barras `[F3]`, troca de turno, cadastro de peças, fila de envios e pré-validação fiscal.

### Para Desenvolvedores e Sustentadores de TI
- **[02 — Arquitetura, Servidores e Infraestrutura em Nuvem](./02-ARQUITETURA-INFRAESTRUTURA-E-NUVEM.md)** — Vercel, Render, Neon, Cloudflare R2, Electron `.exe`, Docker, CI/CD e Rollback.
- **[03 — Banco de Dados e Modelo de Dados](./03-BANCO-DE-DADOS-E-MODELO-DE-DADOS.md)** — Diagrama ER, catálogo completo das tabelas PostgreSQL (E-commerce, PDV Multi-Terminal, Fornecedores, Notificações e Fiscal/XML), HikariCP, `DataSeeder` e backup/restore.
- **[04 — Integrações Externas e Variáveis de Ambiente](./04-INTEGRACOES-E-VARIAVEIS.md)** — Mercado Pago, Melhor Envio, Cloudflare R2, Focus NFe/SEFAZ, Google Gemini IA, SMTP/Resend, ViaCEP e dicionário completo de variáveis.
- **[05 — Guia Técnico para Desenvolvedores e Sustentadores](./05-GUIA-TECNICO-DESENVOLVEDORES.md)** — Setup local, estrutura de pastas, segurança (JWT, RBAC, Rate Limit), catálogo completo de endpoints REST, testes JUnit e Troubleshooting.
- **[07 — Arquitetura Omnichannel: E-commerce, PDV de Balcão e App Mobile](./07-ARQUITETURA-OMNICHANNEL-MOBILE-E-PDV.md)** — Estado implementado do PDV Web + Desktop `.exe` (`pdv-desktop/`) e arquitetura do futuro App Mobile.
- **[08 — Módulo Fiscal Antifalhas & Monitoramento SEFAZ](./08-MODULO-FISCAL-E-MONITORAMENTO-SEFAZ.md)** — Motor `FiscalValidationService`, persistência de XML no PostgreSQL, monitoramento ao vivo, diagnóstico de rejeições e suíte de testes automatizados.
- **[09 — Segurança Cibernética, Auditoria & Blindagem do Sistema](./09-SEGURANCA-E-BLINDAGEM-CIBERNETICA.md)** — Relatório completo das vulnerabilidades corrigidas (JWT, RBAC/IDOR, Magic Bytes, Formula Injection, XXE, HMAC, Headers CSP/HSTS, Electron Sandbox), proteção LGPD e checklist de produção.
- **[10 — Módulo Centro Automotivo (Oficina Mecânica)](./10-MODULO-OFICINA-CENTRO-AUTOMOTIVO.md)** — Switch `AUTOPEÇAS ⇄ OFICINA`, Quadro Kanban de Boxes, Linha do Tempo Unificada de 5 Etapas (com trava de pagamento até `Pronto p/ Retirar`), OS guiada em 4 passos, Inspeção Multipontos Semáforo (🟢🟡🔴), **Portal do Cliente (`/centro-automotivo` e `/minha-oficina`) com Tabela de Preços, Agendamento Online, Minha Garagem, Chat com a Oficina e Pagamento Online**, gestão de Agendamentos no Painel Admin, CRM de Revisões Preventivas e relatórios de comissões.

---

## Endereços Oficiais do Ambiente em Nuvem

| Componente | Endereço / Identificador |
| :--- | :--- |
| **Loja Online & Central Admin (Vercel)** | `https://guinacarautomotive.vercel.app` |
| **PDV de Balcão (Web / Electron `.exe`)** | `https://guinacarautomotive.vercel.app/pdv` |
| **API Backend (Render — Docker)** | `https://guinacar-api.onrender.com` (`GET /api/health`) |
| **Banco de Dados (Neon — São Paulo)** | Projeto `guinacar-prod` · Database `guinacarautomotive` (Fuso `America/Sao_Paulo`) |
| **Fotos / CDN (Cloudflare R2)** | Bucket `guinacar-produtos` · `https://pub-f0683d4068754fe1bfe3291c690d4f28.r2.dev` |
| **Repositório (GitHub)** | `https://github.com/leocostatmt/guinacarautomotive` (branch `main`) |

> **Aviso de Segurança:** nenhuma senha, token de API, certificado digital ou chave secreta está salva nesta documentação ou no Git. Todos os segredos são gerenciados exclusivamente nas *Environment Variables* do Render, da Vercel e no arquivo `.env` local (ignorado pelo `.gitignore`).
