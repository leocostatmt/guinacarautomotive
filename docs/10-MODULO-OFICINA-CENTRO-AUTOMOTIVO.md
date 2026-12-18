# 10 — Módulo Centro Automotivo (Oficina Mecânica)

Documentação oficial do módulo de **Oficina Mecânica / Centro Automotivo** integrado à **GuinaCar Automotive** — compartilhando a mesma base de dados PostgreSQL, clientes, equipe de funcionários, estoque de peças, armazenamento de fotos (Cloudflare R2) e Caixa PDV.

---

## 1. Acesso e Alternância de Ambiente (`AUTOPEÇAS` ⇄ `OFICINA`)

No topo do menu lateral da Central Admin ([AdminLayout.jsx](../frontend/src/components/AdminLayout.jsx)), foi adicionado o **Seletor de Ambiente (Switch)** com 1 clique:
- **Autopeças (`/admin`)**: gestão da loja online, estoque, PDV, fornecedores, notas fiscais e relatórios de vendas.
- **Oficina (`/admin/oficina`)**: ambiente completo do Centro Automotivo com identidade visual unificada (tema escuro com destaque âmbar/vermelho).

---

## 2. Telas e Rotinas do Dia a Dia

| Rota | Tela | Funcionalidades Principais |
| :--- | :--- | :--- |
| `/admin/oficina` | **Visão Geral & Pátio** | KPIs em tempo real (carros no pátio, orçamentos, em execução, prontos p/ retirada, faturamento do mês Peças x Mão de Obra) + cartões visuais dos carros no pátio com miniatura colorida, placa Mercosul e atalhos de status/impressão/WhatsApp. |
| `/admin/oficina/ordens` | **Ordens de Serviço & Orçamentos** | Fluxo guiado (`ORÇAMENTO` → `AGUARDANDO APROVAÇÃO` → `APROVADA` → `EM EXECUÇÃO` → `AGUARDANDO PEÇA` → `PRONTO P/ RETIRADA` → `CONCLUÍDA`), seleção/cadastro rápido de veículo, lançamento de peças do estoque + peças avulsas + mão de obra, fotos por etapa, impressão profissional A4, envio no WhatsApp e pagamento dual (direto na OS ou enviado ao Caixa PDV). |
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
2. **Pagamento Dual (Na Oficina ou no PDV):**
   - **Receber na OS:** finaliza a OS (`CONCLUIDA` + `PAGO`) com forma de pagamento e parcelas sem exigir caixa PDV aberto.
   - **Enviar ao Caixa PDV:** coloca a OS na fila `ENVIADO_PDV`; no `/pdv`, o operador abre **OS Oficina**, recebe no turno aberto (Dinheiro/PIX/Débito/Crédito), gera o registro no `CaixaSessao` + `PdvAuditLog` e conclui a OS sem baixar estoque novamente.
3. **Mecânicos & Comissão sobre Mão de Obra:**
   - Gerenciados na aba **Funcionários** (`usuarios.mecanico = true` e `usuarios.comissao_mecanico_pct`).
   - O relatório calcula a comissão automaticamente multiplicando o total de mão de obra concluída executada pelo mecânico pelo percentual configurado.
4. **Miniaturas Inteligentes de Carros (`CarThumbnail.jsx`):**
   - Silhuetas vetoriais SVG para 7 carrocerias (`HATCH`, `SEDAN`, `SUV`, `PICAPE`, `VAN`, `ESPORTIVO`, `UTILITARIO`) inferidas automaticamente pelo modelo, coloridas na cor real do veículo, acompanhadas de placa visual Mercosul — ou exibindo a foto real caso enviada via Cloudflare R2.

---

## 4. Novas Tabelas PostgreSQL & Endpoints REST

- **Tabelas:** `oficina_veiculos`, `oficina_servicos`, `oficina_ordens_servico`, `oficina_os_itens`, `oficina_os_fotos`, `oficina_os_eventos` + colunas `mecanico` e `comissao_mecanico_pct` em `usuarios`.
- **Endpoints REST (`/api/admin/oficina/**`):**
  - `GET /dashboard`, `GET /mecanicos`
  - `GET/POST/PUT /veiculos`, `GET /veiculos/{id}/ordens`
  - `GET/POST/PUT/DELETE /servicos`
  - `GET/POST/PUT /ordens`, `GET /ordens/{id}`, `PATCH /ordens/{id}/status`
  - `POST/DELETE /ordens/{id}/fotos` (+ `POST /api/admin/uploads/oficina`)
  - `POST /ordens/{id}/receber`, `POST /ordens/{id}/enviar-pdv`, `GET /pdv-pendentes`, `POST /ordens/{id}/receber-pdv`
  - `GET /relatorios`, `GET /exportar` (restritos a `ROLE_ADMIN`)
