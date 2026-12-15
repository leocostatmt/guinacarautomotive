const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const rootDir = path.resolve(__dirname, '..')
const srcLogo = path.resolve(rootDir, '..', 'frontend', 'public', 'images', 'brand', 'logo-guinacar-pistons.png')
const assetsDir = path.join(rootDir, 'assets')
const outPng = path.join(assetsDir, 'icon.png')
const outIco = path.join(assetsDir, 'icon.ico')

fs.mkdirSync(assetsDir, { recursive: true })

if (!fs.existsSync(srcLogo)) {
  throw new Error(`Logo não encontrada em: ${srcLogo}`)
}

// Redimensiona a logo para 256x256 quadrado com fundo escuro da GuinaCar usando .NET System.Drawing (nativo no Windows)
const psScript = `
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile('${srcLogo.replace(/'/g, "''")}')
$size = 256
$bmp = New-Object System.Drawing.Bitmap($size, $size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::FromArgb(255, 14, 14, 18))
$pad = 20
$maxW = $size - ($pad * 2)
$maxH = $size - ($pad * 2)
$scale = [Math]::Min($maxW / $src.Width, $maxH / $src.Height)
$w = [int]($src.Width * $scale)
$h = [int]($src.Height * $scale)
$x = [int](($size - $w) / 2)
$y = [int](($size - $h) / 2)
$g.DrawImage($src, $x, $y, $w, $h)
$bmp.Save('${outPng.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
$src.Dispose()
`

execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { stdio: 'inherit' })

// Empacota o PNG 256x256 no formato padrao Windows ICO (Vista+/Win10/Win11 PNG-in-ICO)
const pngBuf = fs.readFileSync(outPng)
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0) // reserved
header.writeUInt16LE(1, 2) // type: 1 = ICO
header.writeUInt16LE(1, 4) // count: 1 image

const entry = Buffer.alloc(16)
entry.writeUInt8(0, 0) // width 0 => 256px
entry.writeUInt8(0, 1) // height 0 => 256px
entry.writeUInt8(0, 2) // color palette
entry.writeUInt8(0, 3) // reserved
entry.writeUInt16LE(1, 4) // color planes
entry.writeUInt16LE(32, 6) // bits per pixel
entry.writeUInt32LE(pngBuf.length, 8) // image size in bytes
entry.writeUInt32LE(22, 12) // offset (6 + 16)

fs.writeFileSync(outIco, Buffer.concat([header, entry, pngBuf]))
console.log(`Ícones gerados com sucesso:\n - ${outPng}\n - ${outIco}`)
