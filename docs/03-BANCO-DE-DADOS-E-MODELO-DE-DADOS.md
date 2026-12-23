# 03 — Banco de Dados e Modelo de Dados (PostgreSQL)

> **Motor:** PostgreSQL 17 em nuvem (**Neon — AWS São Paulo `sa-east-1`**)  
> **Database:** `guinacarautomotive` · **Role principal:** `guinacarautomotive_owner`  
> **Fuso Horário da Aplicação:** `America/Sao_Paulo` (horários gravados e consultados em horário oficial de Brasília)  
> **Público deste documento:** Desenvolvedores e Sustentadores de Banco de Dados

---

## 1. Visão Geral e Pool de Conexões (HikariCP)

O schema evoluiu de 19 para **32 tabelas relacionais** gerenciadas por **JPA / Hibernate 7**, unificando **E-commerce**, **PDV Multi-Terminal**, **Fornecedores**, **Clube GuinaCar**, **Notificações** e **Módulo Fiscal com guarda definitiva de XMLs**.

### Pool HikariCP otimizado para Neon (`application.properties`)
- `spring.datasource.url`: `jdbc:postgresql://ep-plain-sun-b6urw7h6-pooler.c-2.sa-east-1.aws.neon.tech/guinacarautomotive?sslmode=require&prepareThreshold=0`
- `maximum-pool-size=5` (`DB_POOL_MAX`), `minimum-idle=1`, `max-lifetime=240000`, `keepalive-time=60000`, `connection-timeout=20000`.
- **Regra PostgreSQL `timestamp(6)`:** todos os filtros de fim de dia no backend usam `LocalTime.of(23, 59, 59, 999_000_000)` (`23:59:59.999`) — nunca `LocalTime.MAX`, que arredonda para `00:00:00` do dia seguinte no PostgreSQL.

---

## 2. Diagrama Entidade-Relacionamento (ER Unificado)

```mermaid
erDiagram
    USUARIOS ||--o{ ENDERECOS : possui
    USUARIOS ||--o{ FAVORITOS : salva
    USUARIOS ||--o{ ITENS_CARRINHO : mantem
    USUARIOS ||--o{ NOTIFICACOES : recebe
    USUARIOS ||--o{ PEDIDOS : realiza
    USUARIOS ||--o{ CAIXAS_SESSOES : opera

    FORNECEDORES ||--o{ PRODUTOS : fornece
    CATEGORIAS ||--o{ PRODUTOS : classifica
    PRODUTOS ||--o{ PRODUTO_IMAGENS : galeria
    PRODUTOS ||--o{ PRODUTO_SPECS : especificacoes
    PRODUTOS ||--o{ COMPATIBILIDADES : aplica_em
    MONTADORAS ||--o{ MODELOS_VEICULO : fabrica
    MODELOS_VEICULO ||--o{ COMPATIBILIDADES : recebe
    PROMOCOES }o--o{ PRODUTOS : promocao_produtos

    CAIXAS_SESSOES ||--o{ CAIXAS_MOVIMENTACOES : registra
    CAIXAS_SESSOES ||--o{ PEDIDOS : vincula_vendas_pdv
    ORCAMENTOS_PDV ||--|{ ITENS_ORCAMENTO_PDV : contem

    PEDIDOS ||--|{ ITENS_PEDIDO : contem
    PEDIDOS ||--o{ PEDIDO_EVENTOS : historico
    PEDIDOS ||--o{ NOTAS_FISCAIS : gera
    NOTAS_FISCAIS ||--o{ NOTAS_FISCAIS_EVENTOS : auditoria_sefaz
```

---

## 3. Catálogo Completo das 32 Tabelas

