# 06 — Manual Operacional: Donos da GuinaCar e Funcionários

> **Público deste documento:** Proprietários (`ADMIN`) e Equipe de Balcão, Estoque e Expedição (`FUNCIONARIO`)  
> **Endereço da Loja Online:** `https://guinacarautomotive.vercel.app` *(ou seu domínio próprio `https://guinacar.com.br` após apontamento)*

---

## 1. Como Acessar o Sistema

1. Acesse a loja online e clique em **Entrar** (menu superior direito) ou acesse diretamente `/login`.
2. Informe seu **e-mail** e **senha**:
   - Contas **`ADMIN` (Proprietários)** são direcionadas automaticamente para o **Dashboard (`/admin`)**.
   - Contas **`FUNCIONARIO` (Equipe)** são direcionadas automaticamente para **Pedidos & Envios (`/admin/pedidos`)**.
3. **Importante (Segurança):**
   - **Nunca compartilhe a senha do Administrador** com funcionários — crie uma conta individual para cada colaborador em `/admin/funcionarios`.
   - **Troque imediatamente a senha inicial** da conta `admin@guinacar.com.br` acessando **Minha Conta (`/minha-conta`) → Alterar Senha** antes de divulgar a loja ao público.

### Matriz de Permissões: O que cada perfil faz

| Módulo / Ação | Dono (`ADMIN`) | Funcionário (`FUNCIONARIO`) |
| :--- | :---: | :---: |
| Dashboard Executivo e Faturamento (`/admin`) | Sim | Não |
| Relatórios de Vendas (`/admin/relatorios`) | Sim | Não |
| Fila de Pedidos, Despacho, Rastreio e Romaneio (`/admin/pedidos`) | Sim | Sim |
| Cadastrar e Editar Produtos, Fotos, Estoque e Aplicações (`/admin/produtos`) | Sim | Sim |
| Excluir Produto definitivamente | Sim | Não |
| Criar/Gerenciar Promoções e Cupons (`/admin/promocoes`) | Sim | Não |
| Gerenciar Clientes e Funcionários (`/admin/clientes`, `/admin/funcionarios`) | Sim | Não |

---

## 2. Manual do Dia a Dia — Equipe & Funcionários

### 2.1 Como Cadastrar um Produto Completo (`/admin/produtos`)

Clique em **"+ Novo Produto"** (ou no botão de lápis para editar um produto existente). O formulário possui **4 abas**:

#### Aba 1 — Dados Gerais (e Dimensões para Frete!)
- Preencha **Nome da Peça**, **Fabricante** (ex.: Bosch, Cofap, Moura), **Categoria**, **Preço (R\$)** e **Estoque** real disponível na prateleira.
- **Peso e Dimensões da Embalagem (muito importante!):** informe o **Peso (kg)**, **Altura**, **Largura** e **Comprimento (cm)** da peça **já dentro da caixa de envio**. O Melhor Envio usa esses dados para calcular o frete exato — se ficar errado, a transportadora cobra diferença de cubagem na postagem.
- Escreva uma **Descrição** clara destacando diferenciais, conteúdo da caixa (ex.: *"Jogo com 4 pastilhas"* ou *"Unidade lado direito"*) e garantia.

#### Aba 2 — Fotos e Ordem de Exibição
- Arraste as fotos do computador para a área tracejada (aceita JPG, PNG, WEBP ou GIF até 10 MB cada) — elas são enviadas automaticamente para a nuvem (**Cloudflare R2**).
- **A foto na posição `#1` é sempre a CAPA** exibida nas vitrines e buscas.
- Para reorganizar a sequência: arraste os cards, use as setas esquerda/direita, escolha o número da posição no seletor ou clique na estrela **"Definir como Capa"**.

#### Aba 3 — Especificações Técnicas
- Use os botões de atalho (*Posição, Lado, Material, Código OEM, Garantia, Voltagem, Peso, Aplicação*) ou digite novos pares **Rótulo + Valor**.
- **Dica de ouro:** sempre que possível inclua o **Código OEM / Referência da peça** — clientes e mecânicos pesquisam muito pelo código original!

