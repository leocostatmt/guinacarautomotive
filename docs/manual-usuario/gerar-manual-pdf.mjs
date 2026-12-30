import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT = path.resolve(__dirname, '..', '..')

function readImageDataUri(relPath, mime = 'image/png') {
  const fullPath = path.join(ROOT, relPath)
  const buf = fs.readFileSync(fullPath)
  return `data:${mime};base64,${buf.toString('base64')}`
}

const logoHeader = readImageDataUri('frontend/public/images/brand/logo-guinacar-header.png', 'image/png')
const logoPistons = readImageDataUri('frontend/public/images/brand/logo-guinacar-pistons.png', 'image/png')
const pdvIcon = readImageDataUri('pdv-desktop/assets/icon.png', 'image/png')

// Prints reais capturados das telas oficiais do sistema GuinaCar Automotive
const shot01Login = readImageDataUri('docs/manual-usuario/prints/01-login.png', 'image/png')
const shot02Dashboard = readImageDataUri('docs/manual-usuario/prints/02-dashboard-admin.png', 'image/png')
const shot03Pdv = readImageDataUri('docs/manual-usuario/prints/03-pdv-vendas.png', 'image/png')
const shot04Produtos = readImageDataUri('docs/manual-usuario/prints/04-produtos.png', 'image/png')
const shot05Clientes = readImageDataUri('docs/manual-usuario/prints/05-clientes-pf-pj.png', 'image/png')
const shot06OficinaPatio = readImageDataUri('docs/manual-usuario/prints/06-oficina-patio.png', 'image/png')
const shot07OficinaOs = readImageDataUri('docs/manual-usuario/prints/07-oficina-os-timeline.png', 'image/png')
const shot08OficinaAgenda = readImageDataUri('docs/manual-usuario/prints/08-oficina-agendamentos.png', 'image/png')
const shot09PortalCliente = readImageDataUri('docs/manual-usuario/prints/09-portal-cliente-oficina.png', 'image/png')
const shot10MinhaOficina = readImageDataUri('docs/manual-usuario/prints/10-minha-oficina-cliente.png', 'image/png')
const shot11MinhaContaFoto = readImageDataUri('docs/manual-usuario/prints/11-minha-conta-foto-perfil.png', 'image/png')
const shot12ChatCentral = readImageDataUri('docs/manual-usuario/prints/12-chat-central-mensagens.png', 'image/png')
const shot13ChatAutoConfig = readImageDataUri('docs/manual-usuario/prints/13-chat-auto-atendimento-config.png', 'image/png')

function renderRealScreen({ title, img, source, pins = [], legend = [] }) {
  const pinsHtml = pins
    .map(
      (p) =>
        `<span class="screen-pin ${p.color === 'amber' ? 'is-amber' : ''}" style="top:${p.top}; left:${p.left};">${p.num}</span>`
    )
    .join('')
  const legendHtml = legend
    .map(
      (item) =>
        `<div class="pin-legend-item"><span class="pin-badge ${item.color === 'amber' ? 'is-amber' : ''}">${item.num}</span><span><strong>${item.label}:</strong> ${item.desc}</span></div>`
    )
    .join('')
  return `
  <div class="figure-block real-screen-block">
    <p class="figure-title">${title}</p>
    <div class="real-screen-frame">
      <img src="${img}" alt="${title}" />
      ${pinsHtml}
    </div>
    ${legend.length ? `<div class="pin-legend">${legendHtml}</div>` : ''}
    <p class="source-note">${source}</p>
  </div>`
}