### 3.1 Contas, Perfis, Engajamento e Relacionamento
| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`usuarios`** | `Usuario` | Contas (`USER`, `FUNCIONARIO`, `ADMIN`): `id`, `nome`, `email` (unique), `senha` (BCrypt), `cpf` (unique), `telefone`, `role`, `cargo`, `departamento`, `ativo`, `token_recuperacao_senha`, `token_recuperacao_expiracao`, `criado_em`, `atualizado_em`. |
| **`enderecos`** | `Endereco` | Endereços salvos por usuário (`usuario_id` FK): `apelido`, `destinatario`, `cep`, `logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `estado`, `principal`. |
| **`favoritos`** | `Favorito` | Lista de desejos (`usuario_id` + `produto_slug`). |
| **`itens_carrinho`** | `ItemCarrinho` | Carrinho persistente sincronizado na nuvem (`usuario_id` + `produto_slug`, `quantidade`). |
| **`notificacoes`** | `Notificacao` | Central de notificações do usuário (status de pedido, promoções, alertas): `usuario_id`, `tipo`, `titulo`, `mensagem`, `link`, `lida`, `criado_em`. |
| **`historico_visualizacoes`** | `HistoricoVisualizacao` | Histórico de peças visitadas por usuário para recomendações. |
| **`historico_buscas`** | `HistoricoBusca` | Termos e veículos buscados por usuário. |
| **`mensagens_contato`** | `MensagemContato` | Mensagens enviadas pela página `/contato`. |
| **`inscritos_newsletter`** | `InscritoNewsletter` | E-mails inscritos no rodapé. |

### 3.2 Catálogo Automotivo, Fornecedores e Compatibilidade Veicular
| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`fornecedores`** | `Fornecedor` | Cadastro de distribuidoras e fabricantes: `razao_social`, `nome_fantasia`, `cnpj`, `inscricao_estadual`, `contato_nome`, `telefone`, `whatsapp`, `email`, `site`, `cidade`, `estado`, `endereco`, `prazo_entrega_dias`, `condicao_pagamento`, `observacoes`, `ativo`. |
| **`categorias`** | `Categoria` | Categorias de peças (`motor`, `freios`, `suspensao`, `lubrificantes`, etc.). |
| **`produtos`** | `Produto` | Peças à venda: `id`, `slug` (unique), `name`, `manufacturer`, `sku` (unique), `codigo_barras`, **`ncm`**, **`cest`**, **`cfop`**, **`csosn`**, **`origem`**, **`unidade_comercial`**, **`preco_custo`**, **`localizacao_estoque`**, `price`, `stock`, `peso_kg`, `altura_cm`, `largura_cm`, `comprimento_cm`, `active`, `image`, `categoria_id` (FK), `fornecedor_id` (FK), **`version`** (`@Version` otimista). |
| **`produto_imagens`** | `@ElementCollection` | Galeria ordenada de fotos (`produto_id`, `posicao`, `url` — posição `0` = capa). |
| **`produto_specs`** | `ProdutoSpec` | Especificações técnicas ordenadas (`produto_id`, `posicao`, `spec_label`, `spec_value`). |
| **`montadoras`** | `Montadora` | 24 montadoras automotivas pré-cadastradas. |
| **`modelos_veiculo`** | `ModeloVeiculo` | 236+ modelos vinculados às montadoras. |
| **`opcoes_veiculo`** | `OpcaoVeiculo` | 107+ opções padronizadas de `MOTORIZACAO`, `VERSAO` e `SISTEMA`. |
| **`compatibilidades`** | `Compatibilidade` | Ficha de aplicação veicular de cada peça (`produto_id`, `modelo_id`, `ano_inicio`, `ano_fim`, `motorizacao`, `versao`, `observacoes_tecnicas`). |

### 3.3 Promoções, Clube GuinaCar, Cupons e Pedidos
| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`promocoes`** | `Promocao` | Campanhas promocionais: `nome`, `badge`, `tipo_desconto`, `valor_desconto`, `data_inicio`, `data_fim`, `ativa`, **`exclusiva_clube`**, **`mensagem_email`**, **`email_enviado_em`**, **`emails_enviados_qtd`**. |
| **`promocao_produtos`** | `@ManyToMany` | Associação entre `promocao_id` e `produto_id`. |
| **`cupons`** | `Cupom` | Cupons de desconto (`codigo`, `tipo_desconto`, `valor_desconto`, `valor_minimo_pedido`, `desconto_maximo`, `limite_uso`, `usos_atuais`, `exclusivo_clube`, `ativo`). |
| **`pedidos`** | `Pedido` | Cabeçalho unificado de vendas **E-commerce (`ONLINE`)** e **Balcão (`BALCAO`)**: `usuario_id`, `vendedor_id`, `sessao_caixa_id`, `canal_venda`, `numero_cupom_fiscal`, `cliente_nome_avulso`, `cpf_nota`, `status`, `subtotal`, `frete`, `desconto`, `cupom_codigo`, `desconto_cupom`, `total`, `valor_recebido`, `troco`, `detalhes_pagamento_pdv`, `observacao_pdv`, endereço de entrega, rastreio Melhor Envio, dados Mercado Pago, motivo de cancelamento/devolução. |
| **`itens_pedido`** | `ItemPedido` | Snapshot imutável dos itens vendidos: `pedido_id`, `produto_slug`, `nome`, `imagem`, `quantidade`, `preco_unitario`, **`desconto_item`**. |
| **`pedido_eventos`** | `PedidoEvento` | Timeline de eventos do pedido (criação, aprovação, separação, envio, entrega, devolução, cancelamento). |

### 3.4 Operação PDV Multi-Terminal (`PDV-01` / `PDV-02`)
| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`caixas_sessoes`** | `CaixaSessao` | Turnos de operadores por terminal: `terminal_codigo` (`PDV-01` / `PDV-02`), `operador_id`, `fechado_por_id`, `status` (`ABERTO`/`FECHADO`), `motivo_fechamento` (`ENCERRAMENTO`/`TROCA_TURNO`), `saldo_inicial`, `total_vendido_bruto`, `total_vendas_dinheiro`, `total_vendas_pix`, `total_vendas_debito`, `total_vendas_credito`, `total_sangrias`, `total_suprimentos`, `saldo_esperado_dinheiro`, `saldo_informado_fechamento`, `diferenca_fechamento`, `aberto_em`, `fechado_em`. |
| **`caixas_movimentacoes`** | `CaixaMovimentacao` | Sangrias e suprimentos vinculados à `sessao_caixa_id` com motivo e autorizador. |
| **`pdv_dias_operacionais`** | `PdvDiaOperacional` | Controle da rotina oficial diária por `(data_operacional, terminal_codigo)`: `status` (`ABERTO`/`REDUZIDO`), `aberto_por_id`, `reduzido_por_id`, `codigo_reducao` (`RZ-...`), totalizadores consolidados da Redução Z. |
| **`pdv_audit_logs`** | `PdvAuditLog` | Auditoria imutável de todas as ações do PDV (`terminal_codigo`, `sessao_caixa_id`, `pedido_id`, `operador_nome`, `acao`, `valor`, `detalhes`, `criado_em`). |
| **`orcamentos_pdv`** | `OrcamentoPdv` | Pré-vendas / orçamentos gerados no balcão com validade, cliente, desconto e status (`ABERTO`/`CONVERTIDO`/`CANCELADO`). |
| **`itens_orcamento_pdv`** | `ItemOrcamentoPdv` | Itens vinculados ao orçamento (`orcamento_id`, `produto_id`, `quantidade`, `preco_unitario`, `desconto_item`). |

### 3.5 Módulo Fiscal & Guarda Definitiva de XMLs
| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`notas_fiscais`** | `NotaFiscal` | Documentos fiscais emitidos (`NFCE` 65 / `NFE` 55): `pedido_id`, `modelo`, `status` (`AUTORIZADA`/`PROCESSANDO`/`REJEITADA`/`CANCELADA`), `referencia` (unique), `numero`, `serie`, `chave_acesso` (44 dígitos), `protocolo`, `codigo_sefaz` (`cStat`), `tentativas_emissao`, `ambiente`, `valor_total`, `valor_tributos_aprox`, **`xml_autorizado` (`TEXT`)**, **`xml_cancelamento` (`TEXT`)**, `mensagem_retorno`, `motivo_cancelamento`, `emitida_por`, `emitida_em`, `cancelada_em`, `criado_em`, `atualizado_em`. |
| **`notas_fiscais_eventos`** | `NotaFiscalEvento` | Timeline imutável de eventos fiscais em tempo real (`nota_fiscal_id`, `pedido_id`, `modelo`, `tipo_evento`, `codigo_sefaz`, `mensagem`, `operador_nome`, `criado_em`). |
| **`notas_fiscais_inutilizacoes`** | `NotaFiscalInutilizacao` | Registro oficial de faixas numéricas inutilizadas junto à SEFAZ (`modelo`, `serie`, `ano`, `numero_inicial`, `numero_final`, `justificativa`, `status`, `protocolo`, `codigo_sefaz`, **`xml_inutilizacao` (`TEXT`)**, `operador_nome`, `criado_em`). |

### 3.6 Foto de Perfil & Sistema de Chat / Auto-Atendimento
> A tabela **`usuarios`** também armazena **`foto_perfil_url`** (`VARCHAR(500)`), suportando avatares em Cloudflare R2/S3 (pasta `perfis/`) ou disco local para clientes, funcionários, mecânicos e administradores.

| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`chat_conversas`** | `ConversaChat` | Conversa única por `(contexto_tipo, contexto_id)` (`PEDIDO` ou `ORDEM_SERVICO`): `referencia_codigo`, `referencia_resumo`, `cliente_id`, `status` (`ABERTA`/`AGUARDANDO_EQUIPE`/`RESPONDIDA`/`ENCERRADA`), `atendimento_humano_solicitado`, `nao_lidas_cliente`, `nao_lidas_equipe`, `ultima_mensagem_resumo`, `ultima_mensagem_em`. |
| **`chat_mensagens`** | `MensagemChat` | Mensagens da conversa: `conversa_id`, `remetente_tipo` (`CLIENTE`/`EQUIPE`/`BOT`), `remetente_id`, `remetente_nome`, `remetente_cargo`, `conteudo` (`TEXT`), `anexo_url` (foto validada por magic bytes em `chat/`), `opcao_selecionada_titulo`, `lida`, `criada_em`. |
| **`chat_auto_atendimento_config`** | `ChatAutoAtendimentoConfig` | Configuração editável pelo `ADMIN` por canal (`PEDIDO` e `ORDEM_SERVICO`): `ativo`, `nome_assistente`, `horario_atendimento`, `mensagem_boas_vindas`, `mensagem_fallback`, `atualizado_em`. |
| **`chat_auto_atendimento_opcoes`** | `ChatOpcaoAutoAtendimento` | Opções clicáveis de primeiro atendimento exibidas ao cliente: `config_id`, `codigo`, `ordem`, `titulo`, `resposta_automatica`, `chamar_atendente`, `ativo`. |
| **`chat_respostas_rapidas`** | `ChatRespostaRapida` | Atalhos de resposta em 1 clique para a equipe: `config_id`, `codigo`, `ordem`, `titulo`, `texto`. |

---

## 4. Proteções de Integridade & `DataSeeder`

- **Bloqueio Otimista (`@Version`):** impede estoque negativo mesmo com compras simultâneas no Site, PDV 1 e PDV 2.
- **Seed Idempotente ([DataSeeder.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/config/DataSeeder.java)):** atualiza constraints de enums, garante retrocompatibilidade de colunas multi-terminal (`PDV-01`), cria conta `ADMIN` inicial e o cliente técnico `consumidor.final@guinacar.com.br` sem duplicar dados.

---

## 5. Backup Manual e Restauração (Runbook DBA)

> Utilize sempre o **host direto** do Neon (sem `-pooler`) para `pg_dump` e `psql`.

```powershell
# Backup completo (inclui todos os XMLs fiscais armazenados nas tabelas)
$env:PGPASSWORD = "SUA_SENHA_NEON"
$env:PGSSLMODE = "require"
pg_dump -h ep-plain-sun-b6urw7h6.c-2.sa-east-1.aws.neon.tech -U guinacarautomotive_owner -d guinacarautomotive --no-owner --no-privileges -f "backup_guinacar_$(Get-Date -Format yyyyMMdd_HHmm).sql"

# Restauração
psql -h ep-plain-sun-b6urw7h6.c-2.sa-east-1.aws.neon.tech -U guinacarautomotive_owner -d guinacarautomotive -v ON_ERROR_STOP=1 -f "backup_guinacar.sql"
```
