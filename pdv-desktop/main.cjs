const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron')
const fs = require('fs')
const path = require('path')

const DEFAULT_PROD_URL = 'https://guinacarautomotive.vercel.app/pdv'
const DEFAULT_LOCAL_URL = 'http://localhost:5175/pdv'

let mainWindow = null
let splashWindow = null

function getConfigPath() {
  return path.join(app.getPath('userData'), 'pdv-config.json')
}

function loadConfig() {
  const defaults = {
    pdvUrl: DEFAULT_PROD_URL,
    printerName: '',
    silentPrint: true,
  }
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf8')
    const parsed = JSON.parse(raw)
    return { ...defaults, ...parsed }
  } catch {
    return defaults
  }
}

function saveConfig(partial) {
  const next = { ...loadConfig(), ...partial }
  try {
    fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true })
    fs.writeFileSync(getConfigPath(), JSON.stringify(next, null, 2), 'utf8')
  } catch (err) {
    console.error('Erro ao salvar configuracao do PDV:', err)
  }
  return next
}

function getBaseOrigin(urlStr) {
  try {
    return new URL(urlStr).origin
  } catch {
    return 'https://guinacarautomotive.vercel.app'
  }
}

async function printHtmlDocument(html, options = {}) {
  const cfg = loadConfig()
  const silent = options.silent !== undefined ? Boolean(options.silent) : Boolean(cfg.silentPrint)
  const deviceName = options.deviceName !== undefined ? options.deviceName : cfg.printerName || ''

  return new Promise((resolve) => {
    const printWin = new BrowserWindow({
      show: false,
      width: 340,
      height: 700,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    })

    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      try {
        if (!printWin.isDestroyed()) printWin.close()
      } catch {
        // ignore
      }
      resolve(result)
    }

    printWin.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        const printOptions = {
          silent,
          printBackground: true,
          margins: { marginType: 'none' },
        }
        if (deviceName) {
          printOptions.deviceName = deviceName
        }
        printWin.webContents.print(printOptions, (success, failureReason) => {
          if (!success && silent && failureReason) {
            // Fallback com dialogo caso a impressora padrao nao responda silenciosamente
            printWin.webContents.print({ silent: false, printBackground: true }, (ok2, err2) => {
              finish({ ok: ok2, error: err2 || null, fallbackDialog: true })
            })
            return
          }
          finish({ ok: success, error: failureReason || null })
        })
      }, 120)
    })

    printWin.webContents.once('did-fail-load', (_e, _code, desc) => {
      finish({ ok: false, error: desc || 'Falha ao preparar documento de impressao' })
    })

    const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
    printWin.loadURL(dataUrl)
  })
}

async function printThermalTestPage() {
  const cfg = loadConfig()
  const now = new Date().toLocaleString('pt-BR')
  const html = `<!doctype html>
  <html lang="pt-BR"><head><meta charset="utf-8"><style>
    @page { size: 80mm auto; margin: 3mm; }
    body { font-family: 'Courier New', monospace; width: 74mm; margin: 0 auto; font-size: 11px; color: #000; }
    .c { text-align: center; }
    .hr { border-top: 1px dashed #000; margin: 8px 0; }
  </style></head><body>
    <div class="c">
      <strong style="font-size:14px;">GUINACAR AUTOPEÇAS</strong><br/>
      TESTE DE IMPRESSORA TÉRMICA 80mm<br/>
      GuinaCar PDV Desktop (.exe)
    </div>
    <div class="hr"></div>
    <div>Data/Hora: ${now}</div>
    <div>Impressora: ${cfg.printerName || 'Padrão do Windows'}</div>
    <div>Modo Silencioso: ${cfg.silentPrint ? 'ATIVADO' : 'DESATIVADO'}</div>
    <div class="hr"></div>
    <div class="c"><strong>IMPRESSÃO OK!</strong><br/>Pronto para operar o balcão.</div>
  </body></html>`
  const res = await printHtmlDocument(html)
  if (mainWindow && !mainWindow.isDestroyed()) {
    dialog.showMessageBox(mainWindow, {
      type: res.ok ? 'info' : 'warning',
      title: 'Teste de Impressão — GuinaCar PDV',
      message: res.ok
        ? 'Página de teste enviada para a impressora com sucesso!'
        : `Não foi possível imprimir (${res.error || 'cancelado pelo usuário'}).`,
    })
  }
}

