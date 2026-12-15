# GuinaCar PDV Desktop (`.exe` para Windows)

Aplicativo desktop dedicado do **PDV de Balcão GuinaCar Automotive** para computadores de caixa com **Windows 10 ou Windows 11 (64 bits)**.

## Diferenciais do `.exe`
- **Ícone próprio na Área de Trabalho e Menu Iniciar** (`GuinaCar PDV`).
- **Abre direto no terminal `/pdv` em tela maximizada**, sem barra de endereço de navegador.
- **Impressão térmica 80mm silenciosa direta:** no menu superior **`Impressora Térmica`**, selecione a impressora do caixa (Elgin, Bematech, Epson, etc.) uma única vez e os cupons passam a imprimir direto sem abrir a janela de impressão do Windows.
- **Sempre atualizado:** conecta-se à interface oficial em nuvem (`https://guinacarautomotive.vercel.app/pdv`), recebendo melhorias automaticamente sem precisar reinstalar o `.exe`.
- **Instância única:** evita que o operador abra várias janelas do caixa por acidente.

## Como gerar os executáveis `.exe`

```bash
cd pdv-desktop
npm install
npm run dist
```

Os arquivos prontos são gerados em `pdv-desktop/dist/`:
- **`GuinaCar-PDV-Setup-1.0.0.exe`** — Instalador Windows completo (cria atalho na Área de Trabalho e Menu Iniciar).
- **`GuinaCar-PDV-Portatil-1.0.0.exe`** — Versão portátil (basta copiar e executar com dois cliques, sem instalar).

## Como testar em modo desenvolvimento

```bash
cd pdv-desktop
npm start
```
