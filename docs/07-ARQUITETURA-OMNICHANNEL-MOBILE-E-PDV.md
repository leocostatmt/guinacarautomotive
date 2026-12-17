# 07 — Arquitetura Técnica Omnichannel: E-commerce Web, PDV de Balcão e App Mobile

> **Status Atual da Implantação (Atualizado):**
> - **Fase 1 — E-commerce Web + Central Admin ERP:** **100% IMPLEMENTADO EM PRODUÇÃO** (Vercel + Render + Neon + Cloudflare R2, Menu ERP Expansível, Fornecedores, Importação XML NF-e, Gemini IA, Clube GuinaCar e Exportações `.xlsx`).
> - **Fase 2 — PDV de Balcão Multi-Terminal (`PDV 1` / `PDV 2`) + App Desktop `.exe` (Electron):** **100% IMPLEMENTADO EM PRODUÇÃO** (rota `/pdv` + empacotamento Windows em [`pdv-desktop/`](../pdv-desktop/README.md), fluxo guiado em 5 etapas, Troca de Turno, Redução Z, Scanner `[F3]`, PIX dinâmico, Orçamentos, Estoque, Retiradas Online e Auditoria Completa).
> - **Fase 3 — Módulo Fiscal Antifalhas & Monitoramento SEFAZ em Tempo Real:** **100% IMPLEMENTADO** (pré-validação preventiva, guarda definitiva de XML no PostgreSQL, tratamento de rejeições, inutilização, saúde fiscal do catálogo e lote `.zip` contábil — detalhes no [Doc 08](./08-MODULO-FISCAL-E-MONITORAMENTO-SEFAZ.md)).
> - **Fase 4 — Aplicativo Mobile Nativo (iOS/Android — React Native + Expo) & Multi-Filial:** **Roadmap Futuro** (documentado abaixo como referência arquitetural).

Este documento consolida a arquitetura técnica e o plano de evolução do ecossistema **Omnichannel Unificado** da **GuinaCar Autopeças**, operando sobre a **mesma API e a mesma base de dados em nuvem**:

1. **E-commerce Web** (já em produção na Vercel) — vitrine online, catálogo veicular, área do cliente e painel `/admin`.
2. **PDV de Balcão (Lojas Físicas)** — aplicação rápida para computadores do caixa das lojas físicas, operando online na nuvem com suporte a hardware de loja e contingência.
3. **Aplicativo Mobile (iOS e Android)** — aplicativo único com interface adaptada ao perfil de acesso (`CLIENTE`, `FUNCIONARIO` e `ADMIN`).

---

## 1. Princípio Arquitetural: Núcleo Único (Single Source of Truth)

A base atual (**Spring Boot 4.1 + Java 17 + PostgreSQL/Neon + Cloudflare R2**) já nasceu preparada para omnichannel por possuir:

- **API REST stateless com JWT** (independente de navegador — consumível por Web, Mobile e Desktop).
- **RBAC por perfis (`CLIENTE`, `FUNCIONARIO`, `ADMIN`)** já validado em todas as rotas.
- **Controle de concorrência otimista (`@Version`) em `Produto`**, protegendo o estoque contra venda simultânea entre site, app e balcão.
- **Armazenamento centralizado de imagens no Cloudflare R2**, evitando arquivos presos em servidor local.
- **Infraestrutura de eventos e notificações (`pedido_eventos`, `notificacoes`, `historico_visualizacoes`, `historico_buscas`)**, pronta para alimentar Push Notifications no Mobile e recomendações em todos os canais.

> **Regra de ouro:** não criar bancos de dados separados por canal nem duplicar regras de negócio no frontend/mobile/PDV. Preço, promoção, cupom, baixa de estoque, emissão fiscal e financeiro são sempre calculados e persistidos **exclusivamente na API central**.

---

## 2. Diagrama de Arquitetura Omnichannel

