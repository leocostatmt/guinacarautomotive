# 03 — Banco de Dados e Modelo de Dados (PostgreSQL)

> **Motor:** PostgreSQL 17 em nuvem (**Neon — AWS São Paulo `sa-east-1`**)  
> **Database:** `guinacarautomotive` · **Role principal:** `guinacarautomotive_owner`  
> **Público deste documento:** Desenvolvedores e Sustentadores de Banco de Dados

---

## 1. Visão Geral e Configuração de Conexão

O banco de dados possui **19 tabelas relacionais** gerenciadas por **JPA / Hibernate**.

### Pool de Conexões (HikariCP para Nuvem)
Definido em [application.properties](file:///c:/Software%20Projects/guinacarautomotive/src/main/resources/application.properties) para suportar *scale-to-zero* e *connection pooling* do Neon sem quedas por conexão ociosa:
- `spring.datasource.url`: `jdbc:postgresql://ep-plain-sun-b6urw7h6-pooler.c-2.sa-east-1.aws.neon.tech/guinacarautomotive?sslmode=require&prepareThreshold=0`
  - **`sslmode=require`:** criptografia TLS obrigatória.
  - **`prepareThreshold=0`:** evita conflito de *prepared statements* no PgBouncer do Neon Pooler.
- `spring.datasource.hikari.maximum-pool-size=5` (`DB_POOL_MAX`)
- `spring.datasource.hikari.minimum-idle=1`
- `spring.datasource.hikari.max-lifetime=240000` (4 minutos — renova antes do corte de inatividade do proxy)
- `spring.datasource.hikari.keepalive-time=60000` (ping a cada 60 segundos)
- `spring.datasource.hikari.connection-timeout=20000` (20 segundos — tempo suficiente para o Neon acordar do *scale-to-zero*)

---

## 2. Diagrama Entidade-Relacionamento (ER)

```mermaid
erDiagram
    USUARIOS ||--o{ ENDERECOS : possui
    USUARIOS ||--o{ FAVORITOS : salva
    USUARIOS ||--o{ ITENS_CARRINHO : mantem
    USUARIOS ||--o{ PEDIDOS : realiza

    PEDIDOS ||--|{ ITENS_PEDIDO : contem

    CATEGORIAS ||--o{ PRODUTOS : classifica
    PRODUTOS ||--o{ PRODUTO_IMAGENS : galeria
    PRODUTOS ||--o{ PRODUTO_SPECS : especificacoes
    PRODUTOS ||--o{ COMPATIBILIDADES : aplica_em

    MONTADORAS ||--o{ MODELOS_VEICULO : fabrica
    MODELOS_VEICULO ||--o{ COMPATIBILIDADES : recebe

    PROMOCOES }o--o{ PRODUTOS : promocao_produtos
```

---

## 3. Catálogo Completo das 19 Tabelas

### 3.1 Contas, Perfis e Relacionamento com o Cliente
| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`usuarios`** | `Usuario` | Contas de clientes, funcionários e administradores: `id`, `nome`, `email` (unique), `senha` (BCrypt), `cpf` (unique, 11 dígitos), `telefone`, `role` (`USER` / `FUNCIONARIO` / `ADMIN`), `cargo`, `departamento`, `ativo`, `token_recuperacao_senha`, `token_recuperacao_expiracao`, `criado_em`, `atualizado_em`. |
| **`enderecos`** | `Endereco` | Endereços salvos por usuário (`usuario_id` FK): `apelido`, `destinatario`, `cep`, `logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `estado`, `principal`. |
| **`favoritos`** | `Favorito` | Lista de desejos (`usuario_id` + `produto_slug`, unique composta). |
| **`itens_carrinho`** | `ItemCarrinho` | Carrinho persistente sincronizado na nuvem (`usuario_id` + `produto_slug`, `nome`, `preco`, `imagem`, `quantidade`). |
| **`mensagens_contato`** | `MensagemContato` | Mensagens enviadas pela página `/contato`: `nome`, `email`, `mensagem`, `respondida`, `criado_em`. |
| **`inscritos_newsletter`** | `InscritoNewsletter` | E-mails inscritos no rodapé: `email` (unique), `ativo`, `criado_em`. |

### 3.2 Catálogo Automotivo e Compatibilidade Veicular
| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`categorias`** | `Categoria` | Categorias de peças (`motor`, `freios`, `suspensao`, etc.): `id`, `slug` (unique), `name`, `icon`. |
| **`produtos`** | `Produto` | Peças à venda: `id`, `slug` (unique), `name`, `manufacturer`, `description`, `price`, `stock`, `peso_kg` (padrão `1.000`), `altura_cm` (`15`), `largura_cm` (`20`), `comprimento_cm` (`25`), `active`, `image` (capa), `categoria_id` (FK), **`version`** (`@Version` para bloqueio otimista de estoque), `criado_em`, `atualizado_em`. |
| **`produto_imagens`** | `@ElementCollection` em `Produto` | Galeria ordenada de fotos (`produto_id` FK, `posicao` via `@OrderColumn`, `url`). A posição `0` é sempre a foto de capa. |
| **`produto_specs`** | `ProdutoSpec` (`@Embeddable`) | Especificações técnicas ordenadas (`produto_id`, `posicao`, `spec_label`, `spec_value`). |
| **`montadoras`** | `Montadora` | Montadoras automotivas (24 pré-cadastradas: Chevrolet, Volkswagen, Fiat, Porsche, BYD, etc.): `id`, `slug` (unique), `name` (unique). |
| **`modelos_veiculo`** | `ModeloVeiculo` | Modelos por montadora (236+ pré-cadastrados): `id`, `montadora_id` (FK), `nome` (unique por montadora). |
| **`opcoes_veiculo`** | `OpcaoVeiculo` | Catálogo padronizado de opções para o seletor de aplicações (107+ pré-cadastradas): `tipo` (`MOTORIZACAO` / `VERSAO` / `SISTEMA`) e `valor`. |
| **`compatibilidades`** | `Compatibilidade` | Ficha de aplicação de cada peça: `produto_id` (FK), `modelo_id` (FK), `ano_inicio`, `ano_fim` (nulo = "Atual"), `motorizacao`, `versao`, `observacoes_tecnicas`. |

### 3.3 Promoções, Cupons e Pedidos
| Tabela | Entidade Java | Finalidade e Colunas Principais |
| :--- | :--- | :--- |
| **`promocoes`** | `Promocao` | Campanhas promocionais de vitrine: `nome`, `badge`, `tipo_desconto` (`PERCENTUAL` / `VALOR_FIXO`), `valor_desconto`, `data_inicio`, `data_fim`, `ativa`. |
| **`promocao_produtos`** | `@ManyToMany` em `Promocao` | Tabela associativa vinculando `promocao_id` aos `produto_id` participantes. |
| **`cupons`** | `Cupom` | Cupons aplicáveis no carrinho/checkout: `codigo` (unique), `descricao`, `tipo_desconto`, `valor_desconto`, `valor_minimo_pedido`, `desconto_maximo`, `limite_uso`, `usos_atuais`, `data_inicio`, `data_fim`, `ativo`. |
| **`pedidos`** | `Pedido` | Cabeçalho completo do pedido: `usuario_id` (FK), `status`, `subtotal`, `frete`, `desconto`, `cupom_codigo`, `desconto_cupom`, `total`, endereço completo, `tipo_entrega`, `prazo_entrega`, `transportadora`, `servico_frete_id`, `melhor_envio_order_id`, `codigo_rastreio`, `enviado_em`, `entregue_em`, `forma_pagamento`, `status_pagamento`, `gateway_pagamento` (`SIMULADO` / `MERCADO_PAGO`), `gateway_payment_id`, `parcelas`, `ultimos_digitos_cartao`, `bandeira_cartao`, `codigo_transacao`, `codigo_pix`, `pix_qr_code_base64` (`TEXT`), `linha_digitavel_boleto`, `boleto_url`, `pagamento_expira_em`, `pago_em`, `criado_em`. |
| **`itens_pedido`** | `ItemPedido` | Snapshot imutável dos itens comprados (preserva nome e preço histórico mesmo se o anúncio mudar depois): `pedido_id` (FK), `produto_slug`, `nome`, `imagem`, `quantidade`, `preco_unitario`. |

---

## 4. Enums e Regras de Integridade

- **`Role`:** `USER`, `FUNCIONARIO`, `ADMIN`
- **`StatusPedido`:** `AGUARDANDO_PAGAMENTO`, `CONFIRMADO`, `EM_SEPARACAO`, `ENVIADO`, `ENTREGUE`, `CANCELADO`
- **`StatusPagamento`:** `PENDENTE`, `APROVADO`, `RECUSADO`, `ESTORNADO`
- **`FormaPagamento`:** `PIX`, `CARTAO_CREDITO`, `BOLETO`
- **`TipoEntrega`:** `PADRAO`, `EXPRESSA`, `RETIRADA`
- **`TipoDesconto`:** `PERCENTUAL`, `VALOR_FIXO`

### Mecanismos de Proteção de Dados
1. **Concorrência de Estoque (`@Version`):** em `Produto`, compras simultâneas do último item em estoque disparam `OptimisticLockException` → `GlobalExceptionHandler` devolve HTTP `409 Conflict` com mensagem amigável, impedindo venda com estoque negativo.
2. **Seed Idempotente ([DataSeeder.java](file:///c:/Software%20Projects/guinacarautomotive/src/main/java/guinacar/guinacarautomotive/config/DataSeeder.java)):** ao iniciar o backend:
   - Sincroniza `CHECK` constraints de enums (`usuarios_role_check`, `pedidos_status_check`).
   - Popula categorias, 24 montadoras, 236+ modelos e 107 opções de aplicação **sem duplicar registros existentes**.
   - Cria a conta `ADMIN` inicial (`ADMIN_INITIAL_EMAIL` / `ADMIN_INITIAL_PASSWORD`) **apenas se ainda não existir nenhum `ADMIN` no banco**.

---

## 5. Backup Manual e Restauração (Runbook DBA)

> **Dica:** para `pg_dump` e `psql`, utilize sempre o **host direto** do Neon (sem o sufixo `-pooler`).

### Gerar backup completo (dump SQL)
```powershell
$env:PGPASSWORD = "SUA_SENHA_NEON"
$env:PGSSLMODE = "require"
pg_dump -h ep-plain-sun-b6urw7h6.c-2.sa-east-1.aws.neon.tech -U guinacarautomotive_owner -d guinacarautomotive --no-owner --no-privileges -f "backup_guinacar_$(Get-Date -Format yyyyMMdd_HHmm).sql"
```

### Restaurar backup em um banco/branch de teste ou produção
```powershell
$env:PGPASSWORD = "SUA_SENHA_NEON"
$env:PGSSLMODE = "require"
psql -h ep-plain-sun-b6urw7h6.c-2.sa-east-1.aws.neon.tech -U guinacarautomotive_owner -d guinacarautomotive -v ON_ERROR_STOP=1 -f "backup_guinacar.sql"
```