// Números exatos de página conferidos no PDF final (ABNT NBR 14724 / NBR 6027)
const PAGES = {
  // Ilustrações
  fig1: 6,
  fig2: 8,
  fig3: 9,
  fig4: 10,
  fig5: 14,
  fig6: 15,
  fig7: 18,
  fig8: 19,
  fig9: 21,
  fig10: 22,
  // Seções
  s1: 5,
  s1_1: 5,
  s1_2: 5,
  s2: 7,
  s2_1: 7,
  s2_2: 7,
  s2_3: 8,
  s3: 9,
  s3_1: 9,
  s3_2: 9,
  s3_3: 9,
  s3_4: 9,
  s3_5: 11,
  s3_6: 11,
  s3_7: 11,
  s3_8: 12,
  s4: 13,
  s4_1: 13,
  s4_2: 13,
  s4_3: 14,
  s4_4: 14,
  s5: 15,
  s5_1: 15,
  s5_2: 15,
  s5_3: 16,
  s6: 17,
  s6_1: 17,
  s6_2: 17,
  s6_3: 17,
  s7: 18,
  s8: 19,
  s8_1: 19,
  s8_2: 19,
  s8_3: 20,
  s8_4: 22,
  s8_5: 23,
  s8_6: 23,
  apA: 24,
  apB: 25,
  glossario: 26,
  referencias: 27,
}

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>Manual Prático do Usuário — GuinaCar Autopeças</title>
<style>
  /* =========================================================
     NORMAS ABNT (NBR 14724 / NBR 6024 / NBR 6027)
     Papel A4 · Margens: Sup 3cm | Esq 3cm | Inf 2cm | Dir 2cm
     Fonte: Arial 12pt · Espaçamento 1,5 · Justificado
     ========================================================= */
  @page {
    size: A4 portrait;
    margin: 3cm 2cm 2cm 3cm;
  }

  @page pre {
    margin: 3cm 2cm 2cm 3cm;
    @top-right { content: none; }
    @bottom-center { content: none; }
  }

  @page textual {
    margin: 3cm 2cm 2cm 3cm;
    @top-right {
      content: counter(page);
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      color: #222222;
      vertical-align: bottom;
      padding-bottom: 4mm;
    }
    @bottom-left {
      content: "GuinaCar Autopeças & Centro Automotivo — Manual Prático do Usuário";
      font-family: Arial, Helvetica, sans-serif;
      font-size: 8.5pt;
      color: #71717a;
      vertical-align: top;
      padding-top: 3mm;
    }
    @bottom-right {
      content: "CNPJ 24.642.205/0001-39";
      font-family: Arial, Helvetica, sans-serif;
      font-size: 8.5pt;
      color: #71717a;
      vertical-align: top;
      padding-top: 3mm;
    }
  }

  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  html, body {
    margin: 0;
    padding: 0;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 12pt;
    line-height: 1.5;
    color: #18181b;
    background: #ffffff;
  }

  /* ---- Páginas Pré-Textuais (sem número visível) ---- */
  .pre-page {
    page: pre;
    page-break-after: always;
    break-after: page;
  }

  .textual-start {
    page: textual;
  }

  .section-break {
    page: textual;
    page-break-before: always;
    break-before: page;
  }

  /* ---- CAPA ABNT + IDENTIDADE VISUAL GUINACAR ---- */
  .cover {
    height: 24.5cm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: center;
  }

  .cover-top {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }

  .cover-org {
    font-size: 12pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #18181b;
    margin: 0;
  }

  .cover-brand-banner {
    width: 100%;
    background: linear-gradient(135deg, #0b0b0c 0%, #18181c 70%, #260b10 100%);
    border-radius: 10px;
    border-bottom: 5px solid #e0122a;
    padding: 26px 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14);
  }

  .cover-brand-banner img {
    max-width: 78%;
    height: auto;
    max-height: 76px;
    object-fit: contain;
  }

  .cover-brand-tagline {
    color: #d4d4d8;
    font-size: 9.5pt;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    margin: 0;
  }

  .cover-middle {
    margin: auto 0;
    padding: 0 8px;
  }

  .cover-title {
    font-size: 17pt;
    font-weight: 700;
    text-transform: uppercase;
    line-height: 1.35;
    color: #0b0b0c;
    margin: 0 0 12px;
  }

  .cover-divider {
    width: 72px;
    height: 4px;
    background: #e0122a;
    margin: 14px auto 16px;
    border-radius: 2px;
  }

  .cover-subtitle {
    font-size: 12.5pt;
    font-weight: 400;
    line-height: 1.45;
    color: #3f3f46;
    margin: 0;
  }

  .cover-badges {
    display: flex;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 22px;
  }

  .cover-badge {
    font-size: 9pt;
    font-weight: 700;
    padding: 5px 11px;
    border-radius: 999px;
    background: #f4f4f5;
    border: 1px solid #d4d4d8;
    color: #27272a;
  }

  .cover-badge.is-red {
    background: #fef2f2;
    border-color: #fca5a5;
    color: #b91c1c;
  }

  .cover-footer {
    font-size: 12pt;
    font-weight: 700;
    text-transform: uppercase;
    line-height: 1.5;
    color: #18181b;
  }

  /* ---- FOLHA DE ROSTO (ABNT NBR 14724) ---- */
  .title-page {
    height: 24.5cm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: center;
  }

  .title-page-note {
    width: 8.2cm;
    margin-left: auto;
    text-align: justify;
    font-size: 10pt;
    line-height: 1.25;
    color: #27272a;
    border-left: 3px solid #e0122a;
    padding-left: 12px;
  }

  .title-page-meta {
    margin: 24px auto 0;
    width: 100%;
    text-align: left;
    font-size: 10pt;
    line-height: 1.4;
    border: 1px solid #e4e4e7;
    background: #fafafa;
    border-radius: 6px;
    padding: 12px 16px;
  }

  /* ---- SUMÁRIO E LISTA DE ILUSTRAÇÕES (NBR 6027) ---- */
  .pre-heading {
    font-size: 13pt;
    font-weight: 700;
    text-transform: uppercase;
    text-align: center;
    margin: 0 0 18px;
    letter-spacing: 0.04em;
    color: #0b0b0c;
  }

  .toc-list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .toc-item {
    display: flex;
    align-items: baseline;
    font-size: 10pt;
    line-height: 1.36;
    margin-bottom: 2px;
  }

  .toc-item.lvl-1 {
    font-weight: 700;
    text-transform: uppercase;
    margin-top: 5px;
    color: #0b0b0c;
  }

  .toc-item.lvl-2 {
    font-weight: 400;
    padding-left: 16px;
    color: #27272a;
    font-size: 9.5pt;
  }

  .toc-dots {
    flex: 1;
    border-bottom: 1px dotted #a1a1aa;
    margin: 0 8px;
  }

  .toc-page {
    font-weight: 700;
    min-width: 22px;
    text-align: right;
  }

  /* ---- TÍTULOS TEXTUAIS (NBR 6024) ---- */
  h1 {
    font-size: 13.5pt;
    font-weight: 700;
    text-transform: uppercase;
    color: #0b0b0c;
    border-bottom: 2.5px solid #e0122a;
    padding-bottom: 5px;
    margin: 0 0 14px;
    line-height: 1.3;
    page-break-after: avoid;
    break-after: avoid;
  }

  h2 {
    font-size: 12pt;
    font-weight: 700;
    color: #18181b;
    margin: 18px 0 8px;
    line-height: 1.35;
    page-break-after: avoid;
    break-after: avoid;
  }

  h3 {
    font-size: 11.5pt;
    font-weight: 700;
    color: #991b1b;
    margin: 13px 0 6px;
    line-height: 1.3;
    page-break-after: avoid;
    break-after: avoid;
  }

  p {
    margin: 0 0 10px;
    text-align: justify;
    text-indent: 1.25cm;
  }

  p.no-indent {
    text-indent: 0;
  }

  ul, ol {
    margin: 4px 0 12px;
    padding-left: 24px;
  }

  li {
    margin-bottom: 5px;
    text-align: justify;
  }

  /* ---- CAIXAS DIDÁTICAS (DICA, ATENÇÃO, PASSO A PASSO) ---- */
  .callout {
    border-radius: 6px;
    padding: 10px 14px;
    margin: 12px 0 14px;
    font-size: 10.5pt;
    line-height: 1.4;
    page-break-inside: avoid;
    break-inside: avoid;
  }

  .callout p {
    text-indent: 0;
    margin: 0;
  }

  .callout-title {
    font-weight: 700;
    display: block;
    margin-bottom: 4px;
    text-transform: uppercase;
    font-size: 9.5pt;
    letter-spacing: 0.04em;
  }

  .callout-tip {
    background: #f0fdf4;
    border-left: 4px solid #16a34a;
    color: #14532d;
  }

  .callout-warn {
    background: #fffbeb;
    border-left: 4px solid #d97706;
    color: #78350f;
  }

  .callout-danger {
    background: #fef2f2;
    border-left: 4px solid #e0122a;
    color: #7f1d1d;
  }

  .callout-info {
    background: #eff6ff;
    border-left: 4px solid #2563eb;
    color: #1e3a8a;
  }

  /* ---- PASSOS NUMERADOS VISUAIS ---- */
  .step-list {
    list-style: none;
    padding: 0;
    margin: 8px 0 14px;
  }

  .step-item {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    margin-bottom: 8px;
    page-break-inside: avoid;
    break-inside: avoid;
  }

  .step-num {
    width: 24px;
    height: 24px;
    border-radius: 999px;
    background: #e0122a;
    color: #ffffff;
    font-weight: 700;
    font-size: 10pt;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 2px;
  }

  .step-body {
    flex: 1;
    font-size: 11.5pt;
    line-height: 1.45;
    text-align: justify;
  }

  .kbd {
    display: inline-block;
    padding: 1px 6px;
    font-family: "Courier New", Courier, monospace;
    font-size: 9.5pt;
    font-weight: 700;
    color: #ffffff;
    background: #18181b;
    border: 1px solid #3f3f46;
    border-radius: 4px;
  }

  /* ---- TABELAS E QUADROS (ABNT 10pt, espaçamento simples) ---- */
  .table-caption {
    font-size: 10pt;
    font-weight: 700;
    color: #18181b;
    margin: 14px 0 5px;
    text-align: left;
    page-break-after: avoid;
    break-after: avoid;
  }

  table.abnt-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10pt;
    line-height: 1.3;
    margin-bottom: 4px;
    page-break-inside: auto;
  }

  table.abnt-table th {
    background: #0b0b0c;
    color: #ffffff;
    font-weight: 700;
    text-align: left;
    padding: 7px 9px;
    border: 1px solid #27272a;
    font-size: 9.5pt;
  }

  table.abnt-table td {
    padding: 6px 9px;
    border: 1px solid #d4d4d8;
    vertical-align: top;
    text-align: left;
  }

  table.abnt-table tr:nth-child(even) td {
    background: #fafafa;
  }

  .source-note {
    font-size: 9pt;
    color: #52525b;
    margin: 3px 0 14px;
    text-indent: 0;
    text-align: left;
    line-height: 1.25;
  }

  /* ---- FIGURAS / MOCKUPS FIÉIS AO DESIGN DO SISTEMA ---- */
  .figure-block {
    margin: 14px 0 16px;
    page-break-inside: avoid;
    break-inside: avoid;
  }

  .figure-title {
    font-size: 10pt;
    font-weight: 700;
    color: #18181b;
    margin: 0 0 6px;
    text-align: center;
    text-indent: 0;
  }

  .ui-frame {
    background: #0b0b0c;
    color: #f4f4f5;
    border-radius: 8px;
    border: 1.5px solid #27272a;
    padding: 12px;
    font-size: 8.8pt;
    line-height: 1.3;
  }

  .ui-topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 8px;
    margin-bottom: 10px;
    border-bottom: 1px solid #27272a;
  }

  .ui-pill {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 7.5pt;
    font-weight: 700;
  }

  .ui-pill.red { background: rgba(224,18,42,0.22); color: #f87171; border: 1px solid #e0122a; }
  .ui-pill.green { background: rgba(34,197,94,0.18); color: #4ade80; border: 1px solid #16a34a; }
  .ui-pill.blue { background: rgba(59,130,246,0.2); color: #93c5fd; border: 1px solid #2563eb; }
  .ui-pill.amber { background: rgba(245,158,11,0.2); color: #fcd34d; border: 1px solid #d97706; }

  .swatch-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
    margin-top: 10px;
  }

  .swatch-card {
    background: #141416;
    border: 1px solid #27272a;
    border-radius: 6px;
    overflow: hidden;
    text-align: center;
  }

  .swatch-color {
    height: 34px;
    width: 100%;
  }

  .swatch-info {
    padding: 6px 4px;
    font-size: 7.5pt;
    color: #e4e4e7;
  }

  .logo-showcase {
    display: grid;
    grid-template-columns: 1.6fr 0.7fr 0.7fr;
    gap: 10px;
    align-items: center;
  }

  .logo-box {
    background: #141416;
    border: 1px solid #27272a;
    border-radius: 6px;
    padding: 10px;
    text-align: center;
  }

  .logo-box img {
    max-height: 46px;
    max-width: 100%;
    object-fit: contain;
  }

  .logo-box span {
    display: block;
    margin-top: 5px;
    font-size: 7.5pt;
    color: #a1a1aa;
  }

  .timeline-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }

  .tl-step {
    background: #141416;
    border: 1px solid #27272a;
    border-top: 3px solid #e0122a;
    border-radius: 6px;
    padding: 8px 6px;
    text-align: center;
  }

  .tl-step strong {
    display: block;
    font-size: 8pt;
    color: #ffffff;
    margin-bottom: 3px;
  }

  .tl-step span {
    font-size: 7.2pt;
    color: #a1a1aa;
    display: block;
  }

  .callout-num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 999px;
    background: #e0122a;
    color: #ffffff;
    font-size: 7.5pt;
    font-weight: 700;
    margin-right: 3px;
  }

  .shortcut-poster {
    border: 2.5px dashed #18181b;
    border-radius: 10px;
    padding: 16px;
    background: #ffffff;
  }

  /* ---- PRINTS REAIS COM MARCADORES NUMERADOS ---- */
  .real-screen-block {
    page-break-inside: avoid;
    break-inside: avoid;
    margin: 14px 0 18px 0;
  }

  .real-screen-frame {
    position: relative;
    width: 100%;
    border: 2px solid #27272a;
    border-radius: 8px;
    overflow: hidden;
    background: #0b0b0c;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
    line-height: 0;
  }

  .real-screen-frame img {
    width: 100%;
    height: auto;
    display: block;
  }

  .screen-pin {
    position: absolute;
    transform: translate(-50%, -50%);
    width: 24px;
    height: 24px;
    border-radius: 999px;
    background: #e0122a;
    color: #ffffff;
    border: 2.5px solid #ffffff;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.65);
    font-family: Arial, Helvetica, sans-serif;
    font-size: 10.5pt;
    font-weight: 800;
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10;
  }

  .screen-pin.is-amber {
    background: #d97706;
  }

  .pin-legend {
    margin-top: 8px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-left: 4px solid #e0122a;
    border-radius: 6px;
    padding: 8px 11px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 12px;
    font-size: 9pt;
    line-height: 1.35;
    color: #18181b;
    text-align: left;
  }

  .pin-legend-item {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }

  .pin-badge {
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 999px;
    background: #e0122a;
    color: #ffffff;
    font-size: 8.5pt;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-top: 1px;
  }

  .pin-badge.is-amber {
    background: #d97706;
  }
</style>
</head>
<body>

<!-- ==================== 1. CAPA (ABNT) ==================== -->
<section class="pre-page">
  <div class="cover">
    <div class="cover-top">
      <p class="cover-org no-indent">GUINACAR AUTOPEÇAS &amp; CENTRO AUTOMOTIVO</p>
      <div class="cover-brand-banner">
        <img src="${logoHeader}" alt="Logotipo Oficial GuinaCar Automotive" />
        <p class="cover-brand-tagline no-indent">Sistema Unificado de Autopeças, Caixa (PDV), Estoque, Financeiro e Oficina Mecânica</p>
      </div>
    </div>

    <div class="cover-middle">
      <div class="cover-title">
        MANUAL PRÁTICO DO USUÁRIO:<br/>
        OPERAÇÃO DIÁRIA DA LOJA DE AUTOPEÇAS<br/>
        E CENTRO AUTOMOTIVO (OFICINA MECÂNICA)
      </div>
      <div class="cover-divider"></div>
      <p class="cover-subtitle no-indent" style="text-align:center; max-width:92%; margin:0 auto;">
        Guia passo a passo em linguagem simples para Proprietários, Operadores de Caixa, Recepcionistas,
        Mecânicos e Equipe de Estoque utilizarem o PDV de Balcão, Estoque, Financeiro, Loja Virtual e
        todo o fluxo da Oficina Mecânica no dia a dia.
      </p>
      <div class="cover-badges">
        <span class="cover-badge is-red">PDV 1 &amp; PDV 2 (Web e .exe)</span>
        <span class="cover-badge" style="background:#fef3c7; border-color:#f59e0b; color:#92400e;">Oficina, Kanban &amp; Semáforo</span>
        <span class="cover-badge">Estoque &amp; Importação XML</span>
        <span class="cover-badge">Link Online do Cliente</span>
        <span class="cover-badge">Financeiro &amp; Revisões CRM</span>
      </div>
    </div>

    <div class="cover-footer">
      BARUERI — SP<br/>
      2026
    </div>
  </div>
</section>

<!-- ==================== 2. FOLHA DE ROSTO (ABNT NBR 14724) ==================== -->
<section class="pre-page">
  <div class="title-page">
    <div>
      <p class="cover-org no-indent" style="text-align:center;">GUINACAR AUTOPEÇAS</p>
    </div>

    <div>
      <div class="cover-title" style="font-size:15pt; margin-bottom:22px;">
        MANUAL PRÁTICO DO USUÁRIO:<br/>
        OPERAÇÃO DIÁRIA DA LOJA DE AUTOPEÇAS<br/>
        E CENTRO AUTOMOTIVO (OFICINA MECÂNICA)
      </div>

      <div class="title-page-note">
        Manual operacional oficial elaborado para treinamento e consulta diária da equipe da
        <strong>GuinaCar Autopeças &amp; Centro Automotivo</strong> (Proprietários, Vendedores,
        Operadores de Caixa, Recepcionistas, Mecânicos e Estoquistas), apresentando de forma prática,
        visual e sem termos técnicos complexos todas as rotinas do sistema integrado de balcão (PDV),
        controle de estoque, compras, financeiro, e-commerce, monitoramento fiscal e gestão completa
        da oficina mecânica (Ordens de Serviço, Kanban de Boxes, Inspeção Semáforo, Link Público de
        Aprovação e Pós-Venda). Formatado segundo as diretrizes das normas ABNT NBR 14724, NBR 6024 e NBR 6027.
      </div>

      <div class="title-page-meta">
        <strong>Empresa:</strong> GuinaCar Autopeças &amp; Centro Automotivo · CNPJ: 24.642.205/0001-39<br/>
        <strong>Endereço:</strong> Rua Iguape, 7 — Jardim Maria Helena, Barueri/SP · CEP 06417-010<br/>
        <strong>Endereço do Sistema:</strong> https://guinacarautomotive.vercel.app<br/>
        <strong>Endereço Direto do Caixa (PDV):</strong> https://guinacarautomotive.vercel.app/pdv<br/>
        <strong>Versão do Manual:</strong> 4.2 — Edição Visual Completa com 13 Prints Reais Anotados Passo a Passo (Telas Simplificadas, Roteamento Direto por Perfil, Foto de Perfil &amp; Chat)
      </div>
    </div>

    <div class="cover-footer">
      BARUERI — SP<br/>
      2026
    </div>
  </div>
</section>

<!-- ==================== 3. LISTA DE ILUSTRAÇÕES (ABNT) ==================== -->
<section class="pre-page">
  <h2 class="pre-heading">LISTA DE ILUSTRAÇÕES (TELAS REAIS DO SISTEMA)</h2>
  <ul class="toc-list">
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 1 — Logotipos oficiais, ícone do PDV e paleta de cores da GuinaCar</span><span class="toc-dots"></span><span class="toc-page">Cap. 1</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 2 — Tela real de Login (onde digitar e-mail, senha e clicar em Entrar)</span><span class="toc-dots"></span><span class="toc-page">Cap. 2</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 3 — Tela real da Central Admin: Menu Expansível, Busca e Resumo do Dia</span><span class="toc-dots"></span><span class="toc-page">Cap. 2</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 4 — Tela real do Caixa PDV: Escolha de Terminal (PDV 1 / PDV 2) e 5 Etapas</span><span class="toc-dots"></span><span class="toc-page">Cap. 3</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 5 — Mapa da Tela de Vendas do PDV de Balcão e Atalhos de Teclado</span><span class="toc-dots"></span><span class="toc-page">Cap. 3</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 6 — Tela real de Gestão de Produtos: Novo Produto, Importar XML e Estoque Baixo</span><span class="toc-dots"></span><span class="toc-page">Cap. 4</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 7 — Tela real de Gestão de Clientes: Pessoa Física (CPF) e Empresas (CNPJ)</span><span class="toc-dots"></span><span class="toc-page">Cap. 6</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 8 — Tela real da Oficina: Pátio de Carros em 4 Colunas e Miniaturas Coloridas</span><span class="toc-dots"></span><span class="toc-page">Cap. 8</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 9 — Tela real da Ordem de Serviço: Linha do Tempo de 5 Etapas e 1-Toque</span><span class="toc-dots"></span><span class="toc-page">Cap. 8</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 10 — Tela real de Agendamentos Online recebidos do site na Oficina</span><span class="toc-dots"></span><span class="toc-page">Cap. 8</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 11 — Tela real do Site do Cliente: Tabela de Serviços e Agendamento Online</span><span class="toc-dots"></span><span class="toc-page">Cap. 8</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 12 — Tela real "Minha Garagem &amp; Serviços": Acompanhamento ao Vivo pelo Cliente</span><span class="toc-dots"></span><span class="toc-page">Cap. 8</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 13 — Tela real "Minha Conta": Adicionar ou Trocar Foto de Perfil (Todos os Perfis)</span><span class="toc-dots"></span><span class="toc-page">Cap. 6</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 14 — Tela real da Central de Mensagens &amp; Chat (Loja e Oficina)</span><span class="toc-dots"></span><span class="toc-page">Cap. 6</span></li>
    <li class="toc-item" style="font-size:9.8pt;"><span>Figura 15 — Tela real do Configurador de Mensagens Automáticas com Prévia ao Vivo</span><span class="toc-dots"></span><span class="toc-page">Cap. 6</span></li>
  </ul>

  <div class="callout callout-info" style="margin-top:28px;">
    <span class="callout-title">Como ler este manual</span>
    <p>
      Você não precisa decorar tudo de uma vez! Este manual foi feito para ser consultado na hora da dúvida.
      Os quadros <strong style="color:#16a34a;">verdes (Dica Prática)</strong> mostram atalhos que economizam tempo;
      os quadros <strong style="color:#d97706;">amarelos (Atenção)</strong> evitam erros comuns; e no final há um
      <strong>Cartão de Atalhos do Caixa</strong> pronto para imprimir e colar ao lado do monitor!
    </p>
  </div>
</section>

<!-- ==================== 4. SUMÁRIO (ABNT NBR 6027) ==================== -->
<section class="pre-page">
  <h2 class="pre-heading">SUMÁRIO</h2>
  <ul class="toc-list">
    <li class="toc-item lvl-1"><span>1 APRESENTAÇÃO E IDENTIDADE VISUAL DO SISTEMA</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s1}</span></li>
    <li class="toc-item lvl-2"><span>1.1 O que o sistema faz pela sua loja no dia a dia</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s1_1}</span></li>
    <li class="toc-item lvl-2"><span>1.2 Logotipos, cores e o significado visual dos avisos na tela</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s1_2}</span></li>

    <li class="toc-item lvl-1"><span>2 PRIMEIROS PASSOS: COMO ENTRAR E SE LOCALIZAR</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s2}</span></li>
    <li class="toc-item lvl-2"><span>2.1 Como abrir o sistema no computador e no aplicativo do caixa (.exe)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s2_1}</span></li>
    <li class="toc-item lvl-2"><span>2.2 Diferença entre o acesso do Dono e o acesso do Funcionário</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s2_2}</span></li>
    <li class="toc-item lvl-2"><span>2.3 Como encontrar qualquer tela usando o Menu Expansível</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s2_3}</span></li>

    <li class="toc-item lvl-1"><span>3 OPERAÇÃO DIÁRIA DO CAIXA (PDV DE BALCÃO — PDV 1 E PDV 2)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3}</span></li>
    <li class="toc-item lvl-2"><span>3.1 Os 2 caixas independentes e a linha do tempo de 5 etapas</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3_1}</span></li>
    <li class="toc-item lvl-2"><span>3.2 Passo 1: Abrindo o dia de vendas pela manhã</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3_2}</span></li>
    <li class="toc-item lvl-2"><span>3.3 Passo 2: Entrada de Operador (fundo de troco na gaveta manual)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3_3}</span></li>
    <li class="toc-item lvl-2"><span>3.4 Passo 3: Fazendo uma venda (leitor de barras, consulta, desconto e pagamento)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3_4}</span></li>
    <li class="toc-item lvl-2"><span>3.5 Orçamentos, consulta de estoque e retiradas de pedidos do site</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3_5}</span></li>
    <li class="toc-item lvl-2"><span>3.6 Cancelamento de venda, troca/devolução, sangria e suprimento</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3_6}</span></li>
    <li class="toc-item lvl-2"><span>3.7 Passo 4: Troca de turno (almoço) e fechamento do caixa do operador</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3_7}</span></li>
    <li class="toc-item lvl-2"><span>3.8 Passo 5: Redução Z — encerrando o dia no fim do expediente</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s3_8}</span></li>

    <li class="toc-item lvl-1"><span>4 ESTOQUE, CADASTRO DE PEÇAS E COMPRAS (XML E FORNECEDORES)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s4}</span></li>
    <li class="toc-item lvl-2"><span>4.1 Conferindo peças, prateleiras e alertas de estoque baixo</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s4_1}</span></li>
    <li class="toc-item lvl-2"><span>4.2 Cadastrando uma peça nova com preenchimento inteligente e Markup</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s4_2}</span></li>
    <li class="toc-item lvl-2"><span>4.3 Entrada de mercadoria pelo XML (transformando caixa fechada em unidade)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s4_3}</span></li>
    <li class="toc-item lvl-2"><span>4.4 Cadastrando e consultando Fornecedores</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s4_4}</span></li>

    <li class="toc-item lvl-1"><span>5 FINANCEIRO, CONFERÊNCIA DE CAIXA E PLANILHAS EXCEL</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s5}</span></li>
    <li class="toc-item lvl-2"><span>5.1 Dashboard: o resumo da loja em 5 segundos</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s5_1}</span></li>
    <li class="toc-item lvl-2"><span>5.2 Conferindo PDV 1, PDV 2, operadores e consistência diária</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s5_2}</span></li>
    <li class="toc-item lvl-2"><span>5.3 Relatórios de vendas e como baixar planilhas para o Excel</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s5_3}</span></li>

    <li class="toc-item lvl-1"><span>6 LOJA ONLINE, PROMOÇÕES, CLUBE GUINACAR E EQUIPE</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s6}</span></li>
    <li class="toc-item lvl-2"><span>6.1 Atendendo pedidos da loja online (separados do balcão)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s6_1}</span></li>
    <li class="toc-item lvl-2"><span>6.2 Criando promoções, cupons e ofertas do Clube GuinaCar por e-mail</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s6_2}</span></li>
    <li class="toc-item lvl-2"><span>6.3 Cadastrando Clientes e Funcionários com segurança</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s6_3}</span></li>
    <li class="toc-item lvl-2"><span>6.4 Foto de Perfil para Clientes, Funcionários, Mecânicos e Dono</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s6_3}</span></li>
    <li class="toc-item lvl-2"><span>6.5 Chat Interno estilo Mercado Livre &amp; Mensagens Automáticas</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s6_3}</span></li>

    <li class="toc-item lvl-1"><span>7 PAINEL DE NOTAS FISCAIS (PARA USO FUTURO COM A SEFAZ)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s7}</span></li>

    <li class="toc-item lvl-1"><span>8 CENTRO AUTOMOTIVO — OFICINA MECÂNICA (ROTINA COMPLETA)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s8}</span></li>
    <li class="toc-item lvl-2"><span>8.1 Alternando entre Autopeças e Oficina em 1 clique</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s8_1}</span></li>
    <li class="toc-item lvl-2"><span>8.2 Pátio &amp; Boxes: Quadro Kanban e acompanhamento visual dos carros</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s8_2}</span></li>
    <li class="toc-item lvl-2"><span>8.3 Recebendo o carro e abrindo a OS em 4 passos (cliente novo, Semáforo e combos)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s8_3}</span></li>
    <li class="toc-item lvl-2"><span>8.4 Link de Acompanhamento &amp; Aprovação Online pelo Cliente no celular</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s8_4}</span></li>
    <li class="toc-item lvl-2"><span>8.5 Pós-Venda e Revisões Preventivas (chamando clientes no WhatsApp)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s8_5}</span></li>
    <li class="toc-item lvl-2"><span>8.6 Garagem de Veículos, Catálogo de Serviços, Comissões e Relatórios</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s8_6}</span></li>
    <li class="toc-item lvl-2"><span>8.7 Portal do Cliente no Site: Agendamento Online e Minha Garagem</span><span class="toc-dots"></span><span class="toc-page">${PAGES.s8_6}</span></li>

    <li class="toc-item lvl-1"><span>APÊNDICE A — CARTÃO DE ATALHOS DO CAIXA E DA OFICINA (IMPRIMIR)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.apA}</span></li>
    <li class="toc-item lvl-1"><span>APÊNDICE B — GUIA SOS: RESOLVA IMPREVISTOS EM 10 SEGUNDOS</span><span class="toc-dots"></span><span class="toc-page">${PAGES.apB}</span></li>
    <li class="toc-item lvl-1"><span>GLOSSÁRIO SIMPLES (SEM TERMOS DIFÍCEIS)</span><span class="toc-dots"></span><span class="toc-page">${PAGES.glossario}</span></li>
    <li class="toc-item lvl-1"><span>REFERÊNCIAS NORMATIVAS</span><span class="toc-dots"></span><span class="toc-page">${PAGES.referencias}</span></li>
  </ul>
