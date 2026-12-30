# 10 — Módulo Centro Automotivo (Oficina Mecânica) — Versão 4.2

> **Versão da Documentação:** `v4.2` · Dezembro/2026

Documentação oficial do módulo de **Oficina Mecânica / Centro Automotivo** integrado à **GuinaCar Automotive** — compartilhando a mesma base de dados PostgreSQL, clientes, equipe de funcionários, estoque de peças, armazenamento de fotos (Cloudflare R2) e Caixa PDV.

---

## 1. Acesso Direto por Perfil e Alternância de Ambiente (`AUTOPEÇAS` ⇄ `OFICINA`)

- **Roteamento Automático para Mecânicos:** colaboradores cadastrados com `role = FUNCIONARIO` e `mecanico = true` são direcionados automaticamente para **`/admin/oficina` (Carros na Oficina)** assim que fazem login ou clicam em **Painel da Oficina** na barra superior ou no PDV.
- **Seletor de Ambiente (Switch):** no topo do menu lateral ([AdminLayout.jsx](../frontend/src/components/AdminLayout.jsx)), qualquer membro da equipe alterna em 1 clique entre **Autopeças** e **Oficina** (em tablets e celulares, o menu lateral fica recolhido no botão compacto **Menu** para exibir os carros do pátio logo no topo da tela):
- **Autopeças (`/admin`)**: gestão da loja online, estoque, PDV, fornecedores, notas fiscais e relatórios de vendas.
- **Oficina (`/admin/oficina`)**: ambiente completo do Centro Automotivo com identidade visual unificada (tema escuro com destaque âmbar/vermelho).

---

## 2. Telas e Rotinas do Dia a Dia

| Rota | Tela | Funcionalidades Principais |
| :--- | :--- | :--- |
| `/admin/oficina` | **Pátio & Boxes / Agendamentos** | Dividida em 4 abas limpas (**Carros na oficina**, **Agendamentos Online**, **Chamar clientes de volta** e **Faturamento**). Oferece **Quadro Kanban de Boxes** (4 colunas: Orçamentos, Aprovados & Em Serviço, Prontos p/ Retirar e No Caixa PDV) com barra visual de progresso em 5 etapas, botão de avanço rápido, gestão de **Agendamentos Online** feitos no site (Confirmar / WhatsApp / **Carro Chegou · Abrir OS em 1 clique**) e CRM de revisões preventivas. |
| `/admin/oficina/ordens` | **Ordens de Serviço (Linha do Tempo + 4 Passos)** | **Linha do Tempo Interativa de 5 Etapas** fixa no topo da OS (`1. Orçamento → 2. Aprovado → 3. Em Serviço → 4. Pronto p/ Retirar → 5. Pago & Entregue`) para Admin e Mecânico alterarem o status em 1 clique; **Passo 1:** busca por placa ou cadastro rápido PF/CNPJ; **Passo 2A/2B:** Box/Elevador, Checklist de Pertences e **Inspeção Multipontos Semáforo (16 itens 🟢🟡🔴)**; **Passo 3:** Peças do estoque, **Pacotes Rápidos 1-Clique**, Fotos; **Passo 4:** OS Impressa A4, Link Público no WhatsApp e Pagamento Dual (Oficina ou PDV) liberado **somente quando `Pronto p/ Retirar`**. |
| `/centro-automotivo` | **Portal do Cliente: Tabela & Agendamento Online** | Tela pública do site onde qualquer cliente consulta a **Tabela de Serviços & Valores** (preço base, tempo estimado e garantia) e agenda horário na oficina em 3 passos (seleciona carro da **Minha Garagem** ou informa novo, escolhe serviços/relato e seleciona dia/horário com disponibilidade real de boxes). |
| `/minha-oficina` | **Minha Garagem & Serviços (Área do Cliente)** | Central autenticada do cliente no site com 3 abas: **Serviços ao Vivo** (Linha do Tempo de 5 etapas, fotos, Laudo Semáforo, aprovação de orçamento em 1 clique e pagamento PIX/Cartão quando `Pronto p/ Retirar`), **Agendamentos** e **Minha Garagem & Histórico** (veículos salvos, histórico permanente de manutenções, alertas de próxima revisão e botão **Peças Compatíveis** direto para o catálogo). |
| `/os/:token` | **Link Público do Cliente (Sem Login)** | Tela mobile-first para o dono do carro acompanhar a mesma linha do tempo de 5 etapas com horários reais, ver o Laudo Semáforo, abrir fotos em tela cheia e **Aprovar o Orçamento Online em 1 clique**. Protegido por token criptográfico de 32 hex + rate limit. |
| `/admin/oficina/veiculos` | **Garagem / Veículos** | Cadastro de veículos por placa Mercosul/antiga conectado às 24 montadoras e ~300 modelos da base, seletor de cores (pinta a miniatura SVG automaticamente), foto real opcional e histórico completo de OS por placa. |
| `/admin/oficina/servicos` | **Catálogo de Serviços** | Tabela pré-populada com 15 serviços clássicos (troca de óleo, revisão, freios, suspensão, alinhamento 3D, correia dentada, scanner OBD2, ar-condicionado, etc.) com preço padrão, tempo estimado e garantia. |
| `/admin/oficina/relatorios` | **Relatórios & Comissões** | Faturamento separado em Peças vs Mão de Obra, taxa de conversão de orçamentos, quebra por forma de pagamento, **Produtividade e Comissões por Mecânico** e exportação para **Excel (`.xlsx`)** e **CSV**. |
| `/pdv` | **Caixa PDV (Botão `OS Oficina`)** | Recebimento de Ordens de Serviço enviadas pela Oficina diretamente no caixa aberto do PDV, contabilizando no fechamento de turno e Redução Z sem duplicar baixa de estoque. |

