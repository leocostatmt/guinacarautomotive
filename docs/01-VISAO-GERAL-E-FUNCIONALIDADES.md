# 01 — Visão Geral e Funcionalidades do Sistema (Versão 4.2)

> **Versão da Documentação:** `v4.2` · Dezembro/2026  
> **Sistema:** GuinaCar Autopeças — Plataforma Omnichannel (E-commerce, PDV de Balcão Multi-Terminal, Central Admin ERP, Oficina Mecânica & Fiscal)  
> **Razão Social / CNPJ:** GuinaCar Autopeças · `24.642.205/0001-39`  
> **Endereço Físico:** Rua Iguape, 7 — Jardim Maria Helena, Barueri/SP (CEP `06417-010`)  
> **Fuso Horário Oficial:** Horário de Brasília (`America/Sao_Paulo`) com relógio em tempo real em todo o sistema  
> **Público deste documento:** Donos da GuinaCar, Funcionários e Desenvolvedores

---

## 1. O que é o sistema GuinaCar Automotive

O **GuinaCar Automotive** é uma plataforma unificada (**núcleo único em nuvem**) composta por **4 pilares totalmente integrados**:

1. **Loja Virtual (`/`, `/catalogo`, `/checkout`):** vitrine automotiva onde clientes e oficinas pesquisam peças pelo veículo (*Montadora → Modelo → Ano*), calculam frete pelo Melhor Envio, aproveitam promoções/Clube GuinaCar/cupons, pagam via **PIX, Cartão de Crédito ou Boleto** e acompanham entregas e devoluções.
2. **PDV de Balcão Multi-Terminal (`/pdv` e executável `.exe` Windows em `pdv-desktop/`):** frente de caixa profissional para a loja física com separação independente de **PDV 1** e **PDV 2**, fluxo guiado em 5 etapas (Abertura do Dia → Entrada de Operador → Vendas/Troca de Turno → Fechamento → Redução Z), leitor de código de barras (vendas e consulta rápida `[F3]`), prévia de produto, desconto por item/global, PIX dinâmico, orçamentos, estoque e impressão térmica 80mm.
3. **Central Admin ERP (`/admin/**`):** painel gerencial com **menu lateral expansível padrão ERP**, busca rápida de telas e breadcrumb de localização — cobrindo Dashboard, Resumo & Consistência PDV, Pedidos & Envios (separados do balcão), Produtos (com IA Gemini + Importação XML NF-e), Fornecedores, Promoções & Clube GuinaCar, Clientes, Funcionários, Notas Fiscais e Relatórios com exportação Excel/CSV (`.xlsx` · 13 abas).
4. **Central Fiscal Antifalhas & Monitoramento em Tempo Real (`/admin/notas-fiscais`):** motor preventivo de validação tributária (`NCM`, `CEST`, `CFOP`, `CSOSN`, `Origem`), monitoramento ao vivo de autorizações/rejeições/cancelamentos/inutilizações, tratamento de rejeições com correção inline + reemissão e guarda definitiva de XMLs no PostgreSQL com exportação `.zip` para a contabilidade.

---

## 2. Perfis de Acesso (RBAC)

O sistema possui **3 perfis** aplicados no backend (Spring Security + JWT) e no frontend (`PrivateRoute` / `AdminRoute`):

| Perfil (`Role`) | Quem usa | O que pode acessar |
| :--- | :--- | :--- |
| **`USER`** | Clientes e oficinas | Vitrine, catálogo veicular unificado (com chips de 1 clique da **Minha Garagem**), carrinho, checkout animado em 4 etapas, Minha Conta organizada em 3 abas (*Perfil & Foto*, *Endereços* e *Senha & Segurança*), Meus Pedidos, Central Global de Atendimento (Chat guiado em 4 etapas), Favoritos, Notificações e Clube GuinaCar. |
| **`FUNCIONARIO` *(Loja / Caixa / Estoque)*** | Operadores de caixa, balcão e estoque | Ao entrar, é direcionado ao **Painel da Loja (`/admin/pedidos`)**. Acessa tudo do cliente + **PDV de Balcão (`/pdv`)** com barra contextual limpa, **Pedidos & Envios**, **Atendimento & Chat**, **Produtos** (exceto exclusão), **Oficina** e **Monitoramento Fiscal** (emissão, pré-validação e correção; sem cancelamento/inutilização). |
| **`FUNCIONARIO` *(com `mecanico = true`)*** | Mecânicos e técnicos do Centro Automotivo | Ao entrar, é direcionado automaticamente ao **Painel da Oficina (`/admin/oficina` — Carros na Oficina)**! Gerencia Pátio/Kanban de Boxes, Agendamentos Online, Ordens de Serviço (Linha do Tempo de 5 etapas, Inspeção Semáforo, peças e fotos), Veículos e Chat com Clientes. |
| **`ADMIN`** | Donos / Diretoria | Ao entrar, cai no **Dashboard Executivo (`/admin`)**. **Acesso irrestrito:** Resumo & Gestão PDV, Fornecedores, Promoções/Clube GuinaCar/Cupons, Clientes PF/CNPJ, Funcionários/Mecânicos, Tabela de Serviços da Oficina, Cancelamento/Inutilização/Lote XML `.zip`, Relatórios da Loja e da Oficina e Exportação `.xlsx`. |