</section>

<!-- ==================== SEÇÃO 1 ==================== -->
<div class="textual-start">
  <h1>1 APRESENTAÇÃO E IDENTIDADE VISUAL DO SISTEMA</h1>

  <h2>1.1 O que o sistema faz pela sua loja no dia a dia</h2>
  <p>
    Seja bem-vindo ao sistema oficial da <strong>GuinaCar Autopeças</strong>. Ele foi desenhado sob
    medida para facilitar a rotina de quem trabalha no balcão, no estoque e na administração da loja,
    reunindo tudo em um só lugar — sem precisar usar cadernos, planilhas soltas ou vários programas
    diferentes.
  </p>
  <p>
    Tudo o que acontece na loja fica atualizado na mesma hora: quando um vendedor passa uma peça no
    caixa do balcão, o estoque já diminui automaticamente tanto na loja física quanto na loja virtual,
    e o valor já aparece na hora no resumo financeiro do proprietário.
  </p>

  <div class="table-caption">Quadro 1 — As 5 grandes áreas do sistema GuinaCar</div>
  <table class="abnt-table">
    <thead>
      <tr>
        <th style="width:28%;">Área do Sistema</th>
        <th>Para que serve na prática</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>PDV de Balcão<br/>(PDV 1 e PDV 2)</strong></td>
        <td>Tela rápida de vendas no balcão com leitor de código de barras, cálculo de troco, PIX na tela, impressão de cupom, orçamentos, recebimento de OS da Oficina, troca de operador e fechamento de caixa.</td>
      </tr>
      <tr>
        <td><strong>Centro Automotivo<br/>(Oficina Mecânica)</strong></td>
        <td>Gestão completa da oficina compartilhando o mesmo estoque e clientes da loja: Pátio Kanban por Box/Elevador, cadastro de cliente na hora, OS em 4 passos, Inspeção Semáforo (🟢/🟡/🔴), fotos, aprovação online no WhatsApp e Pós-Venda de revisões.</td>
      </tr>
      <tr>
        <td><strong>Estoque, Compras &amp; Fornecedores</strong></td>
        <td>Cadastro fácil de peças (com preenchimento inteligente e cálculo automático de lucro), entrada de notas de compra por XML (convertendo caixa em unidade) e alerta de peças acabando (5 unidades ou menos).</td>
      </tr>
      <tr>
        <td><strong>Financeiro &amp; Planilhas Excel</strong></td>
        <td>Conferência separada de quanto o PDV 1, o PDV 2 e a Oficina faturaram, desempenho de operadores e comissões de mecânicos, conferência de caixa e planilhas prontas para o Excel.</td>
      </tr>
      <tr>
        <td><strong>Loja Online &amp; Clube GuinaCar</strong></td>
        <td>Vendas pela internet (100% separadas das vendas do balcão), fila de envios, promoções, cupons de desconto e envio de ofertas por e-mail para clientes cadastrados.</td>
      </tr>
    </tbody>
  </table>
  <p class="source-note">Fonte: Elaborado pela equipe GuinaCar Automotive (2026).</p>

  <div class="callout callout-tip">
    <span class="callout-title">Tranquilidade sobre Nota Fiscal</span>
    <p>
      Hoje o sistema já funciona <strong>100% normalmente sem precisar emitir nota fiscal</strong>.
      A loja vende no balcão, controla estoque, fecha caixa e tira relatórios financeiros normalmente.
      Quando decidirem emitir nota fiscal no futuro, a tela de Notas Fiscais já estará pronta esperando.
    </p>
  </div>

  <h2>1.2 Logotipos, cores e o significado visual dos avisos na tela</h2>
  <p>
    O visual do sistema foi criado com fundo escuro suave para <strong>não cansar a vista</strong> de
    quem passa o dia olhando para o monitor do caixa. Além disso, as cores sempre seguem o mesmo
    padrão em todas as telas — assim você bate o olho e já entende o que está acontecendo.
  </p>

  <div class="figure-block">
    <p class="figure-title">Figura 1 — Logotipos oficiais, ícone do PDV e paleta de cores da GuinaCar Automotive</p>
    <div class="ui-frame">
      <div class="logo-showcase">
        <div class="logo-box">
          <img src="${logoHeader}" alt="Logotipo Horizontal GuinaCar" />
          <span>Logotipo Principal (Topo do Site e Painel)</span>
        </div>
        <div class="logo-box">
          <img src="${logoPistons}" alt="Emblema Pistões GuinaCar" />
          <span>Símbolo Pistões</span>
        </div>
        <div class="logo-box">
          <img src="${pdvIcon}" alt="Ícone Aplicativo PDV Windows" style="border-radius:8px;" />
          <span>Ícone do Caixa (.exe)</span>
        </div>
      </div>

      <div class="swatch-grid">
        <div class="swatch-card">
          <div class="swatch-color" style="background:#0b0b0c;"></div>
          <div class="swatch-info"><strong>Preto Ônix</strong><br/>#0B0B0C<br/>Fundo geral</div>
        </div>
        <div class="swatch-card">
          <div class="swatch-color" style="background:#141416;"></div>
          <div class="swatch-info"><strong>Carbono</strong><br/>#141416<br/>Cartões e menus</div>
        </div>
        <div class="swatch-card">
          <div class="swatch-color" style="background:#e0122a;"></div>
          <div class="swatch-info"><strong>Vermelho Guina</strong><br/>#E0122A<br/>Botão principal</div>
        </div>
        <div class="swatch-card">
          <div class="swatch-color" style="background:#4ade80;"></div>
          <div class="swatch-info"><strong>Verde Confirma</strong><br/>#4ADE80<br/>Pago / Tudo OK</div>
        </div>
        <div class="swatch-card">
          <div class="swatch-color" style="background:#60a5fa;"></div>
          <div class="swatch-info"><strong>Azul Destaque</strong><br/>#60A5FA<br/>PDV 2 / Info</div>
        </div>
      </div>
    </div>
    <p class="source-note">Fonte: Identidade visual oficial do sistema GuinaCar Automotive (2026).</p>
  </div>

  <ul>
    <li><strong>Botão Vermelho (<span style="color:#e0122a;">■</span>):</strong> indica a ação principal da tela (ex.: <em>Finalizar Venda</em>, <em>Salvar</em>, <em>Abrir Dia</em>) ou um alerta importante (ex.: venda cancelada).</li>
    <li><strong>Etiqueta Verde (<span style="color:#16a34a;">■</span>):</strong> tudo certo! Indica dinheiro vendido, caixa aberto, pagamento aprovado ou produto pronto.</li>
    <li><strong>Etiqueta Amarela (<span style="color:#d97706;">■</span>):</strong> atenção! Indica estoque baixo (5 peças ou menos), desconto aplicado ou pendência aguardando ação.</li>
    <li><strong>Etiqueta Azul (<span style="color:#2563eb;">■</span>):</strong> identifica o <strong>PDV 2</strong> (enquanto o <strong>PDV 1</strong> aparece em vermelho), relatórios fechados ou informações auxiliares.</li>
  </ul>
</div>

<!-- ==================== SEÇÃO 2 ==================== -->
<div class="section-break">
  <h1>2 PRIMEIROS PASSOS: COMO ENTRAR E SE LOCALIZAR</h1>

  <h2>2.1 Como abrir o sistema no computador e no aplicativo do caixa (.exe)</h2>
  <p>
    Existem duas formas super simples de abrir o sistema, e você pode usar as duas ao mesmo tempo sem
    nenhum conflito (por exemplo: o funcionário vendendo no aplicativo do caixa e o dono acompanhando
    as vendas pelo navegador em outro computador ou no celular):
  </p>

  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">
        <strong>No computador do caixa (Aplicativo da Loja):</strong> dê dois cliques no ícone
        <strong>GuinaCar PDV</strong> (símbolo dos pistões prateados) na área de trabalho do Windows.
        Ele já abre direto na tela de vendas do balcão, pronto para usar o leitor de código de barras
        e a impressora térmica.
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">
        <strong>No escritório, notebook ou celular (Navegador):</strong> abra o Google Chrome ou Edge,
        acesse o endereço da loja (<strong>guinacarautomotive.vercel.app</strong>), clique em
        <strong>Entrar</strong> no canto superior direito e digite seu <strong>e-mail</strong> e sua
        <strong>senha</strong>.
      </div>
    </li>
  </ol>

  <div class="callout callout-warn">
    <span class="callout-title">Regra de Ouro de Segurança</span>
    <p>
      Cada pessoa deve entrar com o <strong>seu próprio e-mail e senha</strong>. Nunca passe a senha do
      Dono para os funcionários — assim o sistema registra com 100% de certeza quem abriu o caixa,
      quem fez cada venda e quem aplicou descontos.
    </p>
  </div>

  ${renderRealScreen({
    title: 'Figura 2 — Tela real de Login: onde digitar seu e-mail, sua senha e clicar para entrar',
    img: shot01Login,
    source: 'Fonte: Captura real da tela de login oficial GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '43%', left: '37%' },
      { num: '2', top: '53%', left: '37%' },
      { num: '3', top: '60%', left: '59%' },
    ],
    legend: [
      { num: '1', label: 'Campo E-MAIL', desc: 'Clique aqui e digite o seu e-mail cadastrado na loja.' },
      { num: '2', label: 'Campo SENHA', desc: 'Digite a sua senha. Se quiser conferir se digitou certo, clique no ícone de olho à direita.' },
      { num: '3', label: 'Botão ENTRAR', desc: 'Aperte ENTRAR: Donos abrem direto o Painel Geral, Funcionários da loja abrem Pedidos e Mecânicos abrem direto Carros na Oficina!' },
    ],
  })}

  <h2>2.2 Diferença entre o acesso do Dono e o acesso do Funcionário</h2>
  <div class="table-caption">Quadro 2 — O que cada perfil pode fazer no sistema</div>
  <table class="abnt-table">
    <thead>
      <tr>
        <th style="width:46%;">Atividade na Loja</th>
        <th style="width:27%; text-align:center;">Dono (Admin)</th>
        <th style="width:27%; text-align:center;">Funcionário</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Operar o caixa no balcão (vender, consultar peças, orçamentos)</td>
        <td style="text-align:center;"><strong>Sim</strong></td>
        <td style="text-align:center;"><strong>Sim</strong></td>
      </tr>
      <tr>
        <td>Dar descontos no balcão</td>
        <td style="text-align:center;"><strong>Livre</strong></td>
        <td style="text-align:center;">Até 5% (acima pede senha do Dono)</td>
      </tr>
      <tr>
        <td>Cadastrar e editar peças, fotos e ajustar estoque</td>
        <td style="text-align:center;"><strong>Sim</strong></td>
        <td style="text-align:center;"><strong>Sim</strong> (não exclui peça)</td>
      </tr>
      <tr>
        <td>Separar e despachar pedidos da loja online</td>
        <td style="text-align:center;"><strong>Sim</strong></td>
        <td style="text-align:center;"><strong>Sim</strong></td>
      </tr>
      <tr>
        <td>Ver faturamento total, lucros, relatórios e baixar Excel</td>
        <td style="text-align:center;"><strong>Sim</strong></td>
        <td style="text-align:center;">Não</td>
      </tr>
      <tr>
        <td>Criar promoções, cupons, fornecedores e contas da equipe</td>
        <td style="text-align:center;"><strong>Sim</strong></td>
        <td style="text-align:center;">Não</td>
      </tr>
    </tbody>
  </table>
  <p class="source-note">Fonte: Regras de acesso do sistema GuinaCar Automotive (2026).</p>

  <h2>2.3 Como encontrar qualquer tela usando o Menu Expansível</h2>
  <p>
    Ao entrar na Central Admin, o menu do lado esquerdo funciona como as gavetas de um arquivo bem
    organizado: ao clicar em um assunto (por exemplo, <strong>Resumo &amp; Gestão PDV</strong> ou
    <strong>Produtos</strong>), ele abre para baixo mostrando todas as opções daquele setor.
  </p>

  ${renderRealScreen({
    title: 'Figura 3 — Tela real da Central Admin: Menu Expansível, Busca Rápida e Resumo do Dia',
    img: shot02Dashboard,
    source: 'Fonte: Captura real da tela inicial da Central Admin GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '28%', left: '17%' },
      { num: '2', top: '35%', left: '17%' },
      { num: '3', top: '31%', left: '36%' },
      { num: '4', top: '49%', left: '34%' },
    ],
    legend: [
      { num: '1', label: 'Trocar Autopeças ⇄ Oficina', desc: 'Clique aqui para alternar entre a loja de peças (vermelho) e a oficina mecânica (dourado).' },
      { num: '2', label: 'Busca Rápida no Menu', desc: 'Não lembra onde fica uma tela? Digite palavras simples como "caixa", "xml" ou "cliente" e o menu acha para você.' },
      { num: '3', label: 'Atalhos Rápidos do Dia', desc: '4 cartões grandes no topo para ir direto ao Caixa PDV, Cadastrar Peça, Envios ou Oficina.' },
      { num: '4', label: 'Resumo Financeiro ao Vivo', desc: 'Mostra em segundos quanto a loja vendeu no mês, hoje e quantas peças estão com estoque baixo.' },
    ],
  })}
</div>

