# 01 — Visão Geral e Funcionalidades do Sistema

> **Sistema:** GuinaCar Autopeças — E-commerce Completo & Painel de Gestão  
> **Razão Social / CNPJ:** GuinaCar Autopeças · `24.642.205/0001-39`  
> **Endereço Físico:** Rua Iguape, 7 — Jardim Maria Helena, Barueri/SP (CEP `06417-010`)  
> **Público deste documento:** Donos da GuinaCar, Funcionários e Desenvolvedores

---

## 1. O que é o sistema GuinaCar Automotive

O **GuinaCar Automotive** é uma plataforma completa de **e-commerce de autopeças** construída sob medida (Full-Stack), composta por:

1. **Loja Virtual (Vitrine & Checkout):** onde clientes finais e oficinas pesquisam peças (inclusive filtrando pelo carro exato: *Montadora → Modelo → Ano*), calculam frete por CEP, aplicam cupons, finalizam compras via **PIX, Cartão de Crédito ou Boleto** e acompanham o rastreamento em tempo real.
2. **Área do Cliente:** gestão de dados pessoais, múltiplos endereços salvos automaticamente, lista de favoritos sincronizada na nuvem, carrinho persistente entre dispositivos e histórico completo de pedidos com linha do tempo de entrega.
3. **Central do Vendedor / Painel Administrativo (`/admin`):** área restrita com controle de permissões por perfil (**Proprietário `ADMIN`** e **Funcionário `FUNCIONARIO`**) para cadastro de peças, controle de estoque, campanhas promocionais, cupons, expedição diária, impressão de romaneio, gestão de clientes/funcionários e relatórios financeiros.

---

## 2. Perfis de Acesso (RBAC)

O sistema possui **3 perfis de usuário** controlados tanto no backend (Spring Security + JWT) quanto no frontend (`PrivateRoute` e `AdminRoute`):

| Perfil (`Role`) | Quem usa | O que pode acessar |
| :--- | :--- | :--- |
| **`USER`** | Clientes e oficinas | Vitrine, catálogo, carrinho, checkout, Minha Conta, Meus Pedidos, Meus Favoritos, recuperação de senha. |
| **`FUNCIONARIO`** | Equipe de balcão, estoque e expedição | Tudo do cliente + `/admin/pedidos` (fila de envios, despacho, rastreio, romaneio) e `/admin/produtos` (cadastro/edição de peças, fotos, especificações, aplicações e ajuste de estoque). **Não pode** excluir produtos, mexer em promoções/cupons, ver faturamento/relatórios ou gerenciar usuários. |
| **`ADMIN`** | Donos / Diretoria | **Acesso irrestrito:** Dashboard executivo, Relatórios de vendas, Promoções, Cupons, Gestão de Clientes e Funcionários, além de toda a operação de Pedidos e Produtos (incluindo exclusão). |

---

## 3. Funcionalidades da Loja Virtual (Clientes)

### 3.1 Experiência de Vitrine e Descoberta
- **Home Page animada por rolagem (Scroll-Driven):** hero interativo com destaques da marca, categorias automotivas, vitrine de ofertas ativas, contadores animados e identidade visual automotiva escura (`#0b0b0c` / `#e0122a`).
- **Busca Inteligente por Veículo (`/catalogo`):** filtro dinâmico conectado ao banco de dados com **24 montadoras** e **236+ modelos** brasileiros, cruzando **Montadora → Modelo → Ano** com a ficha técnica de compatibilidade de cada peça, além de busca textual (nome, fabricante, descrição, modelo), filtro por categoria e ordenação por preço.
- **Página do Produto (`/produto/:slug`):**
  - Galeria multi-fotos ordenada (foto 1 como capa) com miniaturas interativas.
  - Exibição automática de **promoções ativas** (selo da campanha, preço "de / por", % OFF, valor economizado e data de término).
  - Controle visual de estoque: *"Em estoque · Envio imediato"*, alerta *"Restam apenas X unidades"* (quando estoque ≤ 5) e bloqueio visual **"Produto esgotado"** quando estoque = 0 (com limite real no seletor de quantidade).
  - Tabela de especificações técnicas e cartões ricos de **Aplicações / Compatibilidade Veicular** (Montadora, Modelo, Faixa de Anos, Motorização, Versão e Observações/Sistemas como ABS, câmbio, direção).
  - **Simulador de Frete e Prazo por CEP** em tempo real (Melhor Envio + Retirada na Loja).

