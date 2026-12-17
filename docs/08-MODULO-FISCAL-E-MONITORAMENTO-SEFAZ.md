# 08 — Módulo Fiscal Antifalhas, Monitoramento SEFAZ em Tempo Real e Guarda de XML

> **Escopo:** Emissão, pré-validação preventiva, monitoramento em tempo real, tratamento de rejeições, cancelamento, inutilização de numeração, auditoria fiscal do catálogo e guarda definitiva de XMLs no PostgreSQL para **NFC-e (Modelo 65 — Balcão PDV)** e **NF-e (Modelo 55 — E-commerce)**.  
> **Emitente Padrão:** GuinaCar Autopeças · CNPJ `24.642.205/0001-39` · UF `SP` · Regime `CRT 1 (Simples Nacional)`  
> **Público deste documento:** Donos (`ADMIN`), Operadores (`FUNCIONARIO`), Contabilidade e Desenvolvedores

---

## 1. Arquitetura Antifalhas (Por que o sistema evita rejeições à toa)

A grande maioria das rejeições fiscais no varejo de autopeças acontece por **erro de cadastro** (NCM incompleto/inválido, CSOSN 500 sem CEST, CFOP interestadual em NFC-e, CPF/CNPJ com dígito errado ou endereço sem CEP na NF-e). O módulo fiscal da GuinaCar atua em **4 camadas de proteção**:

```mermaid
flowchart TD
    A["Camada 1 — Cadastro de Produto<br/>(ProdutoService + FiscalValidationService)"] -->|"Bloqueia NCM/CEST/CFOP/CSOSN/Origem inválidos<br/>Auto-preenche NCM/CEST de autopeças se vazio"| B["Catálogo Higienizado"]
    B --> C["Camada 2 — Saúde Fiscal do Catálogo<br/>(Aba Saúde Fiscal · Saneamento em 1 clique)"]
    C --> D["Camada 3 — Pré-Validação da Venda<br/>(Antes de enviar à SEFAZ / Focus NFe)"]
    D -->|"Pendência encontrada"| E["Bloqueio Preventivo Local<br/>Registra evento PRE_VALIDACAO_FALHA<br/>Nenhuma rejeição suja a SEFAZ"]
    D -->|"100% Apto"| F["Transmissão SEFAZ-SP<br/>(Focus NFe ou Modo Simulado)"]
    F -->|"cStat 100 Autorizada"| G["XML 4.00 salvo direto no PostgreSQL<br/>(notas_fiscais.xml_autorizado)"]
    F -->|"Rejeição SEFAZ"| H["Camada 4 — Central de Tratamento<br/>Diagnóstico cStat + Correção Inline + Reemissão"]
    H -->|"Nova referência única"| F
```

---

## 2. Regras Fiscais Validadas Automaticamente (`FiscalValidationService`)

### 2.1 Trava no Cadastro de Produtos (`sanitizarEValidarProdutoParaCadastro`)
Executada automaticamente em **toda criação e edição** de produto em [ProdutoService.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/service/ProdutoService.java) e nas correções rápidas do Painel Fiscal:

| Campo | Regra Aplicada | Proteção SEFAZ |
| :--- | :--- | :--- |
| **`ncm`** | Exatamente 8 dígitos numéricos, capítulo `01..97`, rejeita sequências repetidas (`00000000`, `99999999`). Se deixado em branco, preenche automaticamente pelo motor de autopeças. | Previne **Rejeição 778** (NCM inexistente) |
| **`cest`** | Quando preenchido, exige 7 dígitos válidos (segmento `01..28`). Quando `CSOSN=500` ou `CFOP=5405`, exige CEST de 7 dígitos (e auto-preenche para grupos de autopeças ST conhecidos). | Previne **Rejeição 806** (ST sem CEST) |
| **`cfop`** | Aceita apenas CFOPs de saída válidos (`5101, 5102, 5103, 5104, 5401, 5403, 5405, 5656, 5929, 5949` e equivalentes interestaduais `6xxx`). | Previne **Rejeições 382, 725 e 772** |
| **`csosn`** | Exclusivamente códigos oficiais do Simples Nacional (`CRT=1`): `101, 102, 103, 201, 202, 203, 300, 400, 500, 900`. | Previne **Rejeições 508 e 528** |
| **`origem`** | Apenas dígitos `0` a `8` (`0 = Nacional`). | Previne erro de schema XML (**215/225**) |
| **`unidadeComercial`** | 1 a 6 caracteres alfanuméricos em maiúsculo (`UN, PC, JG, KT, PAR, LT, ML, KG, CX`). | Previne falha de schema XML |