<!-- ==================== SEÇÃO 3 ==================== -->
<div class="section-break">
  <h1>3 OPERAÇÃO DIÁRIA DO CAIXA (PDV DE BALCÃO — PDV 1 E PDV 2)</h1>

  <h2>3.1 Os 2 caixas independentes e a linha do tempo de 5 etapas</h2>
  <p>
    A loja pode operar com até <strong>dois caixas independentes</strong> ao mesmo tempo:
    <strong>PDV 1</strong> (etiqueta vermelha) e <strong>PDV 2</strong> (etiqueta azul). Cada caixa
    tem sua própria abertura do dia, seus próprios turnos de operadores e seu próprio fechamento,
    garantindo que o dinheiro e as vendas de um caixa nunca se misturem com os do outro.
  </p>
  <p>
    Para que ninguém fique confuso, o sistema mostra <strong>uma tela de cada vez</strong>, sempre
    exibindo uma linha do tempo no topo indicando em qual das 5 etapas do dia aquele caixa está:
  </p>

  ${renderRealScreen({
    title: 'Figura 4 — Tela real do Caixa PDV: Escolha de Terminal (PDV 1 / PDV 2) e Linha do Tempo de 5 Passos',
    img: shot03Pdv,
    source: 'Fonte: Captura real do Terminal PDV de Balcão GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '18%', left: '48%' },
      { num: '2', top: '52%', left: '35%' },
      { num: '3', top: '7%', left: '11%' },
      { num: '4', top: '7%', left: '59%', color: 'amber' },
    ],
    legend: [
      { num: '1', label: 'Linha do Tempo de 5 Passos', desc: 'Sempre mostra onde você está: 1 Escolher PDV → 2 Abrir Dia → 3 Entrar no Caixa → 4 Vender → 5 Fechar Dia.' },
      { num: '2', label: 'Escolher PDV 1 ou PDV 2', desc: 'Clique no cartão do caixa em que você vai trabalhar. O sistema já abre automaticamente o próximo passo!' },
      { num: '3', label: 'Consultar Peça [F3]', desc: 'Cliente perguntou o preço ou se tem no estoque? Clique aqui (ou aperte F3) para ver sem lançar venda.' },
      { num: '4', label: 'OS Oficina', color: 'amber', desc: 'Quando um carro fica pronto na oficina e vai pagar no caixa, ele aparece neste botão dourado para você receber em 1 clique!' },
    ],
  })}

  <h2>3.2 Passo 1: Abrindo o dia de vendas pela manhã</h2>
  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">Abra o aplicativo <strong>GuinaCar PDV</strong> (ou acesse <strong>PDV de Balcão</strong> no menu).</div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">Clique no cartão do caixa em que você vai trabalhar: <strong>PDV 1</strong> ou <strong>PDV 2</strong>.</div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body">Se ainda for o primeiro acesso do dia naquele caixa, clique no botão vermelho <strong>"Abrir Dia do PDV Agora"</strong>. Pronto! O sistema avança automaticamente para o Passo 2.</div>
    </li>
  </ol>

  <h2>3.3 Passo 2: Entrada de Operador (fundo de troco na gaveta manual)</h2>
  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">Conte o dinheiro em espécie que já está na gaveta manual para dar troco (exemplo: <strong>R$ 200,00</strong>).</div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">Digite esse valor no campo <strong>Fundo de Troco Inicial em Dinheiro (R$)</strong>.</div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body">Se quiser, clique em uma das observações prontas (como <em>"Turno manhã"</em>) e clique em <strong>"Registrar Entrada e Abrir Caixa"</strong>. A tela de vendas abre imediatamente!</div>
    </li>
  </ol>

  <h2>3.4 Passo 3: Fazendo uma venda (leitor de barras, consulta, desconto e pagamento)</h2>
  <p>
    A tela de vendas foi organizada em dois lados bem limpos: à esquerda você encontra e bipa as
    peças; à direita aparece a lista do cupom do cliente com o valor total sempre bem grande e visível.
  </p>

  <div class="figure-block">
    <p class="figure-title">Figura 5 — Mapa da tela de vendas do PDV de Balcão com atalhos principais</p>
    <div class="ui-frame">
      <div class="ui-topbar">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <strong style="color:#fff;">GUINACAR PDV</strong>
          <span class="ui-pill red">PDV 1</span>
          <span class="ui-pill green">● CAIXA ABERTO</span>
          <span style="color:#a1a1aa; font-size:7.6pt;">Operador: João Silva</span>
        </div>
        <div style="display:flex; gap:4px; flex-wrap:wrap;">
          <span class="ui-pill blue"><span class="callout-num">2</span> Consultar [F3]</span>
          <span class="ui-pill" style="background:#1f1f23; border:1px solid #3f3f46; color:#e4e4e7;">Estoque [F9]</span>
          <span class="ui-pill" style="background:#1f1f23; border:1px solid #3f3f46; color:#e4e4e7;">Orçamentos [F7]</span>
          <span class="ui-pill amber">Trocar Operador</span>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1.15fr 1fr; gap:10px;">
        <!-- Lado esquerdo: busca e catálogo -->
        <div style="background:#141416; border:1px solid #27272a; border-radius:6px; padding:9px;">
          <div style="background:#0b0b0c; border:1.5px solid #e0122a; border-radius:5px; padding:6px 8px; color:#e4e4e7; margin-bottom:8px;">
            <span class="callout-num">1</span> Bipe o código de barras ou digite o nome da peça... <span style="float:right; color:#a1a1aa;">[F2]</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:5px; font-size:7.7pt;">
            <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 7px; background:#0b0b0c; border-radius:4px; border:1px solid #27272a;">
              <div><strong>Pastilha de Freio Dianteira Cobreq</strong><br/><span style="color:#a1a1aa;">Estoque: 14 un. · Prat. B2</span></div>
              <div style="text-align:right;"><strong style="color:#4ade80;">R$ 149,90</strong><br/><span style="color:#93c5fd;"><span class="callout-num">3</span> Prévia</span></div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 7px; background:#0b0b0c; border-radius:4px; border:1px solid #27272a;">
              <div><strong>Óleo Motor 5W30 Sintético 1L</strong><br/><span style="color:#a1a1aa;">Estoque: 36 un. · Prat. A1</span></div>
              <div style="text-align:right;"><strong style="color:#4ade80;">R$ 54,00</strong><br/><span style="color:#93c5fd;">Prévia</span></div>
            </div>
          </div>
        </div>
        <!-- Lado direito: cupom e totais -->
        <div style="background:#141416; border:1px solid #27272a; border-radius:6px; padding:9px; display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <div style="font-weight:700; color:#fff; margin-bottom:6px; display:flex; justify-content:space-between;">
              <span><span class="callout-num">4</span> CUPOM DA VENDA (2 itens)</span>
              <span style="color:#93c5fd;">Cliente [F6]</span>
            </div>
            <div style="font-size:7.6pt; border-bottom:1px solid #27272a; padding-bottom:5px; margin-bottom:5px;">
              1x Pastilha de Freio Cobreq <span style="float:right; color:#4ade80;">R$ 149,90</span><br/>
              <span style="color:#fcd34d;">Desconto item: -R$ 5,00</span>
            </div>
            <div style="font-size:7.6pt;">
              2x Óleo 5W30 Sintético 1L <span style="float:right; color:#4ade80;">R$ 108,00</span>
            </div>
          </div>
          <div style="margin-top:8px; padding-top:7px; border-top:1px solid #27272a;">
            <div style="display:flex; justify-content:space-between; font-size:9.5pt; margin-bottom:6px;">
              <strong>TOTAL A PAGAR:</strong>
              <strong style="color:#4ade80;">R$ 252,90</strong>
            </div>
            <div style="background:#e0122a; color:#fff; text-align:center; padding:6px; border-radius:5px; font-weight:700;">
              <span class="callout-num" style="background:#0b0b0c;">5</span> FINALIZAR PAGAMENTO [F12]
            </div>
          </div>
        </div>
      </div>
    </div>
    <p class="source-note">Fonte: Tela operacional do PDV de Balcão GuinaCar Automotive (2026).</p>
  </div>

  <h3>Como passar as peças e concluir o atendimento:</h3>
  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">
        <strong>Bipar ou procurar a peça:</strong> com o leitor de código de barras na mão, basta apontar
        para a etiqueta da peça e apertar o gatilho. Você ouvirá o <strong>bip sonoro de caixa</strong> e
        a peça entra direto no cupom! Se a peça não tiver código de barras, digite o nome ou código no
        campo de busca (<span class="kbd">F2</span>) e clique na peça.
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">
        <strong>Consultar peça SEM lançar na venda (<span class="kbd">F3</span>):</strong> cliente só
        quer saber o preço ou se serve no carro dele? Clique em <strong>Consultar Peça [F3]</strong> no
        topo e bipe a embalagem (ou digite o nome). Abre uma janela mostrando foto, preço, quantas peças
        há no estoque, em qual prateleira está e em quais carros ela serve — sem adicionar nada ao cupom!
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body">
        <strong>Ver a Prévia Completa:</strong> clicando no ícone de olho (<em>Prévia</em>) em qualquer
        peça, você confere fotos, descrição, especificações, localização no estoque, preço de custo,
        preço de venda e margem (somente leitura, sem risco de alterar nada sem querer).
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">4</span>
      <div class="step-body">
        <strong>Alterar quantidade ou dar desconto:</strong> no cupom à direita, use <strong>+</strong>
        e <strong>−</strong> para mudar a quantidade. Para dar desconto em <strong>uma peça específica</strong>,
        clique no botão de desconto da linha do item; para dar desconto no <strong>total do cupom</strong>,
        use o campo de desconto geral (<span class="kbd">F8</span>) e escolha um dos motivos prontos.
        <em>Lembrete: funcionários podem dar até 5% direto; acima de 5%, o sistema pede a senha de um Dono/Gerente.</em>
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">5</span>
      <div class="step-body">
        <strong>Identificar o cliente (opcional):</strong> aperte <span class="kbd">F6</span> para
        buscar um cliente cadastrado (ou fazer um cadastro rápido na hora). Se o cliente não quiser se
        identificar, deixe como <strong>Consumidor Final</strong>.
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">6</span>
      <div class="step-body">
        <strong>Receber o pagamento (<span class="kbd">F12</span>):</strong> clique em
        <strong>Finalizar Pagamento</strong> e escolha:
        <strong>Dinheiro</strong> (digite quanto o cliente entregou e o sistema já calcula o troco exato),
        <strong>PIX</strong> (pode gerar o QR Code na hora), <strong>Cartão Débito</strong>,
        <strong>Cartão Crédito</strong> ou <strong>Pagamento Misto</strong> (por exemplo, R$ 100 em dinheiro
        + o restante no PIX ou cartão). Clique em <strong>Confirmar Venda</strong> e imprima o comprovante!
      </div>
    </li>
  </ol>

  <h2>3.5 Orçamentos, consulta de estoque e retiradas de pedidos do site</h2>
  <ul>
    <li><strong>Orçamentos (<span class="kbd">F7</span>):</strong> o mecânico ou cliente pediu um orçamento para aprovar depois? Lance as peças normalmente e clique em <strong>Salvar Orçamento</strong>. Quando o cliente voltar, clique em <strong>Orçamentos [F7]</strong> e transforme o orçamento em venda com 1 clique, sem precisar digitar tudo de novo!</li>
    <li><strong>Consultar e Ajustar Estoque (<span class="kbd">F9</span>):</strong> permite ver a disponibilidade de todas as peças e fazer ajustes rápidos de inventário direto do caixa, sem precisar sair do PDV.</li>
    <li><strong>Retiradas do Site (<span class="kbd">F10</span>):</strong> quando um cliente compra pela internet escolhendo <em>Retirar na Loja</em>, o pedido aparece aqui. Basta conferir o nome/documento do cliente e clicar em <strong>Confirmar Entrega</strong>.</li>
  </ul>

  <h2>3.6 Cancelamento de venda, troca/devolução, sangria e suprimento</h2>
  <ul>
    <li><strong>Cancelar ou Trocar/Devolver uma venda:</strong> abra a lista de vendas do turno no PDV, localize o cupom, clique em <strong>Cancelar</strong> (ou <strong>Troca / Devolução</strong>), escolha o motivo pronto na lista e confirme. As peças voltam automaticamente para o estoque!</li>
    <li><strong>Sangria (retirar dinheiro da gaveta):</strong> se o dono recolher dinheiro da gaveta durante o dia (ou pagar um motoboy), registre em <strong>Sangria</strong> com o valor e motivo.</li>
    <li><strong>Suprimento (colocar troco na gaveta):</strong> se colocar mais moedas ou notas de troco durante o expediente, registre em <strong>Suprimento</strong>. Assim o fechamento de caixa bate centavo por centavo!</li>
  </ul>

  <h2>3.7 Passo 4: Troca de turno (almoço) e fechamento do caixa do operador</h2>
  <p>
    Quando um operador vai sair para o almoço ou encerrar o seu expediente e <strong>outro colega vai
    assumir o mesmo caixa</strong>, não precisa fechar o dia da loja!
  </p>
  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">Clique em <strong>Fechar Turno / Trocar Operador</strong> no topo da tela.</div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">Conte o dinheiro físico da gaveta manual e digite o valor conferido. O sistema mostra na hora se o caixa <strong>bateu exato</strong> ou se houve sobra/falta.</div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body">Escolha <strong>Troca de Turno</strong> (para o próximo operador já entrar com a senha dele no mesmo PDV) ou <strong>Encerrar Turno</strong> se ninguém mais for vender naquele caixa.</div>
    </li>
  </ol>

  <h2>3.8 Passo 5: Redução Z — encerrando o dia no fim do expediente</h2>
  <p>
    No final do dia, depois que o operador fechou o turno do caixa, a tela mostra automaticamente a
    <strong>Etapa 5 — Redução Z do Dia</strong>. Basta clicar em <strong>"Executar Redução Z e
    Encerrar Dia"</strong>. O sistema consolida todas as vendas daquele PDV, gera o código oficial
    (ex.: <code>RZ-20261217-PDV01</code>) e imprime o resumo do dia para o arquivo da loja.
  </p>

  <div class="callout callout-warn">
    <span class="callout-title">Atenção na Redução Z</span>
    <p>
      Se o botão da Redução Z aparecer bloqueado, significa que algum operador ainda está com o turno
      aberto naquele PDV. Faça primeiro o <strong>Fechamento do Turno</strong> (Passo 4) e o botão
      será liberado na hora.
    </p>
  </div>
</div>