```mermaid
flowchart LR
    subgraph Canais["Canais de Venda e Operação"]
        WEB["E-commerce Web<br/>React 19 + Vite (Vercel)"]
        PDV["PDV de Balcão (Lojas)<br/>React + Tauri (.exe Windows)<br/>Leitor EAN + Térmica 80mm"]
        APP["App Mobile (iOS / Android)<br/>React Native + Expo<br/>Cliente · Funcionário · Admin"]
    end

    subgraph Core["Núcleo Central em Nuvem (Always-On)"]
        API["GuinaCar API<br/>Spring Boot 4.1 / Java 17<br/>JWT · RBAC · @Version"]
        DB[("PostgreSQL (Neon)<br/>Base Única Omnichannel")]
        R2[("Cloudflare R2<br/>Imagens & XML/PDF Fiscais")]
    end

    subgraph Externos["Integrações Externas"]
        MP["Mercado Pago<br/>Checkout Online + Point (Balcão)"]
        ME["Melhor Envio<br/>Cotações & Etiquetas"]
        FISCAL["Gateway Fiscal<br/>Focus NFe / Nuvem Fiscal<br/>NFC-e (Balcão) & NF-e (Online)"]
        PUSH["Push Notifications<br/>Expo Push / FCM / APNs"]
        EMAIL["E-mail Transacional<br/>SMTP / Resend"]
    end

    WEB -->|"HTTPS / REST + JWT"| API
    PDV -->|"HTTPS / REST + JWT"| API
    APP -->|"HTTPS / REST + JWT"| API

    API --> DB
    API --> R2
    API --> MP
    API --> ME
    API --> FISCAL
    API --> PUSH
    API --> EMAIL
    PUSH -.->|"Alertas em tempo real"| APP
```

---

## 3. Evolução do Modelo de Dados (PostgreSQL)

Para suportar vendas presenciais no balcão, controle de caixa, código de barras, notas fiscais, multi-filial e notificações push mobile sem quebrar o e-commerce atual, aplicam-se extensões incrementais ao schema existente.

### 3.1 Extensões em Tabelas Existentes

| Tabela | Novas Colunas | Finalidade |
| :--- | :--- | :--- |
| **`produtos`** | `sku` (`VARCHAR(60)`, unique), `codigo_barras` (`VARCHAR(32)`, indexado), `ncm` (`VARCHAR(10)`), `cest` (`VARCHAR(10)`), `origem_mercadoria` (`SMALLINT`, padrão `0`), `preco_custo` (`DECIMAL(10,2)`) | Leitura instantânea por leitor USB/câmera no balcão e estoque, emissão de NFC-e/NF-e e cálculo real de margem de lucro. |
| **`pedidos`** | `canal_venda` (`ONLINE`, `APP`, `BALCAO`), `filial_id` (FK opcional), `vendedor_id` (FK `usuarios`, nullable), `sessao_caixa_id` (FK `caixas_sessoes`, nullable), `cliente_nome_avulso` (`VARCHAR(120)`), `cpf_nota` (`VARCHAR(14)`), `valor_recebido` (`DECIMAL(12,2)`), `troco` (`DECIMAL(12,2)`) | Diferenciar origem da venda nos relatórios, permitir venda rápida no balcão sem cadastro completo do cliente, controlar troco em dinheiro e comissionamento de vendedores. |
| **`usuarios`** | *(nenhuma quebra)* — opcional: `pin_supervisor_hash` (`VARCHAR(255)`) | Autorização rápida de gerente no PDV para descontos acima do limite ou cancelamento de item/venda no caixa. |

### 3.2 Novas Tabelas Previstas

```mermaid
erDiagram
    FILIAIS ||--o{ ESTOQUE_FILIAL : possui
    PRODUTOS ||--o{ ESTOQUE_FILIAL : saldo_por_loja
    FILIAIS ||--o{ CAIXAS_SESSOES : opera
    USUARIOS ||--o{ CAIXAS_SESSOES : abre_fecha
    CAIXAS_SESSOES ||--o{ CAIXAS_MOVIMENTACOES : registra
    CAIXAS_SESSOES ||--o{ PEDIDOS : vincula_vendas
    PEDIDOS ||--o| DOCUMENTOS_FISCAIS : gera
    USUARIOS ||--o{ DISPOSITIVOS_PUSH : registra

    FILIAIS {
        bigint id PK
        varchar nome
        varchar cnpj
        varchar cep
        boolean matriz
        boolean ativa
    }

    ESTOQUE_FILIAL {
        bigint id PK
        bigint filial_id FK
        bigint produto_id FK
        int quantidade
        int estoque_minimo
        bigint version
    }

    CAIXAS_SESSOES {
        bigint id PK
        bigint filial_id FK
        bigint operador_id FK
        varchar status
        decimal saldo_inicial
        decimal saldo_esperado
        decimal saldo_informado
        decimal diferenca
        timestamp aberto_em
        timestamp fechado_em
    }

    CAIXAS_MOVIMENTACOES {
        bigint id PK
        bigint sessao_id FK
        varchar tipo
        decimal valor
        varchar motivo
        bigint autorizado_por_id FK
        timestamp criado_em
    }

    DOCUMENTOS_FISCAIS {
        bigint id PK
        bigint pedido_id FK
        varchar tipo
        varchar status
        varchar chave_acesso
        int numero
        int serie
        varchar xml_url
        varchar danfe_pdf_url
        varchar mensagem_sefaz
        timestamp emitido_em
    }

    DISPOSITIVOS_PUSH {
        bigint id PK
        bigint usuario_id FK
        varchar expo_push_token
        varchar plataforma
        boolean ativo
        timestamp atualizado_em
    }
```