---

## 3. Funcionalidades da Loja Virtual (E-commerce)

### 3.1 Vitrine, Catálogo Veicular e Descoberta
- **Home Page animada (Scroll-Driven):** banners promocionais, categorias automotivas, destaques com promoções vigentes e identidade visual escura (`#0b0b0c` / `#e0122a`).
- **Busca Inteligente por Veículo (`/catalogo`):** cruza **24 montadoras** e **236+ modelos** brasileiros (*Montadora → Modelo → Ano*), além de busca textual (nome, fabricante, SKU, código de barras, descrição), filtro por categoria e ordenação por preço.
- **Página do Produto (`/produto/:slug`):** galeria multi-fotos (R2), promoções ativas (incluindo selos exclusivos **Clube GuinaCar**), alerta de estoque baixo (≤ 5) / esgotado, especificações técnicas, aplicações veiculares ricas e simulador de frete por CEP.

### 3.2 Conta, Carrinho, Checkout e Pós-Venda
- **Autenticação & Segurança:** validação real de CPF (2 dígitos verificadores), senha forte (mín. 8 chars), JWT stateless (24h), BCrypt, recuperação de senha por e-mail e sininho de notificações em tempo real.
- **Carrinho & Checkout em 4 Etapas (`/checkout`):**
  1. **Entrega:** ViaCEP automático, cotação dinâmica **Melhor Envio** (baseada em peso/dimensões reais da embalagem), frete grátis acima de R\$ 300,00 ou **Retirada na Loja Física (Barueri/SP — grátis)**.
  2. **Pagamento:** **PIX** (5% de desconto, QR Code real + polling a cada 5s), **Cartão de Crédito** (até 12x, tokenização SDK v2 PCI-DSS) ou **Boleto Bancário**.
  3. **Recálculo Exclusivo no Servidor:** preço, promoção, cupom, desconto PIX e frete são sempre recalculados no backend com reserva otimista (`@Version`).
  4. **Pós-Venda (`/meus-pedidos` e `/minhas-mensagens`):** timeline de 5 etapas, rastreio, **Chat estilo Mercado Livre direto com a Loja** (com opções clicáveis de primeiro atendimento e envio de fotos), cancelamento antes do envio (estorno automático) e **solicitação de troca/devolução** analisada pelo Admin.
- **Foto de Perfil para Todos os Usuários (`/minha-conta`):** clientes, funcionários, mecânicos e administradores podem adicionar, trocar (clique ou arrastar e soltar) ou remover sua foto de perfil (JPG/PNG/WEBP até 5 MB), refletida na barra superior, menus da conta/admin, listagens e bolhas do chat.
- **Páginas Legais (CDC + LGPD):** `/politica-de-trocas`, `/politica-de-privacidade`, `/termos-de-uso`, `/sobre` e `/contato`.

---

## 4. Funcionalidades do PDV de Balcão (`/pdv` e `.exe` Desktop)

- **Multi-Terminal Independente (`PDV 1` e `PDV 2`):** seleção clara do terminal antes do expediente, com abertura do dia, turnos e Redução Z independentes por máquina.
- **Rotina Oficial Guiada em 5 Etapas:**
  1. **Abertura do Dia Operacional** do terminal escolhido;
  2. **Entrada de Operador** (fundo de troco inicial em dinheiro);
  3. **Frente de Vendas & Troca de Turno** (troca rápida de operador no mesmo PDV sem encerrar o dia);
  4. **Fechamento de Turno / Saída de Operador** (conferência de gaveta manual com cálculo de sobra/falta);
  5. **Redução Z do Dia** (consolidação oficial com código `RZ-...` e impressão do relatório de encerramento).