<!-- ==================== SEÇÃO 4 ==================== -->
<div class="section-break">
  <h1>4 ESTOQUE, CADASTRO DE PEÇAS E COMPRAS (XML E FORNECEDORES)</h1>

  <h2>4.1 Conferindo peças, prateleiras e alertas de estoque baixo</h2>
  <p>
    No menu lateral, clique em <strong>Produtos</strong> para expandir as opções:
  </p>
  <ul>
    <li><strong>Catálogo Completo:</strong> mostra todas as peças da loja com foto, preço, estoque e busca rápida por nome, fabricante ou código.</li>
    <li><strong>Estoque Baixo (≤ 5):</strong> mostra somente as peças que estão acabando para você já fazer pedido de reposição com o fornecedor.</li>
    <li><strong>Produtos Inativos:</strong> peças que foram pausadas (não aparecem para venda, mas o histórico continua salvo).</li>
  </ul>

  ${renderRealScreen({
    title: 'Figura 6 — Tela real de Gestão de Produtos: Novo Produto, Importar XML e Alerta de Estoque Baixo',
    img: shot04Produtos,
    source: 'Fonte: Captura real do módulo de Gestão de Produtos GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '29%', left: '77%' },
      { num: '2', top: '29%', left: '64%' },
      { num: '3', top: '41%', left: '43%' },
      { num: '4', top: '94%', left: '74%', color: 'amber' },
    ],
    legend: [
      { num: '1', label: 'Botão + NOVO PRODUTO', desc: 'Clique aqui para cadastrar uma peça nova manualmente (com ajuda da IA e cálculo automático de lucro).' },
      { num: '2', label: 'Botão IMPORTAR XML NF-E', desc: 'Chegou mercadoria da distribuidora? Clique aqui para subir o XML e dar entrada em todas as peças de uma vez!' },
      { num: '3', label: 'Barra de Busca', desc: 'Digite o nome, marca ou código de qualquer peça para encontrar na hora e clicar em "Editar".' },
      { num: '4', label: 'Alerta Amarelo de Estoque', color: 'amber', desc: 'Quando uma peça fica com 5 unidades ou menos, o número acende em amarelo avisando para repor.' },
    ],
  })}

  <h2>4.2 Cadastrando uma peça nova com preenchimento inteligente e Markup</h2>
  <p>
    Para cadastrar uma peça nova sem perder tempo digitando tudo na mão, clique em
    <strong>Produtos → + Novo Produto</strong>. A tela de cadastro abre grande, limpa e organizada em
    <strong>5 abas</strong> (<strong>Essencial &amp; Preço</strong>, <strong>Fotos</strong>, <strong>Especificações</strong>, <strong>Aplicações</strong> e <strong>Fiscal &amp; Frete</strong>):
  </p>

  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">
        <strong>Use o Preenchimento Inteligente (caixa azul no topo):</strong> digite o nome ou código
        da peça (exemplo: <em>"Kit Amortecedor Dianteiro Astra 1999-2011"</em>) e clique em
        <strong>Preencher com IA</strong>. Em segundos, o sistema sugere automaticamente categoria,
        descrição, códigos fiscais, especificações técnicas e até os carros compatíveis!
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">
        <strong>Defina o Preço com Markup sobre o Custo:</strong> digite o <strong>Preço de Custo</strong>
        que você pagou no distribuidor e escolha a <strong>% de Markup</strong> (você pode digitar ou
        clicar nos botões prontos <code>30%</code>, <code>50%</code>, <code>60%</code>, <code>100%</code>).
        O sistema calcula automaticamente o <strong>Preço de Venda</strong> certinho (sem centavos
        quebrados). Se preferir digitar o Preço de Venda direto, ele calcula automaticamente qual é o seu
        percentual de lucro!
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body">
        <strong>Informe Estoque e Localização (e Fornecedor se quiser):</strong> coloque quantas peças chegaram
        e anote a prateleira (ex.: <em>"Corredor B · Prat. 3"</em>) na primeira aba. Dados fiscais, peso de frete
        e fornecedor ficam guardados na aba <strong>Fiscal &amp; Frete</strong> já pré-preenchidos para não atrapalhar!
      </div>
    </li>
    <li class="step-item">
      <span class="step-num">4</span>
      <div class="step-body">
        <strong>Fotos e Aplicações:</strong> na aba <em>Fotos</em>, basta arrastar as imagens do
        computador (a foto #1 é sempre a capa). Na aba <em>Aplicações</em>, escolha Montadora, Modelo e
        Anos (ou clique em <strong>Preencher Aplicações com IA</strong>) e clique em <strong>Salvar</strong>.
      </div>
    </li>
  </ol>

  <div class="figure-block">
    <p class="figure-title">Figura 5 — Cadastro inteligente de peças com Markup sobre Custo e conversão Caixa → Unidade</p>
    <div class="ui-frame">
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
        <!-- Bloco Markup -->
        <div style="background:#141416; border:1px solid #16a34a; border-radius:6px; padding:10px;">
          <div style="color:#4ade80; font-weight:700; font-size:8pt; margin-bottom:6px;">PRECIFICAÇÃO AUTOMÁTICA (MARKUP S/ CUSTO)</div>
          <div style="display:grid; grid-template-columns: repeat(3,1fr); gap:6px; margin-bottom:7px;">
            <div style="background:#0b0b0c; border:1px solid #3f3f46; border-radius:4px; padding:5px;">
              <div style="font-size:6.8pt; color:#a1a1aa;">CUSTO (R$)</div>
              <strong style="color:#fff;">50,00</strong>
            </div>
            <div style="background:#0b0b0c; border:1px solid #3f3f46; border-radius:4px; padding:5px;">
              <div style="font-size:6.8pt; color:#a1a1aa;">MARKUP (%)</div>
              <strong style="color:#fcd34d;">60%</strong>
            </div>
            <div style="background:#0b0b0c; border:1px solid #16a34a; border-radius:4px; padding:5px;">
              <div style="font-size:6.8pt; color:#a1a1aa;">VENDA (R$)</div>
              <strong style="color:#4ade80;">80,00</strong>
            </div>
          </div>
          <div style="font-size:7.4pt; color:#d4d4d8;">Lucro bruto por unidade: <strong style="color:#4ade80;">+R$ 30,00</strong> · Sem valores quebrados!</div>
        </div>
        <!-- Bloco XML Caixa -> Unidade -->
        <div style="background:#141416; border:1px solid #2563eb; border-radius:6px; padding:10px;">
          <div style="color:#93c5fd; font-weight:700; font-size:8pt; margin-bottom:6px;">IMPORTAÇÃO XML: CAIXA → UNIDADE AUTOMÁTICA</div>
          <div style="font-size:7.6pt; color:#d4d4d8; line-height:1.45;">
            <div><strong>Nota do Distribuidor:</strong> 2 Caixas (CX) de Óleo c/ 12L · R$ 360,00/caixa</div>
            <div style="text-align:center; color:#fcd34d; font-weight:700; margin:3px 0;">↓ Conversão Automática p/ Venda Unitária ↓</div>
            <div><strong>Entra no seu Estoque:</strong> <strong style="color:#4ade80;">24 Unidades (UN)</strong> · Custo: <strong>R$ 30,00/un.</strong></div>
          </div>
        </div>
      </div>
    </div>
    <p class="source-note">Fonte: Módulo de Produtos e Importador XML NF-e GuinaCar Automotive (2026).</p>
  </div>

  <h2>4.3 Entrada de mercadoria pelo XML (transformando caixa fechada em unidade)</h2>
  <p>
    Quando chegar mercadoria da distribuidora, você <strong>não precisa cadastrar peça por peça na
    mão</strong>! Peça o arquivo <strong>XML</strong> da nota de compra ao fornecedor e faça assim:
  </p>
  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">No menu lateral, clique em <strong>Produtos → + Importar XML NF-e</strong> e selecione o arquivo <code>.xml</code> no computador.</div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">O sistema já lê o nome do fornecedor e todas as peças da nota. Quando um produto vier em <strong>Caixa fechada</strong> (ex.: <code>CX</code> com 12 litros de óleo), o sistema <strong>já converte automaticamente para venda por Unidade</strong> — dividindo o custo por 12 e multiplicando a quantidade de estoque por 12!</div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body">Você pode conferir ou ajustar o fator (ex.: 6, 12, 24 unidades) ou clicar no botão para alternar entre <strong>Por Unidade</strong> e <strong>Embalagem Fechada</strong>.</div>
    </li>
    <li class="step-item">
      <span class="step-num">4</span>
      <div class="step-body">Escolha o <strong>Markup geral</strong> no topo (ou digite uma margem diferente para cada peça individualmente), confira os preços de venda e clique em <strong>Confirmar Importação</strong>. Se a peça já existia, o estoque é somado automaticamente; se for nova, já entra cadastrada!</div>
    </li>
  </ol>

  <h2>4.4 Cadastrando e consultando Fornecedores</h2>
  <p>
    Em <strong>Fornecedores</strong> no menu lateral, você cadastra todas as distribuidoras da loja
    (Razão Social, Nome Fantasia, CNPJ, nome do representante, telefone, WhatsApp, prazo de entrega e
    condição de pagamento). Depois, basta selecionar o fornecedor no cadastro de cada produto — assim
    você sempre sabe de quem comprar quando uma peça estiver acabando.
  </p>
</div>

<!-- ==================== SEÇÃO 5 ==================== -->
<div class="section-break">
  <h1>5 FINANCEIRO, CONFERÊNCIA DE CAIXA E PLANILHAS EXCEL</h1>

  <h2>5.1 Dashboard: o resumo da loja em 5 segundos</h2>
  <p>
    Ao entrar com a conta de <strong>Dono (Admin)</strong>, a primeira tela é o <strong>Dashboard</strong>.
    Ele funciona como o painel de um carro: em um único olhar você vê quanto vendeu hoje, quanto vendeu
    no mês (separando <strong>Balcão</strong> e <strong>Site</strong>), quantos pedidos precisam ser
    enviados e quais peças estão com <strong>estoque baixo</strong>.
  </p>

  <h2>5.2 Conferindo PDV 1, PDV 2, operadores e consistência diária</h2>
  <p>
    Para conferir tudo o que aconteceu no balcão, clique em <strong>Resumo &amp; Gestão PDV</strong> no
    menu lateral. Ele se expande em 6 telas organizadas para facilitar a conferência do dono:
  </p>

  <div class="figure-block">
    <p class="figure-title">Figura 6 — Painel Resumo &amp; Gestão PDV (conferência separada PDV 1 × PDV 2)</p>
    <div class="ui-frame">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:6px;">
        <div>
          <span class="ui-pill red">Hoje</span>
          <span class="ui-pill" style="background:#1f1f23; border:1px solid #3f3f46; color:#e4e4e7;">Ontem</span>
          <span class="ui-pill" style="background:#1f1f23; border:1px solid #3f3f46; color:#e4e4e7;">7 dias</span>
          <span class="ui-pill" style="background:#1f1f23; border:1px solid #3f3f46; color:#e4e4e7;">Este Mês</span>
        </div>
        <div>
          <span class="ui-pill red">Todos os PDVs</span>
          <span class="ui-pill" style="background:#1f1f23; border:1px solid #3f3f46; color:#e4e4e7;">PDV 1</span>
          <span class="ui-pill blue">PDV 2</span>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:8px;">
        <div style="background:#141416; border:1px solid rgba(224,18,42,0.55); border-radius:6px; padding:8px;">
          <div style="display:flex; justify-content:space-between;"><span class="ui-pill red">PDV 1</span><strong style="color:#4ade80; font-size:9.5pt;">R$ 1.840,50</strong></div>
          <div style="font-size:7.4pt; color:#a1a1aa; margin-top:4px;">12 vendas · 28 peças · Din: R$ 620,00 · PIX: R$ 710,50 · Cartão: R$ 510,00</div>
        </div>
        <div style="background:#141416; border:1px solid rgba(59,130,246,0.55); border-radius:6px; padding:8px;">
          <div style="display:flex; justify-content:space-between;"><span class="ui-pill blue">PDV 2</span><strong style="color:#4ade80; font-size:9.5pt;">R$ 950,00</strong></div>
          <div style="font-size:7.4pt; color:#a1a1aa; margin-top:4px;">6 vendas · 11 peças · Din: R$ 200,00 · PIX: R$ 450,00 · Cartão: R$ 300,00</div>
        </div>
      </div>

      <div style="background:#141416; border:1px solid #27272a; border-radius:6px; padding:7px 9px; font-size:7.5pt; color:#d4d4d8;">
        <strong style="color:#fff;">Vendas Detalhadas (clique na linha para abrir as peças vendidas):</strong><br/>
        ▾ <span class="ui-pill red">PDV 1</span> Cupom PDV-0042 · 10:18 · Operador: João · Cliente: Marcos Auto · <strong style="color:#4ade80;">R$ 252,90</strong><br/>
        <span style="color:#a1a1aa; padding-left:14px;">→ 1x Pastilha Freio Cobreq (R$ 149,90 · Desc -R$ 5,00) · 2x Óleo 5W30 (R$ 108,00)</span>
      </div>
    </div>
    <p class="source-note">Fonte: Painel Resumo &amp; Gestão PDV GuinaCar Automotive (2026).</p>
  </div>

  <ul>
    <li><strong>Log de Vendas &amp; Consistência:</strong> mostra se o dia está <strong>100% consistente</strong> (confere automaticamente se a soma das vendas bate com o dinheiro da gaveta, se todos os turnos foram fechados e se a Redução Z foi feita).</li>
    <li><strong>Resumo do Dia &amp; Relatórios:</strong> exibe os cartões separados do <strong>PDV 1</strong> e do <strong>PDV 2</strong>, a lista de vendas (clicando em qualquer venda você vê exatamente quais peças foram vendidas, quantidades e valores), os <strong>Horários de Pico</strong> (para saber em que hora a loja tem mais movimento) e as <strong>Entradas por Forma de Pagamento</strong> (para bater com o extrato do banco e da maquininha).</li>
    <li><strong>Relatório de Operadores:</strong> mostra quanto cada funcionário vendeu, ticket médio, descontos dados e cancelamentos.</li>
    <li><strong>Histórico de Vendas, Sessões de Caixa e Logs de Auditoria:</strong> permitem filtrar por data e por caixa (<code>PDV 1</code> / <code>PDV 2</code>), abrir qualquer cupom antigo, reimprimir 2ª via e conferir o registro de todas as ações feitas no caixa.</li>
  </ul>

  <h2>5.3 Relatórios de vendas e como baixar planilhas para o Excel</h2>
  <p>
    Em <strong>Relatórios</strong> no menu lateral, você escolhe o período (<em>Hoje, 7 dias, 30 dias, 90 dias</em>
    ou as datas que quiser) e o canal: <strong>Somente E-commerce</strong>, <strong>Somente Balcão (PDV)</strong>
    (podendo filtrar <strong>PDV 1</strong> ou <strong>PDV 2</strong>) ou <strong>Consolidado Geral</strong>.
  </p>
  <p>
    Logo abaixo, na <strong>Central de Exportação para Planilhas</strong>, você pode clicar em
    <strong>Excel (.xlsx)</strong> ou <strong>CSV</strong> para baixar planilhas prontas para abrir no
    Excel ou Google Sheets — tanto de módulos individuais (Vendas, Produtos, Fornecedores, Clientes,
    Caixas, Promoções) quanto o botão <strong>Baixar Backup Completo (13 Abas)</strong>, que reúne a
    loja inteira em um único arquivo Excel!
  </p>
</div>

<!-- ==================== SEÇÃO 6 ==================== -->
<div class="section-break">
  <h1>6 LOJA ONLINE, PROMOÇÕES, CLUBE GUINACAR E EQUIPE</h1>

  <h2>6.1 Atendendo pedidos da loja online (separados do balcão)</h2>
  <p>
    As vendas feitas pelo site <strong>nunca se misturam</strong> com as vendas do balcão. Para
    acompanhar as compras online, acesse <strong>Pedidos &amp; Envios</strong> no menu lateral:
  </p>
  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">Clique em <strong>Fila de Envios do Dia</strong> — ali aparecem apenas os pedidos do site que já estão pagos e prontos para separar.</div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">Clique em <strong>Romaneio</strong> para imprimir a folha de separação com o endereço do cliente e a lista de peças com caixinhas para marcar com caneta.</div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body">Depois de embalar e postar nos Correios/transportadora, clique em <strong>Despachar</strong> e digite o código de rastreio. O cliente recebe automaticamente um e-mail com o rastreio!</div>
    </li>
    <li class="step-item">
      <span class="step-num">4</span>
      <div class="step-body">Se algum cliente pedir troca ou devolução pelo site, o pedido aparece em <strong>Devoluções Solicitadas</strong> para você aprovar ou responder.</div>
    </li>
  </ol>

  <h2>6.2 Criando promoções, cupons e ofertas do Clube GuinaCar por e-mail</h2>
  <p>
    Em <strong>Promoções &amp; Cupons</strong> você cria ações para aumentar as vendas da loja:
  </p>
  <ul>
    <li><strong>Promoções em Produtos:</strong> escolha as peças, defina o desconto (% ou R$) e a data de início e fim. O sistema coloca o selo de oferta e o preço riscado automaticamente — e quando acaba o prazo, volta ao preço normal sozinho!</li>
    <li><strong>Clube GuinaCar (Disparo por E-mail):</strong> marque a opção <em>Exclusiva Clube GuinaCar</em> para criar ofertas especiais para os clientes cadastrados da loja. Você pode ver a prévia do e-mail e clicar em <strong>Enviar E-mail Clube</strong> para disparar a promoção para todos os clientes ativos.</li>
    <li><strong>Cupons de Desconto:</strong> crie códigos fáceis (como <code>GUINA10</code>) para divulgar no WhatsApp e Instagram, podendo definir valor mínimo de compra e limite de usos.</li>
  </ul>

  <h2>6.3 Cadastrando Clientes (CPF e Empresas CNPJ) e Funcionários com segurança</h2>
  <ul>
    <li><strong>Clientes Pessoa Física (CPF) e Pessoa Jurídica (CNPJ):</strong> em <strong>Clientes</strong> você pode cadastrar tanto clientes particulares (<strong>Novo Cliente PF</strong>, com CPF e e-mail opcionais para clientes presenciais — o sistema nunca inventa e-mail ou CPF aleatório) quanto empresas e frotas (<strong>+ Cliente CNPJ</strong>, informando Nome Fantasia, Razão Social, CNPJ e Inscrição Estadual).</li>
    <li><strong>Funcionários:</strong> em <strong>Funcionários → + Novo Funcionário</strong>, crie o login individual de cada vendedor/operador informando nome, e-mail, CPF, cargo e senha. Se um funcionário sair da empresa, basta clicar no botão de <strong>Desativar</strong> — ele perde o acesso imediatamente sem apagar o histórico das vendas que realizou.</li>
  </ul>

  ${renderRealScreen({
    title: 'Figura 7 — Tela real de Gestão de Clientes: Pessoa Física (CPF) e Empresas / Frotas (CNPJ)',
    img: shot05Clientes,
    source: 'Fonte: Captura real do módulo de Clientes PF & PJ GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '29%', left: '80%' },
      { num: '2', top: '29%', left: '65%', color: 'amber' },
      { num: '3', top: '75%', left: '42%', color: 'amber' },
      { num: '4', top: '62%', left: '84%' },
    ],
    legend: [
      { num: '1', label: 'Botão + NOVO CLIENTE (PF)', desc: 'Clique para cadastrar um cliente particular. Se ele não quiser informar e-mail ou CPF, pode deixar em branco!' },
      { num: '2', label: 'Botão + CLIENTE CNPJ', color: 'amber', desc: 'Clique para cadastrar empresas, transportadoras ou frotas com CNPJ, Razão Social e Inscrição Estadual.' },
      { num: '3', label: 'Selo Dourado CNPJ', color: 'amber', desc: 'Identifica rapidamente os clientes empresa na lista para facilitar cobranças e faturamento de frota.' },
      { num: '4', label: 'Botão Editar', desc: 'Precisa mudar um telefone ou colocar o e-mail depois? Clique em Editar e salve em 2 segundos.' },
    ],
  })}

  <h2>6.4 Foto de Perfil para Clientes, Funcionários, Mecânicos e Dono</h2>
  <p>
    Qualquer pessoa que usa o sistema (<strong>Cliente, Funcionário, Mecânico ou Dono</strong>) pode colocar
    sua própria foto de perfil na tela <strong>Minha Conta</strong> (no menu lateral da Central Admin há um
    atalho direto chamado <strong>Minha Conta &amp; Foto</strong>):
  </p>
  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body">Clique em <strong>Minha Conta</strong> no menu superior (ou em <strong>Minha Conta &amp; Foto</strong> na barra esquerda do painel Admin).</div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body">No quadro <strong>Foto de Perfil</strong>, clique no botão vermelho <strong>Adicionar Foto</strong> (ou arraste uma foto JPG, PNG ou WEBP de até 5 MB direto para o quadro).</div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body">Pronto! A foto já aparece na hora no topo do site, na barra lateral e nas bolhas de conversa do Chat. Para trocar ou apagar depois, basta clicar em <strong>Trocar foto</strong> ou <strong>Remover</strong>.</div>
    </li>
  </ol>

  ${renderRealScreen({
    title: 'Figura 13 — Tela real "Minha Conta": como adicionar ou trocar a Foto de Perfil',
    img: shot11MinhaContaFoto,
    source: 'Fonte: Captura real da tela Minha Conta GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '62%', left: '36%' },
      { num: '2', top: '62%', left: '83%' },
      { num: '3', top: '66%', left: '19%' },
    ],
    legend: [
      { num: '1', label: 'Foto Circular de Perfil', desc: 'Mostra sua foto (ou suas iniciais). Clicar diretamente na bolinha também abre a escolha de foto!' },
      { num: '2', label: 'Botão ADICIONAR / TROCAR FOTO', desc: 'Clique aqui para escolher uma imagem do computador ou celular (JPG, PNG ou WEBP até 5 MB).' },
      { num: '3', label: 'Aba MENSAGENS / CHAT', desc: 'A bolinha vermelha mostra quantas mensagens novas o cliente recebeu da Loja ou da Oficina.' },
    ],
  })}

  <h2>6.5 Chat Interno estilo Mercado Livre &amp; Mensagens Automáticas</h2>
  <p>
    Assim como no Mercado Livre, sempre que um cliente faz um <strong>Pedido na Loja</strong> ou tem um carro
    em uma <strong>Ordem de Serviço na Oficina</strong>, ele pode abrir um chat direto dentro do sistema
    (clicando em <strong>Falar com a Loja</strong> em Meus Pedidos ou <strong>Chat com a Oficina</strong> em
    Minha Garagem) para tirar dúvidas ou enviar fotos — e a equipe responde tudo em um só lugar!
  </p>

  ${renderRealScreen({
    title: 'Figura 14 — Tela real da Central de Mensagens & Chat (atendendo Loja e Oficina no mesmo lugar)',
    img: shot12ChatCentral,
    source: 'Fonte: Captura real da Central de Mensagens & Chat (/admin/atendimento) GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '66%', left: '12%' },
      { num: '2', top: '57%', left: '36%' },
      { num: '3', top: '64%', left: '36%' },
      { num: '4', top: '71%', left: '70%' },
    ],
    legend: [
      { num: '1', label: 'Menu ATENDIMENTO & CHAT', desc: 'A bolinha vermelha avisa em tempo real quantas mensagens de clientes estão esperando resposta.' },
      { num: '2', label: 'Filtros Rápidos', desc: 'Filtre em 1 clique por Todos, Pedidos Loja, Oficina ou apenas Não lidas.' },
      { num: '3', label: 'Lista de Conversas', desc: 'Mostra a foto do cliente, o número do Pedido (vermelho) ou da OS (dourado) e quantas mensagens novas há.' },
      { num: '4', label: 'Conversa ao Vivo + Respostas Rápidas', desc: 'Veja o atendimento automático já feito e responda ao cliente (com opção de enviar fotos e usar respostas prontas em 1 clique).' },
    ],
  })}

  <p>
    <strong>Como o Dono configura as Mensagens Automáticas do Primeiro Atendimento:</strong> clique na aba
    <strong>Mensagens Automáticas (Primeiro Atendimento)</strong> em <strong>Atendimento &amp; Chat</strong>.
    Você configura separadamente o atendimento de <strong>Pedidos da Loja</strong> e o da <strong>Oficina Mecânica</strong>:
    edite a mensagem de boas-vindas, o horário de atendimento, os botões clicáveis que o cliente vê (com a
    resposta automática de cada botão) e as <strong>Respostas Rápidas</strong> da equipe — vendo tudo na
    <strong>Prévia ao Vivo</strong> ao lado antes de clicar em <strong>Salvar</strong>!
  </p>

  ${renderRealScreen({
    title: 'Figura 15 — Tela real do Configurador de Mensagens Automáticas com Prévia ao Vivo (exclusivo Dono)',
    img: shot13ChatAutoConfig,
    source: 'Fonte: Captura real do Configurador de Auto-Atendimento GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '41%', left: '56%' },
      { num: '2', top: '52%', left: '50%', color: 'amber' },
      { num: '3', top: '61%', left: '59%' },
      { num: '4', top: '76%', left: '83%' },
    ],
    legend: [
      { num: '1', label: 'Aba Mensagens Automáticas', desc: 'Tela exclusiva do Dono (Admin) para personalizar todo o primeiro atendimento do chat.' },
      { num: '2', label: 'Escolher Loja ou Oficina', color: 'amber', desc: 'Configure mensagens e botões diferentes para quem comprou peças e para quem está com o carro na oficina.' },
      { num: '3', label: 'Ligar / Desligar Auto-Atendimento', desc: 'Marque ou desmarque para ativar ou pausar as mensagens automáticas quando quiser.' },
      { num: '4', label: 'Prévia ao Vivo do Cliente', desc: 'Mostra exatamente como a mensagem de boas-vindas e os botões clicáveis vão aparecer para o cliente!' },
    ],
  })}