async function buildAppMenu() {
  const cfg = loadConfig()
  let printers = []
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      printers = await mainWindow.webContents.getPrintersAsync()
    } catch {
      printers = []
    }
  }

  const printerItems = [
    {
      label: 'Usar Impressora Padrão do Windows',
      type: 'radio',
      checked: !cfg.printerName,
      click: () => {
        saveConfig({ printerName: '' })
        buildAppMenu()
      },
    },
    ...(printers.length > 0 ? [{ type: 'separator' }] : []),
    ...printers.map((p) => ({
      label: `${p.displayName || p.name}${p.isDefault ? ' (Padrão)' : ''}`,
      type: 'radio',
      checked: cfg.printerName === p.name,
      click: () => {
        saveConfig({ printerName: p.name })
        buildAppMenu()
      },
    })),
    { type: 'separator' },
    {
      label: 'Impressão Silenciosa Direta (sem janela do Windows)',
      type: 'checkbox',
      checked: Boolean(cfg.silentPrint),
      click: (item) => {
        saveConfig({ silentPrint: item.checked })
        buildAppMenu()
      },
    },
    {
      label: 'Imprimir Página de Teste 80mm',
      click: () => printThermalTestPage(),
    },
    {
      label: 'Atualizar Lista de Impressoras',
      click: () => buildAppMenu(),
    },
  ]

  const origin = getBaseOrigin(cfg.pdvUrl)

  const template = [
    {
      label: 'PDV',
      submenu: [
        {
          label: 'Ir para Terminal PDV',
          accelerator: 'CmdOrCtrl+Home',
          click: () => mainWindow?.loadURL(`${origin}/pdv`),
        },
        {
          label: 'Abrir Central Admin',
          click: () => mainWindow?.loadURL(`${origin}/admin`),
        },
        { type: 'separator' },
        {
          label: 'Recarregar Tela',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow?.webContents.reload(),
        },
        {
          label: 'Forçar Atualização (Limpar Cache)',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: async () => {
            if (!mainWindow) return
            await mainWindow.webContents.session.clearCache()
            mainWindow.webContents.reloadIgnoringCache()
          },
        },
        { type: 'separator' },
        { label: 'Sair do GuinaCar PDV', role: 'quit' },
      ],
    },
    {
      label: 'Impressora Térmica',
      submenu: printerItems,
    },
    {
      label: 'Visualização',
      submenu: [
        { label: 'Tela Cheia', role: 'togglefullscreen' },
        { type: 'separator' },
        { label: 'Aumentar Zoom', role: 'zoomIn' },
        { label: 'Diminuir Zoom', role: 'zoomOut' },
        { label: 'Zoom Padrão (100%)', role: 'resetZoom' },
      ],
    },
    {
      label: 'Servidor',
      submenu: [
        {
          label: 'Produção (Nuvem GuinaCar)',
          type: 'radio',
          checked: cfg.pdvUrl === DEFAULT_PROD_URL,
          click: () => {
            saveConfig({ pdvUrl: DEFAULT_PROD_URL })
            buildAppMenu()
            mainWindow?.loadURL(DEFAULT_PROD_URL)
          },
        },
        {
          label: 'Desenvolvimento Local (localhost:5175)',
          type: 'radio',
          checked: cfg.pdvUrl === DEFAULT_LOCAL_URL,
          click: () => {
            saveConfig({ pdvUrl: DEFAULT_LOCAL_URL })
            buildAppMenu()
            mainWindow?.loadURL(DEFAULT_LOCAL_URL)
          },
        },
        { type: 'separator' },
        {
          label: 'Sobre o GuinaCar PDV',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'GuinaCar PDV Desktop',
              message: `GuinaCar PDV v${app.getVersion()}`,
              detail: `Servidor conectado: ${loadConfig().pdvUrl}\nImpressora configurada: ${loadConfig().printerName || 'Padrão do Windows'}\nImpressão silenciosa: ${loadConfig().silentPrint ? 'Ativada' : 'Desativada'}`,
            })
          },
        },
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 230,
    frame: false,
    transparent: false,
    backgroundColor: '#0b0b0d',
    resizable: false,
    alwaysOnTop: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
    },
  })
  splashWindow.loadFile(path.join(__dirname, 'splash.html'))
}

function createMainWindow() {
  const cfg = loadConfig()
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'GuinaCar PDV — Terminal de Balcão',
    backgroundColor: '#0b0b0c',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  mainWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close()
      splashWindow = null
    }
    mainWindow.maximize()
    mainWindow.show()
    buildAppMenu()
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _desc, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return
    if (validatedURL && !validatedURL.startsWith('file://')) {
      mainWindow.loadFile(path.join(__dirname, 'offline.html'))
    }
  })

  // Links externos (DANFE PDF, WhatsApp, etc.) abrem no navegador padrao do Windows
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      const targetOrigin = getBaseOrigin(url)
      const appOrigin = getBaseOrigin(loadConfig().pdvUrl)
      if (targetOrigin !== appOrigin) {
        shell.openExternal(url)
        return { action: 'deny' }
      }
    }
    return { action: 'allow' }
  })

  mainWindow.loadURL(cfg.pdvUrl)
}

// IPC handlers
ipcMain.handle('pdv:print-html', async (_event, { html, options }) => {
  return printHtmlDocument(html, options)
})

ipcMain.handle('pdv:get-printers', async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return []
  try {
    return await mainWindow.webContents.getPrintersAsync()
  } catch {
    return []
  }
})

ipcMain.handle('pdv:get-config', () => loadConfig())

ipcMain.handle('pdv:save-config', (_event, partial) => {
  const updated = saveConfig(partial || {})
  buildAppMenu()
  return updated
})

ipcMain.handle('pdv:retry-connection', () => {
  const cfg = loadConfig()
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(cfg.pdvUrl)
  }
  return true
})

// Garante apenas 1 instancia do PDV aberta por computador
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    createSplash()
    createMainWindow()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