- **Agilidade de Varejo:**
  - Leitor de código de barras USB para **bipar direto na venda** (com bip sonoro estilo varejo) e modo **Consultar Peça `[F3]`** (exibe foto, estoque, localização na prateleira, preço, specs, referências e aplicações sem sair do PDV).
  - **Prévia Completa do Produto** em pop-up (somente leitura) com margem, custo, venda, fotos e aplicações.
  - **Desconto por Item e Desconto Global** com motivos pré-cadastrados e senha de gerente obrigatória acima de 5% para funcionários.
  - **Pagamentos:** Dinheiro (com cálculo de troco), PIX Dinâmico (QR Code Mercado Pago), Débito, Crédito e **Pagamento Misto** (ex.: parte Dinheiro + parte PIX).
  - **Rotinas integradas no caixa:** Consulta/Ajuste de Estoque `[F9]`, Retiradas Online `[F10]`, Orçamentos / Pré-venda `[F7]`, Troca/Devolução, Cancelamento com motivo, Reimpressão de cupom térmico 80mm e emissão de NFC-e.
- **Aplicativo Desktop Windows (`pdv-desktop/`):** empacotado em Electron (instalador + portátil `.exe`), sem conflito de sessão com a Central Admin aberta no navegador.

---

## 5. Funcionalidades da Central Admin ERP (`/admin/**`)

O menu lateral expansível ([AdminLayout.jsx](file:///c:/Software%20Projects/guinacarautomotive/frontend/src/components/AdminLayout.jsx)) agrupa todos os módulos em 4 seções com **busca rápida de telas** e **breadcrumb**:

1. **Operação & Vendas:**
   - **Dashboard Executivo (`/admin`):** KPIs de faturamento (separando Online × Balcão), alertas de estoque baixo e pedidos recentes.
   - **Resumo & Gestão PDV (`/admin/pdv-auditoria`):** 6 subabas com filtros corrigidos de data e terminal (`Todos os PDVs` / `PDV 1` / `PDV 2`): *Log de Vendas & Consistência* (7 verificações automáticas diárias), *Resumo do Dia & Relatórios* (totais separados por PDV + vendas expansíveis item a item), *Relatório de Operadores*, *Histórico de Vendas*, *Sessões de Caixa* e *Logs de Auditoria*.
   - **Pedidos & Envios (`/admin/pedidos`):** exclusivamente vendas **E-commerce** (nunca misturadas com o balcão), com Fila de Envios do Dia, Romaneio, Despacho/Rastreio, botão **Chat com Cliente** e Gestão de Devoluções.
   - **Atendimento & Chat (`/admin/atendimento`):** central unificada de mensagens estilo Mercado Livre (Pedidos da Loja + Ordens de Serviço da Oficina) com contador de não lidas ao vivo, filtros por canal, respostas rápidas em 1 clique e **Configurador de Mensagens Automáticas** (exclusivo `ADMIN`, com prévia ao vivo, boas-vindas, horário, opções clicáveis de primeiro atendimento e acionamento opcional da equipe humana).
2. **Catálogo & Comercial:**
   - **Produtos (`/admin/produtos`):** cadastro em 4 abas (Dados Gerais + **Markup sobre Custo**, Fotos R2, Specs, Aplicações Veiculares), **Preenchimento Inteligente com Google Gemini IA + Motor Local Autopeças (R\$ 0,00)** e **Importador de XML NF-e de Compra** (com conversão automática de caixa `CX`/`FD`/`PCT` para unidade `UN` e markup global/individual).
   - **Fornecedores (`/admin/fornecedores`):** gestão completa de distribuidoras (CNPJ, IE, representante, WhatsApp, prazo, condição de pagamento) vinculada aos produtos.
   - **Promoções & Cupons (`/admin/promocoes`):** campanhas de vitrine, **Clube GuinaCar** (ofertas exclusivas para clientes cadastrados com prévia e disparo por e-mail) e cupons promocionais.
3. **Pessoas & Acesso:**
   - **Clientes (`/admin/clientes`)** e **Funcionários (`/admin/funcionarios`)**: busca, filtros por status, controle de acesso e criação/edição.
4. **Fiscal & Relatórios:**
   - **Central Fiscal em Tempo Real (`/admin/notas-fiscais`):** 5 subabas (*Monitor em Tempo Real*, *Tratar Rejeições*, *Vendas sem Nota*, *Cancelamentos & Inutilizações*, *Saúde Fiscal do Catálogo*) + download de XMLs no PostgreSQL e lote contábil `.zip` (detalhes no [Doc 08](./08-MODULO-FISCAL-E-MONITORAMENTO-SEFAZ.md)).
   - **Relatórios & Planilhas (`/admin/relatorios`):** análise por canal (`Online`, `Balcão` com filtro `PDV 1`/`PDV 2`, `Consolidado`) e **Central de Exportação Excel `.xlsx` / CSV** (planilhas individuais por módulo ou Backup Completo com 13 abas).