</div>

<!-- ==================== SEÇÃO 7 ==================== -->
<div class="section-break">
  <h1>7 PAINEL DE NOTAS FISCAIS (PARA USO FUTURO COM A SEFAZ)</h1>

  <p>
    Como combinado para a fase atual, a loja <strong>pode operar 100% normalmente hoje sem emitir nota
    fiscal</strong>. Porém, pensando no crescimento da GuinaCar, o sistema já conta com uma
    <strong>Central de Monitoramento Fiscal em Tempo Real</strong> pronta e blindada contra erros de
    cadastro.
  </p>

  <div class="figure-block">
    <p class="figure-title">Figura 7 — Central de Monitoramento Fiscal em Tempo Real (para uso futuro com SEFAZ-SP)</p>
    <div class="ui-frame">
      <div class="ui-topbar">
        <strong style="color:#fff;">CENTRAL FISCAL — NFC-e (Balcão) &amp; NF-e (Site)</strong>
        <div style="display:flex; gap:5px;">
          <span class="ui-pill green">● AO VIVO (10s)</span>
          <span class="ui-pill blue">XML Salvo no Banco</span>
          <span class="ui-pill" style="background:#1f1f23; border:1px solid #3f3f46; color:#93c5fd;">Lote XML (.zip)</span>
        </div>
      </div>
      <div class="timeline-grid">
        <div class="tl-step" style="border-top-color:#4ade80;">
          <strong>1. Monitor ao Vivo</strong>
          <span>Acompanha notas autorizando em tempo real.</span>
        </div>
        <div class="tl-step" style="border-top-color:#e0122a;">
          <strong>2. Tratar Rejeições</strong>
          <span>Explica o erro, corrige na tela e reemite.</span>
        </div>
        <div class="tl-step" style="border-top-color:#60a5fa;">
          <strong>3. Vendas s/ Nota</strong>
          <span>Fila de vendas prontas para emitir em 1 clique.</span>
        </div>
        <div class="tl-step" style="border-top-color:#fbbf24;">
          <strong>4. Canc. &amp; Inutiliz.</strong>
          <span>Cancela nota ou inutiliza faixa numérica.</span>
        </div>
        <div class="tl-step" style="border-top-color:#4ade80;">
          <strong>5. Saúde Catálogo</strong>
          <span>Deixa 100% das peças sem erro antes de emitir.</span>
        </div>
      </div>
    </div>
    <p class="source-note">Fonte: Painel Central Fiscal GuinaCar Automotive (2026).</p>
  </div>

  <h3>Quando a loja decidir começar a emitir nota fiscal:</h3>
  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body"><strong>Deixe o catálogo 100% pronto:</strong> abra <strong>Notas Fiscais → Saúde Fiscal do Catálogo</strong> e clique em <strong>Corrigir Todos Automaticamente</strong>. O sistema revisa todas as peças para evitar rejeições por erro de cadastro.</div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body"><strong>Acompanhe em tempo real:</strong> a aba <strong>Monitor em Tempo Real</strong> atualiza sozinha mostrando as notas autorizadas, canceladas ou em processamento.</div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body"><strong>Resolva qualquer rejeição sem dor de cabeça:</strong> se alguma nota for recusada pela SEFAZ, abra <strong>Tratar Rejeições</strong>. O sistema explica o motivo em português claro, permite corrigir a peça ou o CPF do cliente ali mesmo e clicar em <strong>Reemitir Nota Agora</strong>.</div>
    </li>
    <li class="step-item">
      <span class="step-num">4</span>
      <div class="step-body"><strong>Envie os XMLs ao contador em 1 clique:</strong> todos os XMLs ficam guardados com segurança na nuvem. Todo início de mês, basta clicar em <strong>Lote XML (.zip)</strong>, escolher o mês e enviar o arquivo ao contador.</div>
    </li>
  </ol>
</div>