### 3.2 Conta, Carrinho e Favoritos
- **Cadastro e Login (`/cadastro`, `/login`):**
  - Validação real de **CPF pelos dígitos verificadores** (frontend e backend), máscara automática de CPF e telefone, política de senha forte (mínimo 8 caracteres com maiúscula, minúscula e número) e aceite obrigatório de Termos de Uso e LGPD.
  - Autenticação stateless via **JWT (Bearer Token)** com validade configurável (padrão 24h) e senhas protegidas com **BCrypt**.
- **Recuperação de Senha (`/recuperar-senha` e `/redefinir-senha`):** geração de token temporário (30 minutos), envio por e-mail sem vazar se o e-mail existe na base e tela de redefinição segura.
- **Carrinho Persistente (`/carrinho`):**
  - Visitante salva em `localStorage`; ao fazer login, o carrinho local é mesclado automaticamente com o carrinho salvo no PostgreSQL (`/api/carrinho`).
  - Preços e promoções sincronizados com o servidor, validação de **cupom de desconto** em tempo real e **simulador de frete por CEP**.
- **Favoritos (`/meus-favoritos`):** salvos no banco vinculados à conta do cliente.
- **Minha Conta (`/minha-conta`):** edição de perfil, alteração de senha e gestão de múltiplos endereços (o endereço usado na compra é salvo automaticamente na conta).

### 3.3 Checkout, Pagamento e Pós-Venda
- **Checkout em 4 Etapas (`/checkout`):**
  1. **Entrega:** escolha de endereço salvo ou novo (com preenchimento automático via **ViaCEP**), cotação dinâmica de transportadoras (Correios PAC/SEDEX, Jadlog, etc.) ou **Retirada na Loja Física (Barueri/SP — grátis, pronto em até 2h úteis)**. Regra comercial: **frete padrão grátis acima de R\$ 300,00**.
  2. **Pagamento:** **PIX** (5% de desconto automático sobre o valor pós-cupom, QR Code real + Copia e Cola + expiração em 30 min), **Cartão de Crédito** (até 12x sem juros com tokenização segura direto no navegador via SDK v2 do Mercado Pago — PCI-DSS) ou **Boleto Bancário Registrado** (linha digitável + PDF, vencimento em 3 dias úteis).
  3. **Revisão:** conferência completa de entrega, pagamento, cupom e totais — **todos os valores (preço, promoção, cupom, desconto PIX e frete) são recalculados exclusivamente no servidor** antes da cobrança.
  4. **Confirmação:** exibe QR Code PIX real / link do boleto, com **polling automático a cada 5 segundos** para aprovar a tela em tempo real assim que o webhook do Mercado Pago confirmar o pagamento.
- **Meus Pedidos (`/meus-pedidos`):** linha do tempo visual de 5 etapas (*Pedido Realizado → Pagamento Aprovado → Em Separação → Enviado → Entregue*), caixa de rastreamento com transportadora + botão de copiar código, e cancelamento pelo cliente antes do envio (com estorno automático de estoque, cupom e pagamento).
- **Automação de Expiração:** job agendado a cada 5 minutos cancela pedidos PIX/Boleto expirados e devolve o estoque e o uso do cupom automaticamente.

### 3.4 Atendimento e Páginas Legais (CDC + LGPD)
- **Central de Ajuda e Contato (`/contato`):** links diretos de WhatsApp, e-mail, rotas de mapa (Waze, Google Maps, Apple Maps), FAQ interativo e formulário de contato persistido no PostgreSQL (`mensagens_contato`) com notificação por e-mail.
- **Newsletter no Rodapé:** salva inscritos no PostgreSQL (`inscritos_newsletter`) sem duplicidade.
- **Páginas Legais e Institucionais:**
  - `/politica-de-trocas` — Política de Trocas, Devoluções e Garantia (CDC 7 dias + garantia legal/fabricante)
  - `/politica-de-privacidade` — Política de Privacidade (LGPD — Lei nº 13.709/2018)
  - `/termos-de-uso` — Termos de Uso e Condições de Compra
  - `/sobre` — Sobre a GuinaCar Autopeças