### 2.2 Regras por Modelo de Nota (Pré-Validação da Venda)
- **NFC-e (Modelo 65 — Balcão PDV):**
  - Traduz automaticamente qualquer CFOP `6xxx` para interno `5xxx` (NFC-e nunca pode ser interestadual).
  - CPF/CNPJ é opcional para Consumidor Final, **mas se informado**, passa por validação real dos 2 dígitos verificadores (CPF e CNPJ).
  - **Regra SEFAZ-SP:** vendas a partir de **R\$ 10.000,00** exigem CPF/CNPJ válido (previne **Rejeição 751**).
  - Cancelamento na SEFAZ-SP permitido em até **30 minutos** da autorização (após o prazo, orienta emitir NF-e de devolução).
- **NF-e (Modelo 55 — E-commerce / PJ):**
  - Exige destinatário completo: Nome/Razão Social (≥ 2 caracteres), CPF ou CNPJ válido (dígitos verificadores reais), CEP válido (8 dígitos), Logradouro, Cidade e UF válida (27 UFs).
  - Traduz automaticamente CFOP interno para interestadual quando UF destino ≠ UF emitente (`SP`): `5102 → 6102`, `5405 → 6404`.
- **Coerência Matemática:** confere quantidade > 0, preço unitário > 0, desconto por item < valor bruto do item e total > 0 (previne **Rejeições 564 e 610**).

---

## 3. Persistência Definitiva de XMLs no PostgreSQL

Para garantir conformidade legal (guarda obrigatória por **5 anos**) sem depender do disco efêmero do Render:
- **`notas_fiscais.xml_autorizado` (`TEXT`):** armazena o XML oficial completo (`<nfeProc versao="4.00">`) no momento da autorização (tanto em modo `SIMULADO` quanto baixado automaticamente da Focus NFe em `HOMOLOGACAO`/`PRODUCAO`).
- **`notas_fiscais.xml_cancelamento` (`TEXT`):** armazena o XML do evento `110111` (`<procEventoNFe>`) ao cancelar.
- **`notas_fiscais_inutilizacoes.xml_inutilizacao` (`TEXT`):** armazena o XML homologado (`<procInutNFe>`) de cada faixa inutilizada.
- **Volume estimado:** cada XML ocupa apenas **5 KB a 15 KB** (~10 MB para 1.000 notas) — cabe com folga no plano atual do PostgreSQL Neon.
- **Pacote Contábil (`.zip`):** o endpoint `GET /api/admin/notas-fiscais/xml-lote?inicio=...&fim=...&modelo=...` empacota todos os XMLs do período em pastas `autorizadas/`, `canceladas/` e `inutilizadas/` + `RESUMO-CONTABILIDADE.txt` pronto para envio ao contador.

---

## 4. Painel de Monitoramento Fiscal em Tempo Real (`/admin/notas-fiscais`)