#### Aba 4 — Aplicações de Veículos (Compatibilidade)
- Selecione **Montadora → Modelo → Ano Inicial → Ano Final** *(deixe Ano Final vazio se servir até o modelo "Atual")*.
- Selecione (opcionalmente) **Motorização**, **Versão** e marque os chips de **Sistemas / Observações técnicas** (ex.: *Com ABS, Câmbio Automático, Direção Elétrica*).
- Clique em **"+ Adicionar Aplicação"**. Você pode vincular quantos carros forem compatíveis com a peça!
- Se algum carro, motor ou versão ainda não existir na lista, clique no botão **`+ Novo`** ao lado do campo para cadastrar na hora — ficará salvo para todos os próximos produtos.
- Ao terminar as 4 abas, clique em **"Cadastrar Produto"** (ou **"Salvar Alterações"**).

---

### 2.2 Rotina Diária de Pedidos e Envios (`/admin/pedidos`)

Siga este passo a passo todos os dias pela manhã e à tarde:

1. **Abra a fila de trabalho:** em `/admin/pedidos`, clique na aba **"Fila de Envios do Dia (Prontos p/ Despacho)"**. Aqui aparecem apenas pedidos com pagamento já aprovado (`CONFIRMADO` ou `EM_SEPARACAO`).
2. **Imprima o Romaneio:** clique no botão **`Romaneio`** na linha do pedido (ou dentro de *Detalhes*). Será aberta uma folha limpa pronta para impressão com:
   - Número do pedido, dados do cliente e endereço completo;
   - Transportadora escolhida (ou aviso de *Retirada na Loja Física*);
   - Tabela com caixa de check (`☐`) de cada peça e quantidade.
3. **Separe e embale:** mude o status do pedido para **`Em Separação`**, pegue as peças no estoque conferindo o romaneio e embale bem protegido.
4. **Postagem / Despacho:**
   - **Envio por transportadora:** gere e imprima a etiqueta no painel do **Melhor Envio**, cole na caixa e leve ao ponto de postagem (Correios/Jadlog).
   - **Retirada na Loja Física (Barueri/SP):** deixe separado no balcão; ao entregar ao cliente, confira documento com foto e marque o pedido como **`Entregue`**.
5. **Registre o rastreio no sistema:** clique no botão **`Despachar`**, selecione a **Transportadora**, informe o **Código de Rastreio** oficial da etiqueta e clique em **`Confirmar Despacho`**.
   - O status muda para **`Enviado`** e o sistema envia automaticamente um e-mail ao cliente com o código de rastreio!
6. **Entrega concluída:** quando o webhook do Melhor Envio confirmar a entrega (ou após confirmação manual), o pedido muda para **`Entregue`**.

---

### 2.3 Cancelamentos, Trocas e Devoluções
- Se um pedido precisar ser cancelado **antes do envio**, altere o status para **`Cancelado`** em `/admin/pedidos`.
- **O que o sistema faz automaticamente ao cancelar:**
  - Devolve todas as peças ao estoque (`produtos.stock`);
  - Devolve o uso do cupom (se o pedido ainda não havia sido pago);
  - Se o pagamento já estava **`APROVADO`** via Mercado Pago, solicita **estorno automático** na API do Mercado Pago e muda o pagamento para **`ESTORNADO`**;
  - Envia e-mail de aviso ao cliente.
- Para trocas/devoluções após a entrega (prazo legal de **7 dias corridos** — CDC), consulte as regras publicadas em `/politica-de-trocas`.

---

## 3. Manual Exclusivo dos Donos da GuinaCar (`ADMIN`)

### 3.1 Dashboard Executivo e Relatórios (`/admin` e `/admin/relatorios`)
- Acompanhe diariamente o **card de Estoque Baixo (≤ 5 unidades)** no Dashboard para repor peças de giro rápido antes de zerarem na loja.
- Em **Relatórios (`/admin/relatorios`)**, filtre por 7 dias, 30 dias, 90 dias ou 1 ano para ver receita, faturamento por meio de pagamento (PIX vs Cartão vs Boleto) e ranking de peças campeãs de venda.