---

## 3. Regras de Negócio & Integrações Críticas

1. **Reserva e Estorno Automático de Estoque:**
   - Em `ORCAMENTO` e `AGUARDANDO_APROVACAO`, as peças ainda **não** são baixadas do estoque da loja.
   - Assim que a OS muda para `APROVADA`, `EM_EXECUCAO`, `AGUARDANDO_PECA`, `PRONTO_RETIRADA` ou `CONCLUIDA`, o backend (`OficinaService`) valida saldo e **baixa automaticamente** a quantidade de cada peça vinculada ao estoque (`PECA_ESTOQUE`).
   - Em caso de **cancelamento** da OS ou remoção/redução da quantidade do item, as unidades reservadas são **estornadas automaticamente** ao estoque.
2. **Linha do Tempo Unificada & Trava de Pagamento (`PRONTO_RETIRADA`):**
   - Admin, Mecânico e Cliente visualizam exatamente a mesma régua de 5 etapas: **`Orçamento` → `Aprovado` → `Em Serviço` → `Pronto p/ Retirar` → `Pago & Entregue`** (`ServiceStageTimeline.jsx`).
   - **Regra rígida de pagamento:** o sistema bloqueia tanto no backend (`OficinaService` e `ClienteOficinaService`) quanto na interface qualquer recebimento na Oficina, envio ao Caixa PDV ou pagamento online pelo cliente enquanto a OS não estiver marcada como **`PRONTO_RETIRADA`**.
   - Se uma OS enviada ao PDV retornar para `EM_EXECUCAO` ou `AGUARDANDO_PECA`, ela é removida automaticamente da fila do caixa até ser finalizada novamente.
3. **Agendamentos Online, Disponibilidade de Boxes & Vínculo por CPF:**
   - A disponibilidade pública (`GET /api/oficina-cliente/disponibilidade`) respeita horário de funcionamento (segunda a sexta 08h–18h, sábado 08h–13h, fechado aos domingos), bloqueia horários passados do dia e limita a capacidade simultânea por horário (3 boxes por slot).
   - Quando um cliente atendido presencialmente na oficina (cadastrado apenas com CPF e sem e-mail) cria depois uma conta no site com o mesmo CPF (`AuthService.cadastrar`), a conta é vinculada automaticamente preservando todos os seus veículos e histórico de OS.
   - Clientes logados com carros em **Minha Garagem** contam com filtro de compatibilidade em 1 clique dentro do Catálogo de Peças (`Catalog.jsx`).