Integrado ao menu lateral ERP em **Fiscal & Relatórios → Notas Fiscais**, o painel ([AdminNotasFiscais.jsx](file:///c:/Software%20Projects/guinacarautomotive/frontend/src/pages/admin/AdminNotasFiscais.jsx)) oferece atualização automática (**Ao Vivo** a cada 5s, 10s ou 30s, com pausa inteligente ao abrir modais de edição), **6 KPIs clicáveis** e **5 abas operacionais**:

| Aba / Rota URL | Finalidade |
| :--- | :--- |
| **1. Monitor em Tempo Real** (`?tab=MONITOR`) | Lista todas as NFC-e e NF-e com `cStat`, chave de 44 dígitos (com cópia rápida), indicador `● XML PostgreSQL`, download individual do `.xml`, DANFE, consulta SEFAZ, timeline de eventos por nota, cancelamento e **Feed de Eventos Fiscais em Tempo Real** no rodapé. |
| **2. Tratar Rejeições** (`?tab=REJEICOES`) | Fila dedicada de notas `REJEITADA`. Exibe o **Diagnóstico Automático SEFAZ** (base com 20+ códigos `cStat`: `204, 209, 215, 225, 232, 237, 297, 321, 382, 508, 528, 539, 564, 610, 725, 751, 772, 778, 805, 806, 865, 938`), abre o modal com pré-validação ao vivo, permite **corrigir o produto ou o destinatário direto na tela** e clicar em **Reemitir Nota** (gera nova referência única evitando duplicidade `204/539`). |
| **3. Vendas sem Nota** (`?tab=PENDENTES`) | Lista vendas concluídas do Balcão (PDV) e E-commerce sem nota ativa, mostrando selo **Pronta p/ SEFAZ** ou quantidade de pendências para emissão em 1 clique ou correção imediata. |
| **4. Cancelamentos & Inutilizações** (`?tab=INUTILIZACOES`) | Formulário oficial para **Inutilizar Faixa de Numeração** (Modelo 65/55, Série, Ano, Nº Inicial/Final, Justificativa ≥ 15 caracteres, com trava contra sobreposição de faixas já homologadas) + tabela de faixas inutilizadas + tabela de notas canceladas com download de XML. |
| **5. Saúde Fiscal do Catálogo** (`?tab=CATALOGO`) | Escaneia 100% dos produtos ativos, exibe percentual de prontidão para SEFAZ, detalha erros e sugestões tributárias por produto, oferece edição inline e botão **Corrigir Todos Automaticamente** (saneamento em lote pelo motor de autopeças). |

---

## 5. Endpoints REST do Módulo Fiscal (`/api/admin/notas-fiscais/**`)

| Método | Endpoint | Permissão | Função |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/admin/notas-fiscais/status-integracao` | `ADMIN`, `FUNCIONARIO` | Status do gateway (`SIMULADO` / `FOCUS_NFE`), ambiente, CNPJ/UF/CRT. |
| `GET` | `/api/admin/notas-fiscais/monitor` | `ADMIN`, `FUNCIONARIO` | Payload consolidado em tempo real (KPIs, rejeitadas com diagnóstico, últimos 40 eventos, saúde do catálogo). |
| `GET` | `/api/admin/notas-fiscais` | `ADMIN`, `FUNCIONARIO` | Listagem paginada filtrável por `modelo`, `status` e `busca` (número, chave, referência, `cStat`, cliente, pedido). |
| `GET` | `/api/admin/notas-fiscais/pedido/{pedidoId}` | `ADMIN`, `FUNCIONARIO` | Notas vinculadas a uma venda específica. |
| `GET` | `/api/admin/notas-fiscais/{id}/eventos` | `ADMIN`, `FUNCIONARIO` | Linha do tempo completa de eventos da nota. |
| `GET` | `/api/admin/notas-fiscais/pre-validar/{pedidoId}` | `ADMIN`, `FUNCIONARIO` | Pré-validação ao vivo da venda (erros, alertas, destinatário e itens editáveis). |
| `GET` | `/api/admin/notas-fiscais/vendas-sem-nota` | `ADMIN`, `FUNCIONARIO` | Fila de vendas concluídas pendentes de emissão (`canal=TODOS|BALCAO|ONLINE`). |
| `POST` | `/api/admin/notas-fiscais/emitir` | `ADMIN`, `FUNCIONARIO` | Pré-valida e emite NFC-e (65) ou NF-e (55), salvando o XML no PostgreSQL. |
| `POST` | `/api/admin/notas-fiscais/{id}/reemitir` | `ADMIN`, `FUNCIONARIO` | Reemite nota rejeitada após correção com nova referência única e incremento de tentativas. |
| `POST` | `/api/admin/notas-fiscais/{id}/consultar` | `ADMIN`, `FUNCIONARIO` | Consulta status atualizado na Focus NFe / SEFAZ e baixa o XML se autorizada. |
| `POST` | `/api/admin/notas-fiscais/sincronizar-processando` | `ADMIN`, `FUNCIONARIO` | Sincroniza em lote todas as notas com status `PROCESSANDO`. |
| `POST` | `/api/admin/notas-fiscais/{id}/cancelar` | `ADMIN` | Cancela nota autorizada (justificativa ≥ 15 chars, trava 30 min para NFC-e real) e salva XML de cancelamento. |
| `PATCH` | `/api/admin/notas-fiscais/corrigir-produto/{produtoId}` | `ADMIN`, `FUNCIONARIO` | Correção fiscal rápida (NCM, CEST, CFOP, CSOSN, Origem, Unidade) com validação estrita. |
| `PATCH` | `/api/admin/notas-fiscais/corrigir-pedido/{pedidoId}` | `ADMIN`, `FUNCIONARIO` | Correção rápida de destinatário (Nome, CPF/CNPJ, CEP, Endereço, UF) na venda. |
| `GET` | `/api/admin/notas-fiscais/auditoria-catalogo` | `ADMIN`, `FUNCIONARIO` | Auditoria preventiva de todos os produtos ativos (`somentePendencias=true|false`). |
| `POST` | `/api/admin/notas-fiscais/auditoria-catalogo/corrigir-todos` | `ADMIN` | Saneamento automático em lote dos produtos com pendências fiscais. |
| `GET` | `/api/admin/notas-fiscais/inutilizacoes` | `ADMIN`, `FUNCIONARIO` | Histórico de faixas numéricas inutilizadas. |
| `POST` | `/api/admin/notas-fiscais/inutilizar` | `ADMIN` | Inutiliza faixa de numeração (justificativa ≥ 15 chars, sem sobreposição) e salva XML `<procInutNFe>`. |
| `GET` | `/api/admin/notas-fiscais/{id}/xml` | `ADMIN`, `FUNCIONARIO` | Download individual do arquivo `.xml` direto do PostgreSQL. |
| `GET` | `/api/admin/notas-fiscais/xml-lote` | `ADMIN` | Download do pacote contábil `.zip` (`inicio`, `fim`, `modelo`) direto do PostgreSQL. |

---

## 6. Como Ativar Emissão Real na SEFAZ-SP (Quando Desejar)

Enquanto a loja optar por não emitir nota real, mantenha `FISCAL_PROVIDER=SIMULADO` (padrão) — vendas, PDV, estoque e relatórios operam normalmente.

Para ativar a transmissão real na SEFAZ-SP via **Focus NFe**:
1. Cadastre a empresa na Focus NFe, suba o **Certificado Digital A1 (`.pfx`)** e informe o **ID + Código CSC** (gerado gratuitamente no Portal da NFC-e da SEFAZ-SP).
2. No Render (*Environment*), configure:
   - `FISCAL_PROVIDER=FOCUS_NFE`
   - `FOCUS_NFE_TOKEN=<token_da_conta>`
   - `FOCUS_NFE_AMBIENTE=homologacao` *(teste primeiro em homologação; depois mude para `producao`)*
   - `FISCAL_EMITENTE_CNPJ=24642205000139`
   - `FISCAL_EMITENTE_UF=SP`
   - `FISCAL_EMITENTE_CRT=1`
3. Acesse `/admin/notas-fiscais?tab=CATALOGO` e clique em **Corrigir Todos Automaticamente** para garantir **100% de Saúde Fiscal do Catálogo** antes da primeira emissão real.

---

## 7. Testes Automatizados da Camada Fiscal

A suíte automatizada em JUnit 5 + Mockito valida **13 cenários críticos** sem depender de rede externa:
- **[FiscalValidationServiceTest.java](file:///c:/Software%20Projects/guinacarautomotive/src/test/java/guinacar/guinacarautomotive/service/FiscalValidationServiceTest.java)** (7 testes): validação de CNPJ/CPF/NCM/CEST/CFOP/CSOSN/Origem/UF/CEP, tradução automática de CFOP interno/interestadual/NFC-e, trava preventiva no cadastro de produto, pré-validação NFC-e (incluindo regra SP R\$ 10.000,00 e bloqueio ST sem CEST), pré-validação NF-e Modelo 55, diagnóstico de rejeições SEFAZ (`778`, `806`, `237`, `297`) e auditoria do catálogo.
- **[NotaFiscalServiceTest.java](file:///c:/Software%20Projects/guinacarautomotive/src/test/java/guinacar/guinacarautomotive/service/NotaFiscalServiceTest.java)** (6 testes): bloqueio preventivo com log `PRE_VALIDACAO_FALHA`, emissão com chave de 44 dígitos + XML 4.00 salvo no PostgreSQL, reemissão de nota rejeitada com nova referência, cancelamento com XML `<procEventoNFe>`, inutilização de faixa com bloqueio de sobreposição e geração de pacote contábil `.zip`.

Comando para executar:
```powershell
.\mvnw.cmd test "-Dtest=FiscalValidationServiceTest,NotaFiscalServiceTest"
```