### 3.2 Promoções e Cupons (`/admin/promocoes`)
- **Promoções de Vitrine:** selecione as peças, escolha desconto em `%` ou `R\$`, personalize o selo (ex.: `OFERTA DA SEMANA`, `BLACK FRIDAY`) e defina data/hora de início e fim. Os cards e páginas de produto exibem automaticamente preço riscado, % OFF e contador de economia — ao encerrar a data, o preço volta ao normal sozinho.
- **Cupons de Desconto:** crie códigos como `GUINA10` ou `BEMVINDO5` com pedido mínimo, teto de desconto e limite de usos (ideal para Instagram, WhatsApp e recompra de oficinas).
- **Atenção:** o desconto de 5% no PIX é aplicado sobre o valor já descontado pelo cupom.

### 3.3 Gestão de Equipe e Clientes (`/admin/funcionarios` e `/admin/clientes`)
- Para adicionar um funcionário: acesse `/admin/funcionarios` → **"+ Novo Funcionário"**, preencha nome, e-mail, CPF, telefone, cargo e departamento.
- Caso um funcionário deixe a empresa, basta clicar no botão de **desativar conta** — o acesso dele ao painel é bloqueado imediatamente sem apagar histórico de pedidos.

---

## 4. Checklist Oficial de Go-Live (Antes de Abrir para Vendas Reais)

Antes de anunciar a loja nas redes sociais e receber pedidos com dinheiro real no CNPJ `24.642.205/0001-39`, confira cada item abaixo:

- [ ] **1. Alterar senha do Admin:** entrar em `/minha-conta` com `admin@guinacar.com.br` e definir uma senha forte exclusiva.
- [ ] **2. Render no plano pago (`Starter` — ~US\$ 7/mês):** desligar a hibernação do plano Free para o site responder na hora 24h e os webhooks do Mercado Pago nunca expirarem.
- [ ] **3. Mercado Pago (Produção — CNPJ):** preencher `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_PUBLIC_KEY`, `MERCADOPAGO_WEBHOOK_SECRET`, `MERCADOPAGO_NOTIFICATION_URL` e mudar `ALLOW_SIMULATED_PAYMENT_CONFIRMATION=false` no Render.
- [ ] **4. Melhor Envio (Produção — CNPJ):** preencher `MELHORENVIO_TOKEN`, `MELHORENVIO_SANDBOX=false`, `MELHORENVIO_ORIGIN_CEP=06445060` e `MELHORENVIO_WEBHOOK_SECRET` no Render.
- [ ] **5. E-mail Transacional (Resend):** validar o domínio `guinacar.com.br` no Resend e preencher `MAIL_HOST=smtp.resend.com`, `MAIL_PORT=587`, `MAIL_USERNAME=resend`, `MAIL_PASSWORD=re_...` no Render.
- [ ] **6. Domínio Próprio:** registrar `guinacar.com.br` (Registro.br), apontar `guinacar.com.br` na Vercel, `api.guinacar.com.br` no Render e `cdn.guinacar.com.br` no Cloudflare R2; atualizar `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` e `VITE_API_URL`.
- [ ] **7. Cadastro Real das Peças:** revisar preços, estoque real, fotos reais e **peso/dimensões da caixa embalada** de todos os produtos ativos.
- [ ] **8. Compra Teste Real (R\$ 1–10):** fazer um pedido real no PIX e outro no Cartão para validar baixa de estoque, webhook de aprovação, recebimento de e-mail, romaneio, despacho e estorno.
- [ ] **9. Processo Fiscal (NF-e):** definir o emissor de NF-e (ex.: Bling, Tiny ou emissor do contador) para emitir a nota fiscal a cada pedido confirmado antes da postagem nos Correios/transportadora.