<!-- ==================== SEÇÃO 8 (CENTRO AUTOMOTIVO / OFICINA MECÂNICA) ==================== -->
<div class="section-break">
  <h1>8 CENTRO AUTOMOTIVO — OFICINA MECÂNICA (ROTINA COMPLETA)</h1>

  <h2>8.1 Alternando entre Autopeças e Oficina em 1 clique</h2>
  <p>
    O sistema da <strong>Oficina Mecânica</strong> funciona dentro do mesmo painel da loja,
    compartilhando o <strong>mesmo estoque de peças</strong>, os <strong>mesmos clientes</strong> e o
    <strong>mesmo caixa PDV</strong>. Para alternar entre a loja e a oficina, basta clicar no botão
    seletor no topo do menu lateral esquerdo: <strong>Autopeças (vermelho)</strong> ⇄
    <strong>Oficina (âmbar/dourado)</strong>.
  </p>

  <h2>8.2 Pátio &amp; Boxes: Quadro Kanban e acompanhamento visual dos carros</h2>
  <p>
    Ao entrar no ambiente <strong>Oficina</strong>, você cai direto no <strong>Pátio &amp; Boxes (Hoje)</strong>.
    A tela foi dividida em 3 abas limpas para não acumular informação: <strong>Pátio &amp; Boxes</strong>,
    <strong>Revisões &amp; Pós-Venda</strong> e <strong>Financeiro &amp; Mecânicos</strong> (exclusiva do Dono).
  </p>

  ${renderRealScreen({
    title: 'Figura 8 — Tela real da Oficina: Carros no Pátio em 4 Colunas com Miniaturas Coloridas',
    img: shot06OficinaPatio,
    source: 'Fonte: Captura real do painel Carros na Oficina GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '28%', left: '17%', color: 'amber' },
      { num: '2', top: '26%', left: '57%', color: 'amber' },
      { num: '3', top: '38%', left: '50%' },
      { num: '4', top: '84%', left: '52%', color: 'amber' },
    ],
    legend: [
      { num: '1', label: 'Seletor OFICINA (Dourado)', color: 'amber', desc: 'Quando o botão dourado está aceso, todo o menu esquerdo mostra apenas as funções da Oficina Mecânica.' },
      { num: '2', label: 'Botão + RECEBER CARRO', color: 'amber', desc: 'Chegou um carro novo na oficina? Aperte este botão dourado grande para cadastrar o carro e abrir a OS.' },
      { num: '3', label: 'Aba AGENDAMENTOS ONLINE', desc: 'O quadradinho vermelho ("2 NOVO(S)") avisa na hora quando um cliente marcou horário pelo site!' },
      { num: '4', label: '4 Colunas do Pátio', color: 'amber', desc: 'Veja em 1 segundo cada carro: 1. Orçamentos → 2. Em Serviço → 3. Prontos p/ Retirar → 4. No Caixa PDV.' },
    ],
  })}

  <p>
    Cada carro aparece com sua <strong>miniatura colorida na cor real</strong> e a <strong>placa estilo Mercosul</strong>.
    No modo <strong>Quadro de Boxes (Kanban)</strong>, você enxerga em 1 segundo quais carros estão em
    orçamento, quais estão no elevador/box, quais já estão prontos para o cliente buscar e quais já foram
    enviados para o caixa. Se preferir, pode alternar para a <strong>Grade Ampla</strong> com 1 clique.
  </p>

  <h2>8.3 Recebendo o carro e abrindo a OS em 4 passos (cliente novo, Semáforo e combos)</h2>
  <p>
    Quando um cliente chega na oficina, clique no botão dourado <strong>+ Receber Carro / Nova OS</strong>.
    O sistema guia você em <strong>4 passos simples e numerados</strong>:
  </p>

  <ol class="step-list">
    <li class="step-item">
      <span class="step-num">1</span>
      <div class="step-body"><strong>Passo 1 — Cliente &amp; Carro:</strong> digite a placa se o carro já veio antes. Se for um <strong>cliente novo que nunca comprou na loja</strong>, clique em <strong>+ Cliente ou Carro Novo</strong>: escolha entre <strong>Pessoa Física (CPF opcional)</strong> ou <strong>Empresa / Frota (CNPJ)</strong>, preencha <strong>Nome</strong>, <strong>WhatsApp</strong> e os dados básicos do carro (<strong>Placa, Montadora, Modelo e Cor</strong>) — <em>não precisa criar senha nem e-mail, e os campos deixados em branco ficam limpos sem gerar dados fictícios</em>! Em 1 clique o cliente e o carro já ficam cadastrados.</div>
    </li>
    <li class="step-item">
      <span class="step-num">2</span>
      <div class="step-body"><strong>Passo 2 — Entrada, Checklist de Pertences &amp; Inspeção Semáforo:</strong> na aba <strong>2A (Entrada)</strong>, registre a queixa do cliente, escolha o <strong>Mecânico</strong>, o <strong>Box/Elevador</strong>, o KM de entrada, o nível de combustível e marque os pertences deixados no carro (<em>Chave Reserva, Documento, Estepe, Macaco, avarias visíveis</em>) para proteção jurídica da oficina. Na aba <strong>2B (Inspeção Semáforo)</strong>, avalie até 16 itens vitais (Freios, Pneus, Óleo, Arrefecimento, Suspensão, Bateria) clicando em <strong style="color:#16a34a;">OK (Verde)</strong>, <strong style="color:#d97706;">Atenção (Amarelo)</strong> ou <strong style="color:#dc2626;">Crítico (Vermelho)</strong> — ou use <strong>Marcar Restantes como OK</strong> para ganhar velocidade.</div>
    </li>
    <li class="step-item">
      <span class="step-num">3</span>
      <div class="step-body"><strong>Passo 3 — Peças, Pacotes Rápidos, Serviços &amp; Fotos:</strong> lance peças direto do <strong>estoque da autopeças</strong> (o sistema só baixa do estoque quando a OS é aprovada ou entra em execução; se cancelar, estorna sozinho!), escolha serviços da tabela para incluir na hora (ou digite peça/serviço avulso apertando <strong>Enter</strong>), use os botões de <strong>Pacotes Rápidos em 1 Clique</strong> (<em>Troca de Óleo &amp; Filtros, Revisão de Freios, Revisão Completa, Alinhamento, Scanner</em>) e anexe <strong>fotos do carro</strong> (o sistema salva automaticamente suas peças e serviços antes de anexar fotos, ao trocar de passo ou ao fechar a janela).</div>
    </li>
    <li class="step-item">
      <span class="step-num">4</span>
      <div class="step-body"><strong>Passo 4 — Entrega, OS Detalhada (A4), Link do Cliente &amp; Pagamento:</strong> quando o cliente chegar para buscar o carro, clique em <strong>Imprimir OS Detalhada (A4)</strong> (já sai com todos os dados da entrada, Laudo Semáforo colorido, peças, serviços, garantia e espaço para assinatura), programe a <strong>Próxima Revisão</strong> em 1 clique (<em>+6 meses / +10 mil km</em>) e escolha como receber: <strong>Opção A — Receber Agora na Oficina</strong> (PIX, Cartão ou Dinheiro) ou <strong>Opção B — Enviar para o Caixa PDV</strong> (aparece no botão <em>OS Oficina</em> do caixa).</div>
    </li>
  </ol>

  ${renderRealScreen({
    title: 'Figura 9 — Tela real da Ordem de Serviço: Linha do Tempo de 5 Etapas e Serviços em 1 Toque',
    img: shot07OficinaOs,
    source: 'Fonte: Captura real da tela de Ordem de Serviço (OS) GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '22%', left: '22%' },
      { num: '2', top: '28%', left: '49%', color: 'amber' },
      { num: '3', top: '44%', left: '58%', color: 'amber' },
      { num: '4', top: '60%', left: '32%', color: 'amber' },
    ],
    legend: [
      { num: '1', label: 'Botão Verde de Próximo Passo', desc: 'Terminou o serviço no carro? Clique neste botão verde para mudar para "Pronto p/ Retirar" e liberar o pagamento.' },
      { num: '2', label: 'Linha do Tempo de 5 Etapas', color: 'amber', desc: 'Mostra exatamente onde o carro está. O passo 5 (Pago & Entregue) fica com cadeado até o carro ficar pronto!' },
      { num: '3', label: '4 Abas da Ordem de Serviço', color: 'amber', desc: '1. Cliente e Carro · 2. Entrada do Carro · 3. Peças e Serviços · 4. Pagamento e Entrega.' },
      { num: '4', label: 'Serviços Prontos (1 Toque)', color: 'amber', desc: 'Clique em "+ Troca de Óleo", "+ Revisão de Freios" ou "+ Alinhamento" para lançar sem precisar digitar nada!' },
    ],
  })}

  <p>
    Cada Ordem de Serviço conta com uma <strong>Linha do Tempo Unificada de 5 Etapas</strong>
    (<strong>1. Orçamento → 2. Aprovado → 3. Em Serviço → 4. Pronto p/ Retirar → 5. Pago &amp; Entregue</strong>)
    no topo da tela: o Dono e o Mecânico mudam a etapa em <strong>1 clique</strong> (sem procurar em menus),
    e o cliente vê exatamente a mesma régua no celular. <strong>Regra de segurança:</strong> o sistema só
    libera o pagamento (na Oficina, no Caixa PDV ou pelo site) depois que o serviço for concluído e
    marcado como <strong>4. Pronto p/ Retirar</strong>!
  </p>

  <h2>8.4 Link de Acompanhamento &amp; Aprovação Online pelo Cliente no celular</h2>
  <p>
    Cada Ordem de Serviço gera automaticamente um <strong>link exclusivo e seguro</strong> para o dono do
    carro. No Passo 4 (ou clicando no botão <strong>WhatsApp</strong> no Pátio), você envia a mensagem pronta
    com esse link direto para o celular do cliente — <strong>sem que ele precise baixar aplicativo nem criar senha</strong>!
  </p>

  ${renderRealScreen({
    title: 'Figura 12 — Tela real do Cliente ("Minha Garagem & Serviços"): Acompanhamento ao Vivo',
    img: shot10MinhaOficina,
    source: 'Fonte: Captura real da área do cliente Minha Garagem & Oficina GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '38%', left: '38%', color: 'amber' },
      { num: '2', top: '50%', left: '82%' },
      { num: '3', top: '74%', left: '61%', color: 'amber' },
      { num: '4', top: '91%', left: '52%' },
    ],
    legend: [
      { num: '1', label: '3 Abas do Cliente', color: 'amber', desc: 'O cliente alterna entre Serviços ao Vivo, seus Agendamentos e o Histórico completo dos carros dele.' },
      { num: '2', label: 'Imprimir / Salvar PDF', desc: 'Em 1 clique o cliente baixa ou imprime o relatório completo da OS com todas as peças e garantia.' },
      { num: '3', label: 'Linha do Tempo ao Vivo', color: 'amber', desc: 'Exatamente a mesma régua de 5 etapas que o mecânico atualiza na oficina — sem precisar ficar ligando!' },
      { num: '4', label: 'Trava de Pagamento Seguro', desc: 'Avisa com clareza que o cliente só paga depois que o serviço for terminado e revisado no box.' },
    ],
  })}

  <p>
    Assim que o cliente aprova pelo celular, o sistema <strong>muda o status da OS automaticamente para Aprovada</strong>,
    reserva as peças no estoque e registra o nome e a hora da aprovação digital no histórico da OS!
  </p>

  <h2>8.5 Pós-Venda e Revisões Preventivas (chamando clientes no WhatsApp)</h2>
  <p>
    Na aba <strong>Revisões &amp; Pós-Venda</strong> (no menu lateral ou no topo do Pátio), o sistema mostra
    automaticamente os carros cuja próxima revisão preventiva (ex.: 6 meses ou 10.000 km) está
    <strong style="color:#dc2626;">Atrasada</strong> ou <strong style="color:#d97706;">Vencendo nos próximos 30 dias</strong>.
    Basta clicar no botão verde <strong>Chamar no WhatsApp</strong> que o sistema já abre a conversa com
    uma mensagem educada e personalizada com o nome do cliente, modelo do carro, placa e data da revisão!
  </p>

  <h2>8.6 Garagem de Veículos, Catálogo de Serviços, Comissões e Relatórios</h2>
  <ul>
    <li><strong>Garagem / Veículos:</strong> mostra todos os carros atendidos na oficina com miniatura colorida, placa Mercosul, KM atual e o botão <strong>Histórico</strong> (prontuário completo de todas as manutenções já feitas naquele carro).</li>
    <li><strong>Catálogo de Serviços:</strong> tabela padrão de mão de obra da oficina (troca de óleo, freios, suspensão, alinhamento, scanner) para lançar serviços com preço padronizado em 1 clique.</li>
    <li><strong>Mecânicos &amp; Comissões:</strong> em <strong>Mecânicos &amp; Equipe</strong>, o Dono marca quem é mecânico e define a <strong>% de comissão sobre a mão de obra</strong>. O sistema calcula automaticamente o valor de comissão de cada mecânico no mês!</li>
    <li><strong>Relatórios &amp; Excel da Oficina:</strong> separa faturamento em <strong>Peças × Mão de Obra</strong>, taxa de conversão de orçamentos, ranking de mecânicos, serviços mais realizados e exportação pronta em <strong>Excel (.xlsx)</strong> e <strong>CSV</strong>.</li>
  </ul>

  <h2>8.7 Portal do Cliente no Site: Agendamento Online e Minha Garagem</h2>
  <ul>
    <li><strong>Tabela de Serviços &amp; Agendamento Online (<code>/centro-automotivo</code>):</strong> qualquer cliente acessa pelo menu do site, confere os preços de mão de obra da oficina e agenda dia e horário disponíveis (segunda a sexta das 08h às 18h e sábados até 13h, com limite automático de vagas por horário).</li>
    <li><strong>Aba "Agendamentos Online" na Oficina:</strong> todo agendamento feito no site aparece automaticamente na aba <strong>Agendamentos Online</strong> do painel da Oficina e no sino de notificações. O Dono pode confirmar com recado personalizado, falar no WhatsApp ou clicar em <strong>Carro Chegou · Abrir OS</strong> para gerar a OS já preenchida em 1 clique!</li>
    <li><strong>Minha Garagem &amp; Serviços (<code>/minha-oficina</code>):</strong> área exclusiva do cliente logado para acompanhar a linha do tempo de 5 etapas, aprovar orçamentos, ver o histórico de manutenções, filtrar peças compatíveis com o carro no catálogo em 1 clique e pagar a OS online por PIX ou Cartão somente após ficar <strong>Pronto p/ Retirar</strong>.</li>
  </ul>

  ${renderRealScreen({
    title: 'Figura 10 — Tela real de Agendamentos Online recebidos na Oficina (para o Dono confirmar)',
    img: shot08OficinaAgenda,
    source: 'Fonte: Captura real da aba Agendamentos Online da Oficina GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '38%', left: '50%', color: 'amber' },
      { num: '2', top: '56%', left: '49%', color: 'amber' },
      { num: '3', top: '69%', left: '53%', color: 'amber' },
      { num: '4', top: '69%', left: '92%' },
    ],
    legend: [
      { num: '1', label: 'Aba AGENDAMENTOS ONLINE', color: 'amber', desc: 'Clique aqui todos os dias de manhã para ver os novos horários marcados pelos clientes no site.' },
      { num: '2', label: 'Filtros Rápidos', color: 'amber', desc: 'Separe rapidamente os agendamentos que ainda precisam do seu "OK" dos que já estão confirmados.' },
      { num: '3', label: 'Aguardando Confirmação', color: 'amber', desc: 'Cartão amarelo indica cliente novo esperando você confirmar o horário (com recado opcional).' },
      { num: '4', label: 'Confirmado → Abrir OS', desc: 'Quando o carro chegar na oficina, basta clicar em "Carro Chegou · Abrir OS" para gerar a OS pronta!' },
    ],
  })}

  ${renderRealScreen({
    title: 'Figura 11 — Tela real do Site do Cliente: Tabela de Serviços e Botão de Agendamento Online',
    img: shot09PortalCliente,
    source: 'Fonte: Captura real do Portal Centro Automotivo (/centro-automotivo) GuinaCar Automotive (2026).',
    pins: [
      { num: '1', top: '43%', left: '17%', color: 'amber' },
      { num: '2', top: '43%', left: '36%' },
      { num: '3', top: '55%', left: '20%', color: 'amber' },
      { num: '4', top: '84%', left: '49%', color: 'amber' },
    ],
    legend: [
      { num: '1', label: 'Botão AGENDAR SERVIÇO ONLINE', color: 'amber', desc: 'O cliente clica aqui, escolhe o dia, o horário livre e o serviço que deseja fazer.' },
      { num: '2', label: 'Botão MINHA GARAGEM', desc: 'Leva o cliente direto para ver os carros dele, o histórico de revisões e o serviço ao vivo.' },
      { num: '3', label: 'Tabela de Preços Transparente', color: 'amber', desc: 'Mostra os serviços da oficina com valor de referência, tempo estimado e dias de garantia.' },
      { num: '4', label: 'Botão + AGENDAR em cada serviço', color: 'amber', desc: 'Em 1 clique o serviço já vai pré-selecionado para a agenda do cliente.' },
    ],
  })}
</div>

