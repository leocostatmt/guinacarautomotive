# 06 — Manual Operacional: Donos da GuinaCar, Funcionários e Mecânicos (Versão 4.2)

> **Versão da Documentação:** `v4.2` · Dezembro/2026  
> **Público deste documento:** Proprietários (`ADMIN`), Equipe de Balcão/Caixa/Estoque (`FUNCIONARIO`) e Mecânicos (`FUNCIONARIO` com flag `Mecânico`)  
> **Endereço do Sistema:** `https://guinacarautomotive.vercel.app` · **PDV Balcão:** `/pdv` (ou aplicativo `.exe` instalado nos caixas)

---

## 1. Acesso, Menu ERP e Permissões

1. Faça login em `/login` com sua conta individual (**nunca compartilhe a senha do Admin**):
   - **Donos (`ADMIN`)** entram direto no **Dashboard Geral (`/admin`)**.
   - **Funcionários de Loja (`FUNCIONARIO`)** entram direto no **Painel da Loja (`/admin/pedidos`)**.
   - **Mecânicos (`FUNCIONARIO` marcado como Mecânico)** entram direto no **Painel da Oficina (`/admin/oficina` — Carros na Oficina)**.
2. **Navegação Padrão ERP (Desktop, Tablet e Celular):** o menu lateral esquerdo organiza todas as telas em grupos expansíveis (**Operação & Vendas**, **Catálogo & Comercial**, **Pessoas & Acesso**, **Fiscal & Relatórios**) e permite alternar em 1 clique entre **`Autopeças` ⇄ `Oficina`**.
   - Em **tablets e celulares** (ex.: mecânico no box), o menu lateral recolhe automaticamente em um botão compacto **"Menu"** no topo para que o pátio e as Ordens de Serviço apareçam imediatamente sem rolagem longa.
   - Use a caixa **"Buscar tela ou função..."** no topo do menu para encontrar qualquer tela em segundos (ex.: digite `xml`, `clube`, `rejeição`, `caixa`, `fornecedor`).
   - O topo de cada tela exibe o **caminho de localização (breadcrumb)** (`Central Admin › Módulo › Subaba`) e o **relógio ao vivo de Brasília**.

### Matriz de Permissões

| Módulo / Ação | Dono (`ADMIN`) | Funcionário (`FUNCIONARIO`) |
| :--- | :---: | :---: |
| **PDV de Balcão (`/pdv` / `.exe`)** — Vendas, Scanner `[F3]`, Estoque `[F9]`, Orçamentos `[F7]`, Retiradas `[F10]` | Sim (desc. livre) | Sim (desc. até 5%; acima exige senha `ADMIN`) |
| **Dashboard Executivo, Resumo & Gestão PDV, Relatórios e Planilhas `.xlsx`** | Sim | Não |
| **Pedidos & Envios E-commerce (`/admin/pedidos`)** | Sim | Sim |
| **Produtos (`/admin/produtos`)** — Cadastro, IA, Importação XML NF-e, Estoque | Sim | Sim *(sem exclusão)* |
| **Fornecedores, Promoções/Clube GuinaCar, Cupons, Clientes e Funcionários** | Sim | Não |
| **Central Fiscal (`/admin/notas-fiscais`)** — Monitor, Emissão, Pré-validação, Correção de Cadastro | Sim | Sim |
| **Central Fiscal** — Cancelar Nota, Inutilizar Faixa, Saneamento em Lote e Lote XML `.zip` | Sim | Não |

---

## 2. Rotina Oficial Diária do PDV de Balcão (`PDV 1` e `PDV 2`)

O PDV opera com **2 terminais independentes** (`PDV 1` e `PDV 2`) e guia o operador por uma **linha do tempo visual de 5 etapas**:

1. **Escolha do Terminal:** ao abrir `/pdv` (ou o `.exe`), selecione em qual caixa vai trabalhar (**PDV 1** ou **PDV 2**).
2. **Etapa 1 — Abertura do Dia Operacional:** no início do expediente, clique em **"Abrir Dia do PDV"**.
3. **Etapa 2 — Entrada de Operador:** informe o **Fundo de Troco inicial em dinheiro** na gaveta manual e abra seu turno.
4. **Etapa 3 — Operação de Vendas & Troca de Turno:**
   - **Bipar para vender:** passe o leitor de código de barras ou busque por nome/SKU/código.
   - **Barra Superior Enxuta (`Mais Funções`):** no topo do PDV ficam visíveis apenas as ações imediatas do balcão (**Consultar Peça `[F3]`**, **OS Oficina** e **Saída / Troca Turno**). Todas as ferramentas complementares (*Estoque `[F9]`*, *Retiradas do Site `[F10]`*, *Orçamentos `[F7]`*, *Vendas em Espera `[F5]`*, *Vendas deste Turno*, *Sangria / Suprimento* e *Som do Leitor*) ficam agrupadas no menu rápido **`Mais Funções ▾`** (e continuam respondendo aos atalhos `F2`–`F12`).
   - **Prévia Completa:** clique no olho do item para visualizar custo, margem, fotos e aplicações em pop-up (somente leitura).
   - **Desconto:** aplique desconto no item individual ou no total (selecionando um motivo pré-cadastrado; acima de 5% para funcionários solicita senha de um `ADMIN`).
   - **Pagamento (`[F12]`):** Dinheiro (com cálculo de troco), PIX Dinâmico (QR Code Mercado Pago), Cartão Débito/Crédito ou **Pagamento Misto**.
   - **Troca de Turno:** se outro operador assumir o mesmo caixa durante o dia, clique em **Trocar Operador**, informe a conferência da gaveta do turno que sai e o próximo operador assume o mesmo PDV sem encerrar o dia.
5. **Etapa 4 — Fechamento do Turno (Saída do Operador):** ao fim do turno, conte o dinheiro da gaveta manual e informe o valor conferido (o sistema calcula automaticamente se bateu exato, sobrou ou faltou).
6. **Etapa 5 — Redução Z do Dia:** no encerramento do expediente da loja, com todos os turnos fechados, clique em **Executar Redução Z** para selar o movimento do dia e imprimir o resumo consolidado (`RZ-...`).

---

## 3. Cadastro Inteligente de Produtos, Markup e Importação de XML NF-e (`/admin/produtos`)

### 3.1 Cadastro com IA + Markup sobre Custo
1. Clique em **+ Novo Produto** (ou atalho no menu ERP).
2. Na barra azul de **Preenchimento Inteligente**, digite o nome/código OEM da peça (ex.: *Pastilha de Freio Cobreq N-1234*) e clique em **Preencher com IA**: o sistema consulta o **Google Gemini (Free Tier)** ou o **Motor Local de Autopeças** para sugerir **NCM, CEST, CFOP, CSOSN, especificações técnicas, descrição e aplicações veiculares**.
3. **Cadastro Organizado em 5 Abas Limpas:**
   - **Essencial & Preço:** apenas o que você usa todo dia (Nome, Fabricante, Categoria, Custo + Markup `%` → Preço de Venda automático em 2 casas, Estoque/Localização, Código de Barras EAN/SKU e Descrição).
   - **Fotos, Especificações e Aplicações:** foto de capa automática em 1 clique (ou `Ctrl+V`), specs técnicas e veículos compatíveis.
   - **Fiscal & Frete:** dados tributários (`NCM`, `CEST`, `CFOP`, `CSOSN`, `Origem`, `Unidade`) já pré-preenchidos ou sugeridos pela IA, peso/dimensões do Melhor Envio e fornecedor — separados para não poluir o cadastro rápido.
4. **Trava Fiscal Automática:** o sistema valida NCM (8 dígitos), CEST (7 dígitos quando ST), CFOP, CSOSN e Origem no momento de salvar, impedindo cadastros quebrados.

### 3.2 Importação de XML NF-e de Compra (Caixas → Unidades)
1. Acesse **Produtos → + Importar XML NF-e** e selecione o arquivo `.xml` enviado pelo fornecedor/distribuidora.
2. O sistema lê automaticamente o fornecedor (podendo criá-lo na hora), todos os itens, NCM/CEST/EAN e custos.
3. **Conversão de Caixa para Unidade:** quando o distribuidor fatura em embalagem fechada (`CX`, `FD`, `PCT`, ex.: *Caixa com 12 litros de óleo*), o importador detecta e ativa automaticamente o fracionamento para **venda por unidade (`UN`)**, dividindo o preço de custo por 12 e multiplicando o estoque por 12! Você também pode ajustar o fator ou alternar entre **Unidade / Embalagem** e definir **Markup global ou individual por item**.

---

## 4. Pedidos & Envios do E-commerce (`/admin/pedidos`)

