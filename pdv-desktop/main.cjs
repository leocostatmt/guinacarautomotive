const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron')
const fs = require('fs')
const path = require('path')

const DEFAULT_PROD_URL = 'https://guinacarautomotive.vercel.app/pdv'
const DEFAULT_LOCAL_URL = 'http://localhost:5175/pdv'
const ALLOWED_PDV_URLS = new Set([DEFAULT_PROD_URL, DEFAULT_LOCAL_URL])
const TRUSTED_APP_ORIGINS = new Set([
  'https://guinacarautomotive.vercel.app',
  'http://localhost:5175',
])

let mainWindow = null
let splashWindow = null

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function isTrustedAppUrl(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return false
  if (urlStr.startsWith('file://')) {
    return urlStr.endsWith('/offline.html') || urlStr.endsWith('\\offline.html')
  }
  try {
    return TRUSTED_APP_ORIGINS.has(new URL(urlStr).origin)
  } catch {
    return false
  }
}

function assertTrustedIpcSender(event) {
  const senderUrl = event?.senderFrame?.url || ''
  if (!isTrustedAppUrl(senderUrl)) {
    throw new Error('Origem IPC não autorizada')
  }
}

function sanitizePrintHtml(rawHtml) {
  return String(rawHtml || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<(object|embed|applet|link|meta\s+http-equiv\s*=\s*["']?refresh)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
}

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
    const pdvUrl = ALLOWED_PDV_URLS.has(parsed.pdvUrl) ? parsed.pdvUrl : DEFAULT_PROD_URL
    const printerName = typeof parsed.printerName === 'string' ? parsed.printerName.slice(0, 160) : ''
    const silentPrint = parsed.silentPrint !== undefined ? Boolean(parsed.silentPrint) : true
    return { pdvUrl, printerName, silentPrint }
  } catch {
    return defaults
  }
}

function saveConfig(partial = {}) {
  const current = loadConfig()
  const sanitized = {}
  if (partial.pdvUrl !== undefined && ALLOWED_PDV_URLS.has(partial.pdvUrl)) {
    sanitized.pdvUrl = partial.pdvUrl
  }
  if (partial.printerName !== undefined && typeof partial.printerName === 'string') {
    sanitized.printerName = partial.printerName.slice(0, 160)
  }
  if (partial.silentPrint !== undefined) {
    sanitized.silentPrint = Boolean(partial.silentPrint)
  }
  const next = { ...current, ...sanitized }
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

    printWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    printWin.webContents.on('will-navigate', (navEvent) => {
      navEvent.preventDefault()
    })

    const safeHtml = sanitizePrintHtml(html)
    const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(safeHtml)}`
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
    <div>Data/Hora: ${escapeHtml(now)}</div>
    <div>Impressora: ${escapeHtml(cfg.printerName || 'Padrão do Windows')}</div>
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
      sandbox: true,
      webSecurity: true,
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

  // Bloqueia navegação da janela principal para domínios externos não confiáveis
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isTrustedAppUrl(targetUrl)) {
      event.preventDefault()
      if (targetUrl.startsWith('https://') || targetUrl.startsWith('http://')) {
        shell.openExternal(targetUrl)
      }
    }
  })

  // Links externos (DANFE PDF, WhatsApp, etc.) abrem no navegador padrão; protocolos inseguros são bloqueados
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url || url === 'about:blank') {
      return { action: 'allow' }
    }
    if (url.startsWith('https://') || url.startsWith('http://')) {
      const targetOrigin = getBaseOrigin(url)
      const appOrigin = getBaseOrigin(loadConfig().pdvUrl)
      if (targetOrigin === appOrigin && TRUSTED_APP_ORIGINS.has(targetOrigin)) {
        return { action: 'allow' }
      }
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  mainWindow.loadURL(cfg.pdvUrl)
}

// IPC handlers protegidos por validação de origem confiável
ipcMain.handle('pdv:print-html', async (event, { html, options }) => {
  assertTrustedIpcSender(event)
  return printHtmlDocument(html, options)
})

ipcMain.handle('pdv:get-printers', async (event) => {
  assertTrustedIpcSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return []
  try {
    return await mainWindow.webContents.getPrintersAsync()
  } catch {
    return []
  }
})

ipcMain.handle('pdv:get-config', (event) => {
  assertTrustedIpcSender(event)
  return loadConfig()
})

ipcMain.handle('pdv:save-config', (event, partial) => {
  assertTrustedIpcSender(event)
  const updated = saveConfig(partial || {})
  buildAppMenu()
  return updated
})

ipcMain.handle('pdv:retry-connection', (event) => {
  assertTrustedIpcSender(event)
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