<!-- ==================== APÊNDICE A (CARTÃO PARA IMPRIMIR) ==================== -->
<div class="section-break">
  <h1>APÊNDICE A — CARTÃO DE ATALHOS DO CAIXA E DA OFICINA (IMPRIMIR)</h1>
  <p class="no-indent" style="margin-bottom:14px;">
    <strong>Dica:</strong> imprima esta página e cole ao lado do monitor do <strong>PDV 1</strong> e do
    <strong>PDV 2</strong> para consulta rápida durante o atendimento no balcão!
  </p>

  <div class="shortcut-poster">
    <div style="background:#0b0b0c; border-radius:6px; border-bottom:4px solid #e0122a; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; margin-bottom:14px;">
      <img src="${logoHeader}" alt="GuinaCar" style="height:34px; object-fit:contain;" />
      <span style="color:#ffffff; font-weight:700; font-size:10.5pt; letter-spacing:0.06em;">COLA RÁPIDA DO CAIXA (PDV)</span>
    </div>

    <table class="abnt-table" style="font-size:10.5pt;">
      <thead>
        <tr>
          <th style="width:20%; text-align:center;">Tecla</th>
          <th style="width:36%;">Função</th>
          <th>Quando usar no balcão</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:center;"><span class="kbd">F2</span></td>
          <td><strong>Buscar / Bipar Peça</strong></td>
          <td>Coloca o cursor direto na caixa de busca para bipar ou digitar a peça.</td>
        </tr>
        <tr>
          <td style="text-align:center;"><span class="kbd">F3</span></td>
          <td><strong>Consultar Peça (Scanner)</strong></td>
          <td>Bipa o código para ver preço, estoque, prateleira e carros <strong>sem lançar na venda</strong>.</td>
        </tr>
        <tr>
          <td style="text-align:center;"><span class="kbd">F6</span></td>
          <td><strong>Identificar Cliente</strong></td>
          <td>Busca cliente cadastrado ou faz cadastro rápido na hora.</td>
        </tr>
        <tr>
          <td style="text-align:center;"><span class="kbd">F7</span></td>
          <td><strong>Orçamentos / Pré-venda</strong></td>
          <td>Salva orçamento para o cliente ou puxa um orçamento salvo para fechar venda.</td>
        </tr>
        <tr>
          <td style="text-align:center;"><span class="kbd">F8</span></td>
          <td><strong>Desconto na Venda</strong></td>
          <td>Aplica desconto no total (até 5% livre p/ funcionário; acima pede senha do Dono).</td>
        </tr>
        <tr>
          <td style="text-align:center;"><span class="kbd">F9</span></td>
          <td><strong>Consultar / Ajustar Estoque</strong></td>
          <td>Verifica disponibilidade e ajusta estoque sem sair da tela do caixa.</td>
        </tr>
        <tr>
          <td style="text-align:center;"><span class="kbd">F10</span></td>
          <td><strong>Retiradas Online</strong></td>
          <td>Confirma entrega de pedidos comprados no site para retirar na loja.</td>
        </tr>
        <tr>
          <td style="text-align:center;"><span class="kbd">F12</span></td>
          <td><strong>Finalizar Pagamento</strong></td>
          <td>Abre tela de pagamento (Dinheiro c/ troco, PIX, Débito, Crédito ou Misto).</td>
        </tr>
        <tr>
          <td style="text-align:center;"><span class="kbd">ESC</span></td>
          <td><strong>Fechar Janela</strong></td>
          <td>Fecha qualquer janela aberta e volta para a tela de vendas.</td>
        </tr>
      </tbody>
    </table>

    <div style="margin-top:12px; padding:10px 12px; background:#fef2f2; border:1px solid #fca5a5; border-radius:6px; font-size:9.8pt; line-height:1.45;">
      <strong style="color:#b91c1c;">ORDEM OBRIGATÓRIA TODOS OS DIAS NO PDV 1 E PDV 2:</strong><br/>
      <strong>1º</strong> Escolher o PDV → <strong>2º</strong> Abrir o Dia → <strong>3º</strong> Entrada de Operador (troco) →
      <strong>4º</strong> Vender / Receber OS / Troca de Turno → <strong>5º</strong> Fechar Turno (contar gaveta) → <strong>6º</strong> Redução Z no fim do dia.
    </div>

    <div style="margin-top:10px; padding:10px 12px; background:#fffbeb; border:1px solid #fcd34d; border-radius:6px; font-size:9.8pt; line-height:1.45;">
      <strong style="color:#92400e;">FLUXO SIMPLES DA OFICINA MECÂNICA (4 PASSOS NA OS):</strong><br/>
      <strong>Passo 1:</strong> Escolher carro ou cadastrar Cliente + Carro na hora → <strong>Passo 2:</strong> Entrada, Box e Inspeção Semáforo (🟢🟡🔴) →
      <strong>Passo 3:</strong> Peças do estoque, Pacotes 1-Clique e Fotos → <strong>Passo 4:</strong> Imprimir OS A4, enviar Link no WhatsApp e receber na Oficina ou no Caixa PDV.
    </div>
  </div>
</div>

<!-- ==================== APÊNDICE B (GUIA SOS) ==================== -->
<div class="section-break">
  <h1>APÊNDICE B — GUIA SOS: RESOLVA IMPREVISTOS EM 10 SEGUNDOS</h1>
  <p>
    Se acontecer qualquer imprevisto durante o dia, não precisa ficar preocupado! Consulte a tabela
    abaixo com as soluções rápidas para as situações mais comuns da loja:
  </p>

  <div class="table-caption">Quadro 3 — Perguntas frequentes e soluções rápidas no dia a dia</div>
  <table class="abnt-table" style="font-size:9.5pt;">
    <thead>
      <tr>
        <th style="width:36%;">O que aconteceu?</th>
        <th>Como resolver na hora</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Bipei a peça errada na venda</strong></td>
        <td>No cupom à direita, clique no botão de lixeira (ou no sinal de <strong>−</strong>) ao lado da peça errada para removê-la antes de finalizar.</td>
      </tr>
      <tr>
        <td><strong>O leitor de código de barras não bipou a peça</strong></td>
        <td>Clique no campo de busca (<span class="kbd">F2</span>) e bipe novamente. Se a peça ainda não tem código de barras cadastrado, digite o nome dela na busca.</td>
      </tr>
      <tr>
        <td><strong>Quero dar mais de 5% de desconto</strong></td>
        <td>Ao digitar um desconto acima de 5%, o sistema pede a autorização do gerente: basta o Dono digitar o e-mail e a senha dele na janelinha que aparece.</td>
      </tr>
      <tr>
        <td><strong>O sistema não deixa fazer a Redução Z</strong></td>
        <td>Significa que ainda existe um operador com o turno aberto naquele PDV. Feche primeiro o turno do operador (informando o dinheiro da gaveta) e depois clique em Redução Z.</td>
      </tr>
      <tr>
        <td><strong>O sistema demorou 30 segundos na primeira vez de manhã</strong></td>
        <td>No plano gratuito de servidor, ele "dorme" depois de 15 minutos sem uso e acorda na primeira ação. Basta aguardar alguns segundos (para ficar instantâneo o dia todo, basta ativar o plano Starter).</td>
      </tr>
      <tr>
        <td><strong>Posso usar o PDV (.exe) no caixa e o Painel no navegador ao mesmo tempo?</strong></td>
        <td><strong>Sim!</strong> Não dá nenhum conflito. O aplicativo do caixa e o navegador funcionam de forma independente e atualizam os dados em tempo real.</td>
      </tr>
      <tr>
        <td><strong>Esqueci minha senha de acesso</strong></td>
        <td>Na tela de login, clique em <strong>Esqueci minha senha</strong> (ou peça para o Dono cadastrar uma nova senha em <em>Funcionários</em>).</td>
      </tr>
      <tr>
        <td><strong>O cupom não saiu na impressora térmica</strong></td>
        <td>Verifique se a impressora está ligada com papel e, no aplicativo do caixa, confira no menu superior <strong>Impressora Térmica</strong> se ela está selecionada. Você sempre pode reimprimir a 2ª via no histórico de vendas!</td>
      </tr>
      <tr>
        <td><strong>Chegou um cliente novo na oficina e ele não tem cadastro</strong></td>
        <td>Clique em <strong>+ Receber Carro / Nova OS → + Cliente ou Carro Novo</strong>. Basta digitar o <strong>Nome</strong>, o <strong>WhatsApp</strong> e a placa/modelo do carro — não exige CPF, e-mail nem senha!</td>
      </tr>
      <tr>
        <td><strong>Preciso apagar uma OS criada por engano</strong></td>
        <td>Na lista <strong>Ordens de Serviço</strong> clique em <strong>Excluir</strong> (ou, dentro da OS no Passo 4, em <strong>Excluir OS</strong>) e confirme. As peças reservadas voltam ao estoque sozinhas. Se o cliente só desistiu, prefira <strong>Cancelar OS</strong> para manter o histórico. OS já recebida no Caixa PDV não pode ser excluída, e OS paga na oficina só o Dono apaga.</td>
      </tr>
      <tr>
        <td><strong>O cliente da oficina desistiu do orçamento. As peças somem do estoque?</strong></td>
        <td><strong>Não!</strong> Enquanto a OS está em <em>Orçamento</em>, o estoque não é baixado. E mesmo se já tiver sido aprovada, ao clicar em <strong>Cancelar OS</strong> todas as peças voltam automaticamente para o estoque da loja.</td>
      </tr>
      <tr>
        <td><strong>Como receber o pagamento de uma OS no caixa PDV?</strong></td>
        <td>No Passo 4 da OS, clique em <strong>Enviar para o Caixa PDV</strong>. Depois, no PDV de Balcão, clique no botão <strong>OS Oficina</strong> no topo, escolha o carro e receba normalmente (entra na gaveta e na Redução Z!).</td>
      </tr>
    </tbody>
  </table>
  <p class="source-note">Fonte: Guia de suporte operacional GuinaCar Automotive (2026).</p>
</div>

<!-- ==================== GLOSSÁRIO SIMPLES ==================== -->
<div class="section-break">
  <h1>GLOSSÁRIO SIMPLES (SEM TERMOS DIFÍCEIS)</h1>
  <p>
    Abaixo está a tradução direta, em português do dia a dia, de algumas palavras que aparecem nas
    telas do sistema:
  </p>

  <table class="abnt-table" style="font-size:9.5pt;">
    <thead>
      <tr>
        <th style="width:28%;">Palavra na Tela</th>
        <th>O que significa na prática</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>PDV (PDV 1 / PDV 2)</strong></td>
        <td><em>Ponto de Venda</em> — é o computador do caixa onde o funcionário atende o cliente no balcão.</td>
      </tr>
      <tr>
        <td><strong>Fundo de Troco</strong></td>
        <td>Dinheiro em cédulas e moedas que já fica dentro da gaveta manual no início do turno para dar troco aos clientes.</td>
      </tr>
      <tr>
        <td><strong>Sangria</strong></td>
        <td>Retirada de dinheiro da gaveta durante o expediente (por exemplo, recolhimento de dinheiro pelo dono ou pagamento de despesa rápida).</td>
      </tr>
      <tr>
        <td><strong>Suprimento</strong></td>
        <td>Entrada extra de dinheiro colocada na gaveta durante o expediente (por exemplo, reforço de troco).</td>
      </tr>
      <tr>
        <td><strong>Troca de Turno</strong></td>
        <td>Quando um operador fecha a sua parte do caixa (ex.: na hora do almoço) e outro colega entra no mesmo PDV para continuar vendendo.</td>
      </tr>
      <tr>
        <td><strong>Redução Z</strong></td>
        <td>Fechamento oficial do fim do dia daquele PDV, somando todos os turnos e vendas da data.</td>
      </tr>
      <tr>
        <td><strong>Markup sobre Custo</strong></td>
        <td>Porcentagem somada em cima do preço de custo para formar o preço de venda (ex.: custo R$ 100 + 50% de markup = venda R$ 150).</td>
      </tr>
      <tr>
        <td><strong>XML da NF-e</strong></td>
        <td>Arquivo digital oficial da nota fiscal enviado pelo distribuidor/fornecedor que o sistema lê automaticamente para cadastrar peças e somar estoque.</td>
      </tr>
      <tr>
        <td><strong>SKU / Código EAN</strong></td>
        <td>Códigos de identificação da peça (o EAN são os números embaixo das listras do código de barras da caixa).</td>
      </tr>
      <tr>
        <td><strong>NCM / CEST / CFOP</strong></td>
        <td>Códigos de impostos usados pela Receita/SEFAZ na emissão de nota fiscal (o sistema ajuda a preencher e validar automaticamente).</td>
      </tr>
      <tr>
        <td><strong>Romaneio</strong></td>
        <td>Folha impressa com a lista de peças e o endereço do cliente para ajudar a separar e embalar os pedidos vendidos pelo site.</td>
      </tr>
      <tr>
        <td><strong>Dashboard</strong></td>
        <td>Painel inicial de resumo do Dono com os números mais importantes da loja no dia e no mês.</td>
      </tr>
      <tr>
        <td><strong>Ordem de Serviço (OS)</strong></td>
        <td>Documento oficial da oficina com dados do carro na entrada, laudo técnico, peças usadas, mão de obra, fotos, garantia e total a pagar.</td>
      </tr>
      <tr>
        <td><strong>Inspeção Semáforo (🟢🟡🔴)</strong></td>
        <td>Checklist visual de 16 pontos críticos do carro (Verde = OK, Amarelo = Atenção, Vermelho = Crítico/Trocar), usado nas maiores oficinas do Brasil.</td>
      </tr>
      <tr>
        <td><strong>Quadro Kanban / Boxes</strong></td>
        <td>Painel visual em colunas que mostra em qual etapa cada carro está na oficina (Orçamento, No Box, Pronto ou No Caixa PDV).</td>
      </tr>
      <tr>
        <td><strong>Link Público da OS</strong></td>
        <td>Endereço seguro enviado no WhatsApp para o cliente ver fotos, laudo Semáforo e aprovar o orçamento pelo celular em 1 clique, sem senha.</td>
      </tr>
    </tbody>
  </table>
  <p class="source-note">Fonte: Elaborado para o treinamento da equipe GuinaCar Autopeças (2026).</p>
</div>

<!-- ==================== REFERÊNCIAS NORMATIVAS ==================== -->
<div class="section-break">
  <h1>REFERÊNCIAS NORMATIVAS</h1>
  <p class="no-indent" style="margin-bottom:14px; line-height:1.35;">
    ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS (ABNT). <strong>ABNT NBR 6024</strong>: Informação e documentação — Numeração progressiva das seções de um documento — Apresentação. Rio de Janeiro: ABNT, 2012.
  </p>
  <p class="no-indent" style="margin-bottom:14px; line-height:1.35;">
    ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS (ABNT). <strong>ABNT NBR 6027</strong>: Informação e documentação — Sumário — Apresentação. Rio de Janeiro: ABNT, 2012.
  </p>
  <p class="no-indent" style="margin-bottom:14px; line-height:1.35;">
    ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS (ABNT). <strong>ABNT NBR 14724</strong>: Informação e documentação — Trabalhos acadêmicos — Apresentação. Rio de Janeiro: ABNT, 2011.
  </p>
  <p class="no-indent" style="margin-bottom:14px; line-height:1.35;">
    BRASIL. Lei nº 8.078, de 11 de setembro de 1990. Dispõe sobre a proteção do consumidor e dá outras providências (Código de Defesa do Consumidor). <strong>Diário Oficial da União</strong>, Brasília, DF, 12 set. 1990.
  </p>
  <p class="no-indent" style="margin-bottom:14px; line-height:1.35;">
    BRASIL. Lei nº 13.709, de 14 de agosto de 2018. Lei Geral de Proteção de Dados Pessoais (LGPD). <strong>Diário Oficial da União</strong>, Brasília, DF, 15 ago. 2018.
  </p>
  <p class="no-indent" style="margin-bottom:14px; line-height:1.35;">
    GUINACAR AUTOPEÇAS. <strong>Documentação Técnica e Operacional da Plataforma GuinaCar Automotive</strong> (Documentos 01 a 10). Barueri, SP: GuinaCar Automotive, 2026.
  </p>

  <div style="margin-top:44px; background:#0b0b0c; border-radius:8px; border-bottom:4px solid #e0122a; padding:18px 20px; text-align:center; color:#d4d4d8; font-size:9.5pt;">
    <img src="${logoHeader}" alt="GuinaCar Automotive" style="height:36px; margin-bottom:8px; object-fit:contain;" /><br/>
    <strong style="color:#ffffff;">GuinaCar Autopeças · CNPJ 24.642.205/0001-39</strong><br/>
    Rua Iguape, 7 — Jardim Maria Helena, Barueri/SP · CEP 06417-010<br/>
    WhatsApp: (11) 99815-8461 · E-mail: guinacarautomotive@guinacar.com.br
  </div>
</div>

</body>
</html>
`

const htmlOutPath = path.join(__dirname, 'manual-usuario-guinacar.html')
const pdfOutPath = path.join(__dirname, 'Manual-do-Usuario-GuinaCar-Autopecas-ABNT.pdf')

fs.writeFileSync(htmlOutPath, html, 'utf8')
console.log('HTML gerado em:', htmlOutPath)

const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]

const browserExe = chromeCandidates.find((p) => fs.existsSync(p))
if (!browserExe) {
  throw new Error('Nenhum navegador Chromium (Chrome/Edge) encontrado para renderizar o PDF.')
}

const fileUrl = 'file:///' + htmlOutPath.replace(/\\/g, '/')
console.log('Renderizando PDF ABNT com:', browserExe)

execFileSync(
  browserExe,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--no-pdf-header-footer',
    `--print-to-pdf=${pdfOutPath}`,
    fileUrl,
  ],
  { stdio: 'inherit' }
)

const stats = fs.statSync(pdfOutPath)
console.log(`PDF ABNT gerado com sucesso! (${Math.round(stats.size / 1024)} KB) -> ${pdfOutPath}`)
try { fs.unlinkSync(htmlOutPath) } catch {}
