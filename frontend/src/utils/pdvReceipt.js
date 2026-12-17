import toast from 'react-hot-toast'
import { formatCurrency } from './formatCurrency'

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function fmtDate(iso) {
  if (!iso) return new Date().toLocaleString('pt-BR')
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
}

function fmtCpf(cpf = '') {
  const d = String(cpf).replace(/\D/g, '')
  if (d.length === 11) {
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
  }
  if (d.length === 14) {
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
  }
  return cpf
}

function dispatchThermalHtml(html, blockedMsg) {
  if (typeof window !== 'undefined' && window.guinacarDesktop?.printHtml) {
    const cleanHtml = html.replace(/<script>[\s\S]*?<\/script>/gi, '')
    window.guinacarDesktop
      .printHtml(cleanHtml)
      .then((res) => {
        if (res?.ok) {
          toast.success('Cupom enviado para a impressora térmica!', { duration: 1800 })
        } else if (res?.error) {
          toast.error(`Erro na impressão: ${res.error}`)
        }
      })
      .catch(() => {
        toast.error('Não foi possível imprimir na impressora configurada.')
      })
    return
  }

  const win = window.open('', '_blank', 'width=380,height=720')
  if (!win) {
    if (blockedMsg) toast.error(blockedMsg)
    return
  }
  try {
    win.opener = null
  } catch {
    // ignore
  }
  win.document.write(html)
  win.document.close()
}