> **Nota sobre Multi-Filial:** enquanto a GuinaCar operar com **apenas 1 loja física + estoque unificado**, o campo `produtos.stock` atual já atende perfeitamente (com `@Version`). A tabela `estoque_filial` entra apenas quando houver necessidade de separar estoque entre múltiplas unidades físicas.

---

## 4. Arquitetura do PDV de Balcão (Lojas Físicas)

### 4.1 Comparativo de Alternativas Técnicas

| Alternativa | Prós | Contras | Veredito |
| :--- | :--- | :--- | :--- |
| **React + Tauri (`.exe` Windows) conectado à API em nuvem** | Reaproveita 100% da stack React da equipe; binário leve (~10 MB); acesso nativo a impressora térmica 80mm (ESC/POS), gaveta e SQLite local para contingência; mesma base de dados da nuvem. | Requer instalar executável nas máquinas da loja (com auto-update automático do Tauri). | **Recomendada (Melhor custo-benefício a longo prazo)** |
| **PDV Web em modo Kiosk / PWA (`/pdv` na Vercel)** | Zero instalação; deploy instantâneo; funciona em qualquer PC da loja com leitor de código de barras USB; usa impressão nativa do Windows. | Depende 100% da internet no instante da venda; acesso direto a porta serial/gaveta exige agente local. | **Ideal para MVP / Fase 2A (validação rápida)** |
| **Desktop tradicional (C# WPF / JavaFX)** | Acesso nativo ao Windows e operação 100% offline. | Duplica completamente código de UI, validações, design system e manutenção; maior custo de evolução. | **Não recomendada** (desnecessária para arquitetura conectada à nuvem) |

### 4.2 Estratégia de Implantação em 2 Estágios

1. **Estágio 2A — PDV Web Rápido (`pdv.guinacar.com.br` ou rota `/pdv`):**
   - Construído em React com foco em **velocidade de balcão** (navegação 100% por teclado, leitura instantânea de EAN-13 via leitor USB, busca por placa/modelo/SKU/nome).
   - Atalhos padrão de mercado:
     - `F2` — Focar busca / bipar código de barras
     - `F4` — Alterar quantidade do último item
     - `F6` — Identificar cliente (CPF / cadastro existente) ou Consumidor Final
     - `F8` — Aplicar desconto (respeitando limite do perfil ou PIN do gerente)
     - `F12` — Tela de pagamento (Dinheiro com troco, PIX QR Code, Cartão Débito/Crédito ou pagamento misto)
   - Impressão de comprovante/cupom em 80mm via template `@media print` otimizado para bobina térmica.

2. **Estágio 2B — Empacotamento Desktop com Tauri (`.exe`):**
   - O mesmo frontend React é empacotado em um executável Windows com **Tauri**:
     - Impressão térmica silenciosa direta (sem abrir janela de diálogo de impressão do navegador).
     - Abertura automática de gaveta de dinheiro em vendas em espécie.
     - **Contingência Offline Leve:** mantém cópia em cache local (SQLite) do catálogo/preços sincronizada periodicamente; se a internet da loja cair por alguns minutos, a venda é registrada na fila local e sincronizada automaticamente com a API assim que a conexão retornar (com validação de divergência de estoque).

### 4.3 Novos Endpoints REST do Módulo PDV (`/api/pdv/**`)

Todos protegidos por `@PreAuthorize("hasAnyRole('ADMIN', 'FUNCIONARIO')")`:

| Método | Endpoint | Função |
| :--- | :--- | :--- |
| `GET` | `/api/pdv/caixa/atual` | Retorna a sessão de caixa aberta do operador logado (ou indica necessidade de abertura). |
| `POST` | `/api/pdv/caixa/abrir` | Abre sessão de caixa informando saldo inicial (fundo de troco). |
| `POST` | `/api/pdv/caixa/movimentacoes` | Registra `SANGRIA` (retirada) ou `SUPRIMENTO` (reforço de troco). |
| `POST` | `/api/pdv/caixa/fechar` | Fecha caixa informando valores conferidos por meio de pagamento e calcula quebra/sobra. |
| `GET` | `/api/pdv/produtos/buscar?q=...` | Busca ultra-rápida por código de barras (match exato), SKU, nome ou aplicação veicular. |
| `POST` | `/api/pdv/vendas` | Finaliza venda de balcão: baixa estoque com `@Version`, suporta pagamento simples ou combinado (ex.: parte Dinheiro + parte PIX), gera registro de venda `BALCAO` e aciona emissão de NFC-e. |
| `POST` | `/api/pdv/vendas/{id}/cancelar` | Cancela venda de balcão (exige perfil `ADMIN` ou PIN de supervisor), repõe estoque e cancela NFC-e dentro do prazo legal. |
| `GET` | `/api/pdv/vendas/hoje` | Lista vendas da sessão de caixa atual para reimpressão de cupom ou conferência. |

### 4.4 Pagamentos Presenciais no Balcão

- **Dinheiro:** cálculo automático de troco + registro no saldo físico da sessão de caixa.
- **PIX no Balcão:** reutiliza a integração **Mercado Pago** já existente, exibindo o QR Code na tela do caixa (ou tela voltada ao cliente) com confirmação automática via webhook.
- **Cartão Débito/Crédito:**
  - *Fase inicial:* maquininha independente (operador seleciona Débito/Crédito + bandeira/parcelas e informa NSU opcional).
  - *Fase integrada:* **Mercado Pago Point API** (a API Spring Boot envia o valor direto para a maquininha Smart Point na bancada; ao passar o cartão, o webhook confirma a venda automaticamente sem erro de digitação!).

---

## 5. Arquitetura do Aplicativo Mobile (iOS e Android)

### 5.1 Escolha Tecnológica: React Native + Expo

| Critério | React Native + Expo | Flutter |
| :--- | :--- | :--- |
| **Reaproveitamento da equipe/código** | **Alto** — mesma linguagem (JavaScript/TypeScript), mesma arquitetura de consumo REST, mesmas utilidades de formatação/validação do site React. | Baixo — exige nova linguagem (Dart) e manutenção paralela. |
| **iOS + Android (base única)** | Sim — código único compilado nativamente. | Sim. |
| **Build iOS sem Mac físico** | **Sim (Expo EAS Build na nuvem)** — gera `.ipa` e `.aab` automaticamente. | Requer macOS local ou CI macOS pago (Codemagic/GitHub Actions macOS). |
| **Câmera / Leitor de Código de Barras** | Nativo via `expo-camera`. | Nativo via pacotes de câmera. |
| **Push Notifications** | Simples e unificado via `expo-notifications` (FCM + APNs). | Via Firebase Messaging. |

### 5.2 Um Único App com 3 Experiências por Nível de Acesso (`Role`)

Após o login (`POST /api/auth/login`), o aplicativo lê `user.role` do JWT e renderiza a navegação específica do usuário:

1. **Perfil `CLIENTE`:**
   - Vitrine, busca inteligente por veículo (Montadora → Modelo → Ano), histórico de buscas e recomendações personalizadas (`/api/historico/**`).
   - Carrinho sincronizado com o site (`/api/carrinho`), checkout transparente (PIX copia-e-cola com 1 toque / cartão), favoritos e **Linha do Tempo de Pedidos** em tempo real.
   - **Push Notifications nativas** para mudança de status de pedido, promoções e ofertas baseadas em buscas anteriores.

2. **Perfil `FUNCIONARIO`:**
   - **Consulta Rápida no Corredor:** lê o código de barras da caixa pela câmera do celular e mostra preço atual, promoção ativa, aplicações veiculares e estoque exato.
   - **Separação de Pedidos Online:** fila de pedidos prontos para despacho, checklist de itens bipados pela câmera e confirmação de despacho/rastreio.
   - **Recebimento/Inventário de Estoque:** entrada rápida de mercadoria ou ajuste de conferência (com log de auditoria).

3. **Perfil `ADMIN` (Dono da Empresa):**
   - **Painel Executivo Mobile:** vendas do dia separadas por canal (`Online`, `App`, `Balcão`), faturamento mensal, ticket médio e alertas de estoque crítico.
   - **Aprovações em 1 toque:** análise de devoluções pendentes, notificações push de vendas de alto valor ou fechamento de caixa com divergência.

### 5.3 Integração de Push Notifications com o Sistema Atual

Como a tabela `notificacoes` e o serviço `NotificacaoService` já estão prontos no backend:

1. O app mobile obtém o `ExpoPushToken` ao fazer login e envia para `POST /api/dispositivos/push` (salvo em `dispositivos_push`).
2. Sempre que `NotificacaoService.criarSeNaoDuplicada(...)` grava uma nova notificação (status de pedido, promoção, novidade compatível ou oferta personalizada), dispara assincronamente (`@Async`) o envio para a API do Expo Push (`https://exp.host/--/api/v2/push/send`) para todos os dispositivos ativos daquele usuário.
3. Ao tocar na notificação no celular (Android/iOS), o *deep link* abre diretamente a tela correta no app (ex.: detalhes do pedido `#0042` ou página da peça em oferta).

### 5.4 Organização de Repositório Sugerida

Quando o Mobile e o PDV iniciarem, existem duas opções limpas:

- **Monorepo (Recomendado para time pequeno):**
  ```text
  guinacarautomotive/
  ├── backend/          (ou src/ atual — Spring Boot API)
  ├── frontend/         (Site E-commerce Web + Admin — React + Vite)
  ├── pdv-desktop/      (App PDV de Balcão — React + Tauri)
  ├── mobile/           (App iOS/Android — React Native + Expo)
  ├── packages/shared/  (Funções compartilhadas: formatCurrency, masks, validators, API clients)
  └── docs/
  ```
- **Multi-repo:** manter `guinacar-mobile` em repositório separado caso a publicação mobile tenha ciclo de releases totalmente independente.

---

## 6. Integração Fiscal (NFC-e e NF-e no Brasil)

Para operar legalmente tanto no balcão quanto no e-commerce com o CNPJ da GuinaCar (`24.642.205/0001-39`), o backend **não deve** implementar comunicação direta com os webservices estaduais da SEFAZ (complexidade alta de assinatura XML, contingência e mudanças constantes de layout).

### Arquitetura Fiscal Recomendada
- Integrar o Spring Boot via REST a um **Gateway Fiscal** brasileiro consolidado:
  - **Focus NFe**, **Nuvem Fiscal** ou **PlugNotas**.
- **Fluxo automático:**
  - **Venda de Balcão (`BALCAO`):** ao confirmar pagamento, o backend solicita emissão de **NFC-e (modelo 65)** e retorna a URL do cupom DANFE NFC-e + QR Code da SEFAZ para impressão imediata na bobina 80mm.
  - **Venda Online / App (`ONLINE` / `APP`):** ao aprovar pagamento (ou ao entrar em separação), emite **NF-e (modelo 55)**, envia o XML + DANFE PDF por e-mail ao cliente e disponibiliza na tela **Meus Pedidos** (e na etiqueta do Melhor Envio!).
- **Pré-requisitos junto à contabilidade da GuinaCar:**
  1. Certificado Digital **e-CNPJ A1** (`.pfx`).
  2. Credenciamento na SEFAZ-SP para emissão de **NF-e** e **NFC-e** (código **CSC** e ID do token).
  3. Preenchimento do **NCM** (e CEST quando aplicável) no cadastro das peças.

---

## 7. Infraestrutura, Disponibilidade e Custos para Operação Omnichannel

No modo atual de desenvolvimento/homologação, o plano gratuito da Render hiberna a API após 15 minutos de inatividade (*cold start* de ~40–50s). **Para operação real com PDV de balcão e App Mobile, o backend precisa ficar 100% ativo 24/7.**

### Upgrade Recomendado de Infraestrutura

| Componente | Fase Atual (Homologação) | Produção Omnichannel (Site + Balcão + App) | Custo Mensal Estimado |
| :--- | :--- | :--- | :--- |
| **API Backend** | Render Free (hiberna) | **Render Starter/Standard** (sem hibernação) ou VPS Docker dedicada (Hetzner/DigitalOcean/AWS Lightsail) | ~US\$ 7 a US\$ 25/mês |
| **Banco de Dados** | Neon Free (0,5 GB) | **Neon Launch** (autoscaling + Point-in-Time Recovery + backups automáticos) | ~US\$ 19/mês |
| **Frontend Web (Site + Admin)** | Vercel Hobby | Vercel Hobby/Pro | US\$ 0 a US\$ 20/mês |
| **Mídia + XMLs Fiscais** | Cloudflare R2 Free (10 GB) | Cloudflare R2 (egress gratuito) | ~US\$ 0 a US\$ 5/mês |
| **Gateway Fiscal (NFC-e/NF-e)** | — | Focus NFe / Nuvem Fiscal (por faixa de notas) | ~R\$ 70 a R\$ 150/mês |
| **Publicação App Mobile** | — | Google Play (US\$ 25 taxa única) + Apple Developer (US\$ 99/ano) | ~US\$ 9/mês (rateado) |

> **Observação de resiliência no caixa:** além do backend *Always-On*, manter um monitor externo gratuito (ex.: UptimeRobot / BetterStack pingando `GET /api/health` a cada 1 min) garante alerta imediato no WhatsApp/e-mail em caso de indisponibilidade.

---

## 8. Matriz de Segurança, Permissões e Auditoria

| Funcionalidade | `CLIENTE` | `FUNCIONARIO` | `ADMIN` |
| :--- | :---: | :---: | :---: |
| Comprar no Site / App, ver linha do tempo, notificações e histórico | Sim | Sim | Sim |
| Consultar estoque/preço e separar pedidos (Web e App) | Não | Sim | Sim |
| Operar PDV de Balcão (abrir/fechar próprio caixa e vender) | Não | Sim | Sim |
| Aplicar desconto no PDV até limite configurado (ex.: 5%) | Não | Sim | Sim |
| Desconto acima do limite, cancelamento de venda no caixa ou sangria | Não | Apenas com PIN de `ADMIN` | Sim |
| Emitir/cancelar NFC-e / NF-e | Não | Emissão automática na venda | Emissão + Cancelamento |
| Ver faturamento consolidado (Online + App + Balcão), margem e fechar caixas de terceiros | Não | Não | Sim |

---

## 9. Roadmap de Desenvolvimento em Fases

### Fase 1 — Consolidação do E-commerce (Atual)
- [x] Catálogo completo com aplicações veiculares, promoções, cupons e carrinho selecionável.
- [x] Checkout Transparente (Mercado Pago) + Frete Real (Melhor Envio) + Cancelamento/Devolução 7 dias (estilo Mercado Livre).
- [x] Linha do tempo de pedidos, notificações inteligentes e histórico de visualizações/pesquisas/compras.
- [ ] Virada de credenciais para Produção (Mercado Pago, Melhor Envio, SMTP/Resend e domínio próprio).

### Fase 2 — PDV de Balcão Conectado à Nuvem
- [ ] Adicionar `sku`, `codigoBarras` (EAN-13), `ncm` e `precoCusto` em `Produto`.
- [ ] Criar entidades `CaixaSessao` e `CaixaMovimentacao` + campos de balcão em `Pedido` (`canalVenda`, `vendedor`, `troco`).
- [ ] Construir módulo `/api/pdv/**` no Spring Boot e interface rápida de PDV em React com atalhos de teclado e leitor USB.
- [ ] Migrar API para servidor *Always-On* (sem cold start).
- [ ] *(Opcional / 2B)* Empacotar PDV com **Tauri** (`.exe` Windows) para impressão térmica silenciosa, gaveta e contingência offline.

### Fase 3 — Automação Fiscal (NFC-e & NF-e) + Maquininha Integrada
- [ ] Integrar gateway fiscal (Focus NFe / Nuvem Fiscal) para emissão de NFC-e no balcão e NF-e no e-commerce.
- [ ] Integrar **Mercado Pago Point API** (opcional) para envio direto do valor à maquininha do balcão.
- [ ] Relatório consolidado no `/admin/relatorios` comparando vendas **Online × Balcão × App** e margem de lucro.

### Fase 4 — Aplicativo Mobile (iOS e Android — React Native + Expo)
- [ ] Criar app Expo conectado à mesma API REST + JWT.
- [ ] Implementar modo **Cliente** (catálogo, busca por veículo, compras, linha do tempo e Push Notifications reais via `dispositivos_push`).
- [ ] Implementar modo **Funcionário** (leitor de código de barras pela câmera para consulta e separação de pedidos) e modo **Admin** (dashboard executivo em tempo real).
- [ ] Publicar na **Google Play Store** e **Apple App Store** via Expo EAS.

### Fase 5 — Expansão Multi-Filial (Quando abrir novas unidades)
- [ ] Ativar tabelas `filiais` e `estoque_filial`, permitindo transferência de peças entre lojas e retirada na unidade mais próxima do cliente.