4. **Pagamento Dual (Na Oficina, no PDV ou Online pelo Cliente):**
   - **Receber na OS / Online pelo Cliente:** finaliza a OS (`CONCLUIDA` + `PAGO`) via PIX ou Cartão sem exigir caixa PDV aberto.
   - **Enviar ao Caixa PDV:** coloca a OS na fila `ENVIADO_PDV`; no `/pdv`, o operador abre **OS Oficina**, recebe no turno aberto, gera o registro no `CaixaSessao` + `PdvAuditLog` e conclui a OS sem baixar estoque novamente.
5. **Mecânicos & Comissão sobre Mão de Obra:**
   - Gerenciados na aba **Funcionários** (`usuarios.mecanico = true` e `usuarios.comissao_mecanico_pct`).
   - O relatório calcula a comissão automaticamente multiplicando o total de mão de obra concluída executada pelo mecânico pelo percentual configurado.
6. **Miniaturas Inteligentes de Carros (`CarThumbnail.jsx`):**
   - Silhuetas vetoriais SVG para 7 carrocerias (`HATCH`, `SEDAN`, `SUV`, `PICAPE`, `VAN`, `ESPORTIVO`, `UTILITARIO`) inferidas automaticamente pelo modelo, coloridas na cor real do veículo, acompanhadas de placa visual Mercosul — ou exibindo a foto real caso enviada via Cloudflare R2.

---

## 4. Novas Tabelas PostgreSQL & Endpoints REST

- **Tabelas:** `oficina_veiculos`, `oficina_servicos`, `oficina_ordens_servico`, `oficina_os_itens`, `oficina_os_fotos`, `oficina_os_eventos`, **`oficina_agendamentos`** + colunas `mecanico` e `comissao_mecanico_pct` em `usuarios`.
- **Endpoints REST do Portal do Cliente (`/api/oficina-cliente/**` e `/api/minha-oficina/**`):**
  - `GET /api/oficina-cliente/servicos` e `GET /api/oficina-cliente/disponibilidade?data=YYYY-MM-DD` (públicos)
  - `GET /api/minha-oficina/resumo` (veículos, OS ativas, histórico e agendamentos do cliente logado)
  - `GET/POST/PUT/DELETE /api/minha-oficina/veiculos`
  - `POST /api/minha-oficina/agendamentos` e `PATCH /api/minha-oficina/agendamentos/{id}/cancelar`
  - `POST /api/minha-oficina/ordens/{id}/aprovar` e `POST /api/minha-oficina/ordens/{id}/pagar` (liberado somente quando `PRONTO_RETIRADA`)
- **Endpoints REST Admin/Oficina (`/api/admin/oficina/**` e `/api/public/oficina/os/**`):**
  - `GET /dashboard`, `GET /revisoes`, `GET /mecanicos`
  - `GET /agendamentos`, `PATCH /agendamentos/{id}`, `POST /agendamentos/{id}/converter-os` (converte agendamento em OS sem duplicar)
  - `POST /clientes/rapido` (cadastro de cliente na hora exigindo apenas Nome)
  - `GET/POST/PUT /veiculos`, `GET /veiculos/{id}/ordens`
  - `GET/POST/PUT/DELETE /servicos`
  - `GET/POST/PUT /ordens`, `GET /ordens/{id}`, `PATCH /ordens/{id}/status`, `DELETE /ordens/{id}` (exclusão definitiva por `ADMIN` ou `FUNCIONARIO`: estorna peças reservadas ao estoque e registra `OS_OFICINA_EXCLUIDA` na auditoria; bloqueada para OS recebida no Caixa PDV (cupom vinculado); OS paga direto na oficina só pode ser excluída por `ADMIN`)
  - `POST/DELETE /ordens/{id}/fotos` (+ `POST /api/admin/uploads/oficina`)
  - `POST /ordens/{id}/receber`, `POST /ordens/{id}/enviar-pdv`, `GET /pdv-pendentes`, `POST /ordens/{id}/receber-pdv`
  - `GET /relatorios`, `GET /exportar` (restritos a `ROLE_ADMIN`)
  - `GET /api/public/oficina/os/{token}` e `POST /api/public/oficina/os/{token}/aprovar` (públicos com token opaco + rate limit)