---

## 4. Fluxo Completo de Venda e Entrega

```mermaid
flowchart LR
    A["Cliente pesquisa peça<br/>(Catálogo / Veículo)"] --> B["Adiciona ao Carrinho<br/>(Estoque verificado)"]
    B --> C["Checkout<br/>CEP + Melhor Envio"]
    C --> D["Pagamento<br/>Mercado Pago PIX/Cartão/Boleto"]
    D --> E["Servidor reserva estoque<br/>(@Version otimista)"]
    E --> F{"Pagamento<br/>Aprovado?"}
    F -- "Sim (Webhook / Cartão)" --> G["Status: CONFIRMADO<br/>+ E-mail ao cliente"]
    F -- "Expirou / Recusado" --> H["Status: CANCELADO<br/>Estorna estoque e cupom"]
    G --> I["Admin/Funcionário imprime<br/>Romaneio e separa peça"]
    I --> J["Despacho com Rastreio<br/>Status: ENVIADO + E-mail"]
    J --> K["Webhook Melhor Envio<br/>ou Admin marca ENTREGUE"]
```

---

## 5. Funcionalidades da Central do Vendedor (`/admin`)

- **Dashboard Executivo (`/admin` — somente `ADMIN`):** faturamento total e mensal, pedidos pendentes de envio, ticket médio, clientes ativos, alertas de estoque baixo (≤ 5 unidades) e pedidos recentes.
- **Pedidos & Fila de Envios (`/admin/pedidos` — `ADMIN` e `FUNCIONARIO`):**
  - Aba geral e aba dedicada **"Fila de Envios do Dia"** (pedidos `CONFIRMADO` e `EM_SEPARACAO`).
  - Atualização de status, modal de despacho com transportadora e rastreio, e botão **Imprimir Romaneio / Separação** (folha pronta para impressão com checklist de peças e endereço).
  - Cancelamento no painel devolve estoque, estorna cupom e solicita estorno automático no Mercado Pago se o pedido já estava pago.
- **Gestão de Produtos (`/admin/produtos` — `ADMIN` e `FUNCIONARIO`; exclusão só `ADMIN`):**
  - Modal em **4 abas:**
    1. *Dados Gerais:* nome, fabricante, categoria, preço, estoque, slug, descrição, status ativo e **Peso (kg) + Altura/Largura/Comprimento (cm)** para cotação real no Melhor Envio.
    2. *Fotos:* upload múltiplo por arraste ou seleção (envia direto para o **Cloudflare R2**), URL externa e **ordenação da sequência de fotos** (arrastar/soltar, setas ou seletor de posição — foto 1 é a capa).
    3. *Especificações:* pares chave/valor técnicos com atalhos rápidos (*Posição, Lado, Material, Código OEM, Garantia, Voltagem, Peso*).
    4. *Aplicações Veiculares:* seleção de Montadora, Modelo, Ano Inicial, Ano Final (ou "Atual"), Motorização, Versão e Sistemas/Observações técnicas — com cadastro rápido inline de novas montadoras, modelos, motorizações, versões e sistemas direto no banco.
- **Promoções & Cupons (`/admin/promocoes` — somente `ADMIN`):**
  - **Promoções de Vitrine:** desconto percentual ou valor fixo em peças selecionadas, selo customizado (ex.: *BLACK FRIDAY*, *QUEIMA DE ESTOQUE*) e vigência por data/hora.
  - **Cupons Promocionais:** código único, desconto % ou R\$, pedido mínimo, teto de desconto, limite total de usos e vigência.
- **Clientes & Funcionários (`/admin/clientes`, `/admin/funcionarios` — somente `ADMIN`):** cadastro de colaboradores com cargo/departamento, ativação/bloqueio de contas e busca.
- **Relatórios de Vendas (`/admin/relatorios` — somente `ADMIN`):** análise por período (7d, 30d, 90d, 1 ano), evolução de receita, faturamento por forma de pagamento e ranking de produtos mais vendidos.