export function printPdvReceipt(sale, { isReprint = false, notaFiscal = null } = {}) {
  if (!sale) return

  const itemsHtml = (sale.itens || [])
    .map((item, idx) => {
      const gross = Number(item.precoUnitario) * item.quantidade
      const desc = Number(item.descontoItem || 0)
      const net = Math.max(0, gross - desc)
      return `
      <tr>
        <td colspan="3" class="item-name">${String(idx + 1).padStart(2, '0')} ${escapeHtml(item.nome)}</td>
      </tr>
      <tr class="item-nums">
        <td>${item.quantidade} UN x ${formatCurrency(Number(item.precoUnitario))}</td>
        <td></td>
        <td class="right bold">${formatCurrency(gross)}</td>
      </tr>${
        desc > 0
          ? `<tr class="item-nums">
        <td colspan="2">Desc. item (-${formatCurrency(desc)})</td>
        <td class="right bold">${formatCurrency(net)}</td>
      </tr>`
          : ''
      }`
    })
    .join('')

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Cupom ${escapeHtml(sale.numeroCupom || `#${sale.id}`)}</title>
  <style>
    @page { size: 80mm auto; margin: 3mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      color: #000;
      width: 74mm;
      margin: 0 auto;
      padding: 4px 2px 18px;
      font-size: 11px;
      line-height: 1.35;
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .title { font-size: 14px; font-weight: 700; letter-spacing: 0.5px; }
    .hr { border-top: 1px dashed #000; margin: 7px 0; }
    table { width: 100%; border-collapse: collapse; }
    .item-name { padding-top: 4px; font-weight: 700; font-size: 10.5px; }
    .item-nums td { padding-bottom: 3px; font-size: 10.5px; }
    .totals td { padding: 2px 0; font-size: 11px; }
    .grand td { font-size: 13px; font-weight: 700; padding-top: 4px; }
    .tag { display: inline-block; border: 1px solid #000; padding: 1px 6px; font-size: 10px; font-weight: 700; margin-top: 4px; }
    .muted { font-size: 9.5px; color: #222; }
  </style>
</head>
<body>
  <div class="center">
    <div class="title">GUINACAR AUTOPEÇAS</div>
    <div class="muted">CNPJ: 24.642.205/0001-39</div>
    <div class="muted">Rua Iguape, 7 - Jd. Maria Helena - Barueri/SP</div>
    <div class="muted">WhatsApp: (11) 99815-8461</div>
    <div class="tag">${isReprint ? '2ª VIA · ' : ''}COMPROVANTE DE VENDA PDV</div>
  </div>

  <div class="hr"></div>
  <div><strong>CUPOM:</strong> ${escapeHtml(sale.numeroCupom || `#${sale.id}`)}</div>
  <div><strong>DATA:</strong> ${escapeHtml(fmtDate(sale.criadoEm))}</div>
  <div><strong>OPERADOR:</strong> ${escapeHtml(sale.vendedorNome || 'Balcão')}</div>
  <div><strong>CLIENTE:</strong> ${escapeHtml(sale.clienteNome || 'Consumidor Final')}</div>
  ${sale.cpfNota ? `<div><strong>CPF/CNPJ:</strong> ${escapeHtml(fmtCpf(sale.cpfNota))}</div>` : ''}
  ${sale.status === 'CANCELADO' ? `<div class="center tag">*** VENDA CANCELADA ***</div>` : ''}

  <div class="hr"></div>
  <table>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div class="hr"></div>
  <table class="totals">
    <tr><td>Subtotal</td><td class="right">${formatCurrency(Number(sale.subtotal))}</td></tr>
    ${Number(sale.desconto) > 0 ? `<tr><td>Desconto</td><td class="right">- ${formatCurrency(Number(sale.desconto))}</td></tr>` : ''}
    <tr class="grand"><td>TOTAL A PAGAR</td><td class="right">${formatCurrency(Number(sale.total))}</td></tr>
  </table>

  <div class="hr"></div>
  <div><strong>PAGAMENTO:</strong> ${escapeHtml(sale.detalhesPagamento || sale.formaPagamento || '—')}</div>
  ${Number(sale.valorRecebido) > 0 ? `<div><strong>VALOR RECEBIDO:</strong> ${formatCurrency(Number(sale.valorRecebido))}</div>` : ''}
  ${Number(sale.troco) > 0 ? `<div><strong>TROCO:</strong> ${formatCurrency(Number(sale.troco))}</div>` : ''}
  ${sale.observacao ? `<div><strong>OBS:</strong> ${escapeHtml(sale.observacao)}</div>` : ''}

  <div class="hr"></div>
  <div class="center muted">
    ${
      notaFiscal
        ? `<strong>${escapeHtml(notaFiscal.modelo)} Nº ${escapeHtml(notaFiscal.numero || '—')} · SÉRIE ${escapeHtml(notaFiscal.serie || '1')} (${escapeHtml(notaFiscal.ambiente || 'SIMULADO')})</strong><br/>
           CHAVE: ${escapeHtml(notaFiscal.chaveAcesso || '—')}<br/>
           PROTOCOLO: ${escapeHtml(notaFiscal.protocolo || '—')}<br/>
           Tributos Aprox. (IBPT): ${formatCurrency(Number(notaFiscal.valorTributosAprox || 0))}<br/>`
        : `Documento sem valor fiscal (Recibo de Balcão)<br/>
           Emita a NFC-e no PDV ou em Admin &gt; Notas Fiscais<br/>`
    }
    Trocas em até 7 dias com apresentação deste cupom.<br/>
    <strong>Obrigado pela preferência!</strong>
  </div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`
  dispatchThermalHtml(html, 'Permita pop-ups no navegador para imprimir o cupom térmico.')
}

export function printCashCloseReport(sessao) {
  if (!sessao) return

  const dif = Number(sessao.diferencaFechamento || 0)
  const difLabel =
    dif === 0 ? 'BATEU EXATO' : dif > 0 ? `SOBRA (+${formatCurrency(dif)})` : `FALTA (${formatCurrency(dif)})`

  const terminalLabel = sessao.terminalCodigo === 'PDV-02' ? 'PDV 2' : 'PDV 1'
  const tipoSaida = sessao.motivoFechamento === 'TROCA_TURNO' ? 'TROCA DE TURNO' : 'ENCERRAMENTO DE TURNO'

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Fechamento ${escapeHtml(terminalLabel)} · Caixa #${escapeHtml(sessao.id)}</title>
  <style>
    @page { size: 80mm auto; margin: 3mm; }
    body { font-family: 'Courier New', monospace; width: 74mm; margin: 0 auto; font-size: 11px; color: #000; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .hr { border-top: 1px dashed #000; margin: 7px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 2px 0; }
  </style>
</head>
<body>
  <div class="center bold" style="font-size:13px;">GUINACAR AUTOPEÇAS</div>
  <div class="center bold">${escapeHtml(terminalLabel)} · FECHAMENTO DE TURNO #${escapeHtml(sessao.id)}</div>
  <div class="center">${escapeHtml(tipoSaida)}</div>
  <div class="hr"></div>
  <div><strong>Terminal:</strong> ${escapeHtml(terminalLabel)} (${escapeHtml(sessao.terminalCodigo || 'PDV-01')})</div>
  <div><strong>Operador:</strong> ${escapeHtml(sessao.operadorNome)}</div>
  <div><strong>Abertura:</strong> ${escapeHtml(fmtDate(sessao.abertoEm))}</div>
  <div><strong>Fechamento:</strong> ${escapeHtml(fmtDate(sessao.fechadoEm))}</div>
  <div><strong>Vendas:</strong> ${Number(sessao.quantidadeVendas || 0)} · <strong>Cancelamentos:</strong> ${Number(sessao.quantidadeCancelamentos || 0)}</div>
  <div class="hr"></div>
  <table>
    <tr><td>Fundo de Troco Inicial</td><td class="right">${formatCurrency(Number(sessao.saldoInicial))}</td></tr>
    <tr><td>Vendas em Dinheiro</td><td class="right">${formatCurrency(Number(sessao.totalVendasDinheiro))}</td></tr>
    <tr><td>Vendas em PIX</td><td class="right">${formatCurrency(Number(sessao.totalVendasPix))}</td></tr>
    <tr><td>Cartão Débito</td><td class="right">${formatCurrency(Number(sessao.totalVendasDebito))}</td></tr>
    <tr><td>Cartão Crédito</td><td class="right">${formatCurrency(Number(sessao.totalVendasCredito))}</td></tr>
    <tr class="bold"><td>TOTAL VENDIDO</td><td class="right">${formatCurrency(Number(sessao.totalVendidoBruto))}</td></tr>
  </table>
  <div class="hr"></div>
  <table>
    <tr><td>(+) Suprimentos</td><td class="right">${formatCurrency(Number(sessao.totalSuprimentos))}</td></tr>
    <tr><td>(-) Sangrias</td><td class="right">${formatCurrency(Number(sessao.totalSangrias))}</td></tr>
    <tr><td>(-) Estornos Dinheiro</td><td class="right">${formatCurrency(Number(sessao.totalEstornosDinheiro))}</td></tr>
    <tr class="bold"><td>Esperado na Gaveta</td><td class="right">${formatCurrency(Number(sessao.saldoEsperadoDinheiro))}</td></tr>
    <tr class="bold"><td>Conferido na Gaveta</td><td class="right">${formatCurrency(Number(sessao.saldoInformadoFechamento || 0))}</td></tr>
    <tr class="bold"><td>Resultado</td><td class="right">${escapeHtml(difLabel)}</td></tr>
  </table>
  ${sessao.observacaoFechamento ? `<div class="hr"></div><div><strong>Obs:</strong> ${escapeHtml(sessao.observacaoFechamento)}</div>` : ''}
  <div class="hr"></div>
  <div class="center" style="margin-top:24px;">_______________________________<br/>Assinatura Operador / Gerente</div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`
  dispatchThermalHtml(html, 'Permita pop-ups no navegador para imprimir o resumo do caixa.')
}

export function printPdvQuote(quote) {
  if (!quote) return

  const itemsHtml = (quote.itens || [])
    .map((item, idx) => {
      const gross = Number(item.precoUnitario) * item.quantidade
      const desc = Number(item.descontoItem || 0)
      const net = Math.max(0, gross - desc)
      return `
      <tr>
        <td colspan="3" class="item-name">${String(idx + 1).padStart(2, '0')} ${escapeHtml(item.nome)}</td>
      </tr>
      <tr class="item-nums">
        <td>${item.quantidade} UN x ${formatCurrency(Number(item.precoUnitario))}</td>
        <td></td>
        <td class="right bold">${formatCurrency(gross)}</td>
      </tr>${
        desc > 0
          ? `<tr class="item-nums">
        <td colspan="2">Desc. item (-${formatCurrency(desc)})</td>
        <td class="right bold">${formatCurrency(net)}</td>
      </tr>`
          : ''
      }`
    })
    .join('')

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Orçamento ${escapeHtml(quote.codigo || `#${quote.id}`)}</title>
  <style>
    @page { size: 80mm auto; margin: 3mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Courier New', Courier, monospace; color: #000; width: 74mm; margin: 0 auto; padding: 4px 2px 18px; font-size: 11px; line-height: 1.35; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .title { font-size: 14px; font-weight: 700; }
    .hr { border-top: 1px dashed #000; margin: 7px 0; }
    table { width: 100%; border-collapse: collapse; }
    .item-name { padding-top: 4px; font-weight: 700; font-size: 10.5px; }
    .item-nums td { padding-bottom: 3px; font-size: 10.5px; }
    .totals td { padding: 2px 0; font-size: 11px; }
    .grand td { font-size: 13px; font-weight: 700; padding-top: 4px; }
    .tag { display: inline-block; border: 1px solid #000; padding: 2px 6px; font-size: 10px; font-weight: 700; margin-top: 4px; }
    .muted { font-size: 9.5px; color: #222; }
  </style>
</head>
<body>
  <div class="center">
    <div class="title">GUINACAR AUTOPEÇAS</div>
    <div class="muted">CNPJ: 24.642.205/0001-39 · Barueri/SP</div>
    <div class="muted">WhatsApp: (11) 99815-8461</div>
    <div class="tag">ORÇAMENTO / PRÉ-VENDA</div>
  </div>

  <div class="hr"></div>
  <div><strong>CÓDIGO:</strong> ${escapeHtml(quote.codigo || `#${quote.id}`)}</div>
  <div><strong>DATA:</strong> ${escapeHtml(fmtDate(quote.criadoEm))}</div>
  <div><strong>VÁLIDO ATÉ:</strong> ${escapeHtml(fmtDate(quote.validoAte))}</div>
  <div><strong>ATENDENTE:</strong> ${escapeHtml(quote.operadorNome || 'Balcão')}</div>
  <div><strong>CLIENTE:</strong> ${escapeHtml(quote.clienteNome || 'Cliente Balcão')}</div>
  ${quote.clienteTelefone ? `<div><strong>FONE:</strong> ${escapeHtml(quote.clienteTelefone)}</div>` : ''}
  ${quote.cpfNota ? `<div><strong>CPF/CNPJ:</strong> ${escapeHtml(fmtCpf(quote.cpfNota))}</div>` : ''}

  <div class="hr"></div>
  <table><tbody>${itemsHtml}</tbody></table>

  <div class="hr"></div>
  <table class="totals">
    <tr><td>Subtotal</td><td class="right">${formatCurrency(Number(quote.subtotal))}</td></tr>
    ${Number(quote.desconto) > 0 ? `<tr><td>Desconto</td><td class="right">- ${formatCurrency(Number(quote.desconto))}</td></tr>` : ''}
    <tr class="grand"><td>TOTAL ORÇADO</td><td class="right">${formatCurrency(Number(quote.total))}</td></tr>
  </table>
  ${quote.observacao ? `<div class="hr"></div><div><strong>OBS:</strong> ${escapeHtml(quote.observacao)}</div>` : ''}

  <div class="hr"></div>
  <div class="center muted">
    Este documento é um orçamento e <strong>não garante reserva de estoque</strong> nem tem valor fiscal.<br/>
    Sujeito à disponibilidade no momento da compra.
  </div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`
  dispatchThermalHtml(html, 'Permita pop-ups no navegador para imprimir o orçamento.')
}

export function buildQuoteWhatsAppUrl(quote) {
  if (!quote) return '#'
  const digits = String(quote.clienteTelefone || '').replace(/\D/g, '')
  const phone = digits.length >= 10 ? (digits.startsWith('55') ? digits : `55${digits}`) : ''
  const lines = [
    `*GUINACAR AUTOPEÇAS — Orçamento ${quote.codigo}*`,
    `Cliente: ${quote.clienteNome || 'Cliente'}`,
    '',
    ...(quote.itens || []).map((it) => {
      const gross = Number(it.precoUnitario) * it.quantidade
      const desc = Number(it.descontoItem || 0)
      const net = Math.max(0, gross - desc)
      return desc > 0
        ? `• ${it.quantidade}x ${it.nome} — ${formatCurrency(net)} (-${formatCurrency(desc)} desc.)`
        : `• ${it.quantidade}x ${it.nome} — ${formatCurrency(gross)}`
    }),
    '',
    ...(Number(quote.desconto) > 0 ? [`Subtotal: ${formatCurrency(Number(quote.subtotal))}`, `Desconto: - ${formatCurrency(Number(quote.desconto))}`] : []),
    `*Total: ${formatCurrency(Number(quote.total))}*`,
    `Válido até: ${fmtDate(quote.validoAte)}`,
    quote.observacao ? `Obs: ${quote.observacao}` : '',
    '',
    '_Valores sujeitos à disponibilidade de estoque._',
  ].filter(Boolean)

  const text = encodeURIComponent(lines.join('\n'))
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`
}

export function printReducaoZReport(dia) {
  if (!dia) return
  const dif = Number(dia.totalDiferencaCaixas || 0)
  const difLabel =
    dif === 0 ? 'BATEU EXATO' : dif > 0 ? `SOBRA (+${formatCurrency(dif)})` : `FALTA (${formatCurrency(dif)})`
  const dataBr = dia.dataOperacional
    ? String(dia.dataOperacional).split('-').reverse().join('/')
    : new Date().toLocaleDateString('pt-BR')

  const terminalLabel = dia.terminalCodigo === 'PDV-02' ? 'PDV 2' : dia.terminalCodigo === 'TODOS' ? 'TODOS OS PDVs' : 'PDV 1'

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Redução Z ${escapeHtml(terminalLabel)} ${escapeHtml(dia.codigoReducao || dataBr)}</title>
  <style>
    @page { size: 80mm auto; margin: 3mm; }
    body { font-family: 'Courier New', monospace; width: 74mm; margin: 0 auto; font-size: 11px; color: #000; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .hr { border-top: 1px dashed #000; margin: 7px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 2px 0; }
  </style>
</head>
<body>
  <div class="center bold" style="font-size:13px;">GUINACAR AUTOPEÇAS</div>
  <div class="center bold">REDUÇÃO Z · ${escapeHtml(terminalLabel)}</div>
  <div class="center">${escapeHtml(dia.codigoReducao || 'EM ANDAMENTO')} · DATA: ${escapeHtml(dataBr)}</div>
  <div class="hr"></div>
  <div><strong>Terminal:</strong> ${escapeHtml(terminalLabel)}</div>
  <div><strong>Abertura do Dia:</strong> ${escapeHtml(fmtDate(dia.abertoEm))} (${escapeHtml(dia.abertoPorNome || '—')})</div>
  <div><strong>Redução Z:</strong> ${escapeHtml(fmtDate(dia.reduzidoEm))} (${escapeHtml(dia.reduzidoPorNome || '—')})</div>
  <div><strong>Caixas no Dia:</strong> ${Number(dia.caixasFechadosNoDia || 0)} fechado(s)</div>
  <div class="hr"></div>
  <table>
    <tr><td>Qtd. Vendas Concluídas</td><td class="right bold">${dia.quantidadeVendas || 0}</td></tr>
    <tr><td>Cancelamentos / Devoluções</td><td class="right">${dia.quantidadeCancelamentos || 0} / ${dia.quantidadeDevolucoes || 0}</td></tr>
    <tr><td>Notas Fiscais Emitidas</td><td class="right">${dia.quantidadeNotasEmitidas || 0}</td></tr>
    <tr><td>Total Bruto</td><td class="right">${formatCurrency(Number(dia.totalVendasBruto || 0))}</td></tr>
    <tr><td>(-) Descontos</td><td class="right">- ${formatCurrency(Number(dia.totalDescontos || 0))}</td></tr>
    <tr class="bold"><td>TOTAL LÍQUIDO DO DIA</td><td class="right">${formatCurrency(Number(dia.totalLiquido || 0))}</td></tr>
  </table>
  <div class="hr"></div>
  <table>
    <tr><td>Dinheiro</td><td class="right">${formatCurrency(Number(dia.totalDinheiro || 0))}</td></tr>
    <tr><td>PIX</td><td class="right">${formatCurrency(Number(dia.totalPix || 0))}</td></tr>
    <tr><td>Cartão Débito</td><td class="right">${formatCurrency(Number(dia.totalDebito || 0))}</td></tr>
    <tr><td>Cartão Crédito</td><td class="right">${formatCurrency(Number(dia.totalCredito || 0))}</td></tr>
  </table>
  <div class="hr"></div>
  <table>
    <tr><td>(+) Suprimentos</td><td class="right">${formatCurrency(Number(dia.totalSuprimentos || 0))}</td></tr>
    <tr><td>(-) Sangrias</td><td class="right">${formatCurrency(Number(dia.totalSangrias || 0))}</td></tr>
    <tr class="bold"><td>Consistência Gavetas</td><td class="right">${escapeHtml(difLabel)}</td></tr>
  </table>
  ${dia.observacaoReducao ? `<div class="hr"></div><div><strong>Obs:</strong> ${escapeHtml(dia.observacaoReducao)}</div>` : ''}
  <div class="hr"></div>
  <div class="center" style="margin-top:20px;">_______________________________<br/>Responsável pelo Fechamento</div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`
  dispatchThermalHtml(html, 'Permita pop-ups no navegador para imprimir a Redução Z.')
}