As vendas do site ficam **100% separadas** das vendas do PDV de balcão:
1. Abra **Pedidos & Envios → Fila de Envios do Dia**.
2. Imprima o **Romaneio de Separação**, separe as peças e altere para **Em Separação**.
3. Poste pelo Melhor Envio/Correios (ou separe para **Retirada na Loja** — o operador do PDV também consegue dar baixa em `[F10] Retiradas`).
4. Clique em **Despachar**, informe transportadora e código de rastreio (dispara e-mail automático ao cliente).
5. Caso o cliente solicite devolução, analise em **Pedidos & Envios → Devoluções Solicitadas**.

---

## 5. Monitoramento Fiscal em Tempo Real (`/admin/notas-fiscais`)

Consulte o guia detalhado no **[Doc 08 — Módulo Fiscal & Monitoramento SEFAZ](./08-MODULO-FISCAL-E-MONITORAMENTO-SEFAZ.md)**. Rotina recomendada:
1. **Antes de ativar notas fiscais reais:** abra **Saúde Fiscal do Catálogo** e clique em **Corrigir Todos Automaticamente** para deixar **100%** dos produtos prontos para a SEFAZ.
2. **Acompanhamento diário:** na aba **Monitor em Tempo Real** (atualização ao vivo a cada 5s/10s/30s), acompanhe notas autorizadas, em processamento, canceladas e o feed de eventos.
3. **Se ocorrer alguma rejeição:** clique no card vermelho **Rejeitadas** (aba **Tratar Rejeições**), leia o diagnóstico SEFAZ automático, clique em **Corrigir Cadastro & Reemitir**, ajuste o produto ou destinatário direto na tela e clique em **Reemitir Nota Agora**.
4. **Fechamento mensal para o Contador:** clique em **Lote XML (.zip)**, selecione o mês e envie o arquivo compactado (com todos os XMLs salvos no PostgreSQL) para a contabilidade.

---

## 6. Exclusivo para Donos (`ADMIN`): Resumo PDV, Clube GuinaCar e Planilhas

- **Resumo & Gestão PDV (`/admin/pdv-auditoria`):**
  - *Log de Vendas & Consistência:* confira diariamente as **7 verificações automáticas** de consistência (Vendas × Caixas, Conferência de Gavetas, Integridade de Cupons, Cobertura Fiscal, Turnos, Cancelamentos e Redução Z) filtrando por data e `Todos os PDVs / PDV 1 / PDV 2`.
  - *Resumo do Dia & Relatórios:* visualize totais separados do **PDV 1** e **PDV 2**, expanda cada venda para ver itens, quantidades e descontos, e analise horários de pico e formas de pagamento.
- **Clube GuinaCar (`/admin/promocoes`):** marque uma promoção como **Exclusiva Clube GuinaCar**, visualize a prévia do e-mail e dispare ofertas diretamente para os clientes cadastrados ativos.
- **Relatórios & Planilhas (`/admin/relatorios`):** filtre por canal (**E-commerce**, **Balcão PDV 1/2** ou **Consolidado**) e baixe qualquer módulo em **Excel (`.xlsx`) / CSV** ou o **Backup Completo (13 abas)**.

---

## 7. Checklist Oficial de Go-Live (Produção)

- [ ] **1. Senha do Admin:** alterar senha inicial de `admin@guinacar.com.br` em `/minha-conta`.
- [ ] **2. Render Starter (~US\$ 7/mês):** remover hibernação para PDV instantâneo e webhooks confiáveis.
- [ ] **3. Mercado Pago Produção:** preencher `MERCADOPAGO_*` e `ALLOW_SIMULATED_PAYMENT_CONFIRMATION=false`.
- [ ] **4. Melhor Envio Produção:** preencher `MELHORENVIO_TOKEN`, `MELHORENVIO_SANDBOX=false` e `MELHORENVIO_WEBHOOK_SECRET`.
- [ ] **5. E-mail (Resend):** configurar DNS do domínio e `MAIL_*` no Render (ativa também o disparo do Clube GuinaCar).
- [ ] **6. IA Gemini (Grátis):** manter `GEMINI_API_KEY` configurada no Render para cadastro inteligente de peças.
- [ ] **7. PDV Desktop `.exe`:** instalar o executável nas máquinas de caixa (PDV 1 e PDV 2) e testar leitor USB + impressora térmica 80mm.
- [ ] **8. Saúde Fiscal 100%:** executar auditoria em `/admin/notas-fiscais?tab=CATALOGO` (e quando decidir emitir nota real na SEFAZ-SP, configurar `FISCAL_PROVIDER=FOCUS_NFE` + `FOCUS_NFE_TOKEN` + Certificado A1 + CSC).
