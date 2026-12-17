import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FaChartBar, FaDollarSign, FaReceipt, FaTrophy, FaFileExcel, FaSyncAlt } from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const VALID_CANAIS = new Set(['ONLINE', 'BALCAO', 'TODOS'])
const VALID_TERMINAIS = new Set(['TODOS', 'PDV-01', 'PDV-02'])

function toLocalIsoDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function isoDaysAgo(days) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return toLocalIsoDate(d)
}

function isValidIsoDate(val) {
  if (!val || !ISO_DATE_RE.test(val)) return false
  const [y, m, d] = val.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

export default function AdminReports() {
  const [searchParams, setSearchParams] = useSearchParams()
  const canalParam = (searchParams.get('canal') || '').toUpperCase()
  const terminalParam = (searchParams.get('terminal') || '').toUpperCase()
  const secaoParam = (searchParams.get('secao') || '').toUpperCase()

  const hojeIso = isoDaysAgo(0)
  const [inicio, setInicio] = useState(() => isoDaysAgo(29))
  const [fim, setFim] = useState(() => isoDaysAgo(0))
  const [canal, setCanal] = useState(() => (VALID_CANAIS.has(canalParam) ? canalParam : 'ONLINE'))
  const [terminal, setTerminal] = useState(() => (VALID_TERMINAIS.has(terminalParam) ? terminalParam : 'TODOS'))
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)

  const reqIdRef = useRef(0)
  const exportSectionRef = useRef(null)

  useEffect(() => {
    if (VALID_CANAIS.has(canalParam) && canalParam !== canal) {
      setCanal(canalParam)
    }
  }, [canalParam, canal])

  useEffect(() => {
    if (VALID_TERMINAIS.has(terminalParam) && terminalParam !== terminal) {
      setTerminal(terminalParam)
    }
  }, [terminalParam, terminal])

  useEffect(() => {
    if (secaoParam === 'EXPORTACAO' && exportSectionRef.current) {
      const t = setTimeout(() => {
        exportSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 150)
      return () => clearTimeout(t)
    }
  }, [secaoParam, loading])

  const updateUrlCanal = (nextCanal, nextTerminal = terminal) => {
    setCanal(nextCanal)
    const next = new URLSearchParams(searchParams)
    next.set('canal', nextCanal)
    next.delete('secao')
    if (nextCanal === 'BALCAO' && nextTerminal !== 'TODOS') {
      next.set('terminal', nextTerminal)
    } else {
      next.delete('terminal')
    }
    setSearchParams(next, { replace: true })
  }

  const updateUrlTerminal = (nextTerminal) => {
    setTerminal(nextTerminal)
    const next = new URLSearchParams(searchParams)
    next.set('canal', 'BALCAO')
    if (nextTerminal !== 'TODOS') {
      next.set('terminal', nextTerminal)
    } else {
      next.delete('terminal')
    }
    setSearchParams(next, { replace: true })
  }

  const handleInicioChange = (val) => {
    setInicio(val)
    if (isValidIsoDate(val) && isValidIsoDate(fim) && val > fim) {
      setFim(val)
    }
  }

  const handleFimChange = (val) => {
    setFim(val)
    if (isValidIsoDate(val) && isValidIsoDate(inicio) && val < inicio) {
      setInicio(val)
    }
  }

  const loadReport = useCallback(async () => {
    if (!isValidIsoDate(inicio) || !isValidIsoDate(fim)) return
    const reqId = ++reqIdRef.current
    setLoading(true)
    const dtInicio = inicio <= fim ? inicio : fim
    const dtFim = inicio <= fim ? fim : inicio
    try {
      const data = await adminFetch('/api/admin/relatorios/vendas', {
        params: {
          inicio: dtInicio,
          fim: dtFim,
          canal,
          terminal: canal === 'BALCAO' ? terminal : 'TODOS',
        },
      })
      if (reqId === reqIdRef.current) {
        setReport(data)
      }
    } catch (err) {
      if (reqId === reqIdRef.current) {
        toast.error(err.message || 'Erro ao gerar relatório')
      }
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false)
      }
    }
  }, [inicio, fim, canal, terminal])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const applyPreset = (days) => {
    setInicio(isoDaysAgo(days))
    setFim(isoDaysAgo(0))
  }

  const isPresetActive = (days) => inicio === isoDaysAgo(days) && fim === hojeIso
  const exportParams = {
    inicio: isValidIsoDate(inicio) ? inicio : hojeIso,
    fim: isValidIsoDate(fim) ? fim : hojeIso,
    canal,
    terminal: canal === 'BALCAO' ? terminal : 'TODOS',
  }

  return (
    <AdminLayout
      eyebrow="Inteligência Comercial"
      title="Relatórios & Exportação de Planilhas"
      subtitle="Analise receita bruta, líquida, descontos, fretes por canal ou PDV e exporte todos os dados da operação para Excel (.xlsx) e Google Sheets."
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <AdminExportButtons modulo="vendas" params={exportParams} excelLabel="Vendas (.xlsx)" />
          <AdminExportButtons
            modulo="completo"
            params={{ inicio: exportParams.inicio, fim: exportParams.fim }}
            showCsv={false}
            compact={false}
            excelLabel="Planilha Completa (Todas as Abas)"
          />
        </div>
      }
    >
      <div className="admin-toolbar panel" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {[
            { days: 0, label: 'Hoje' },
            { days: 6, label: '7 dias' },
            { days: 29, label: '30 dias' },
            { days: 89, label: '90 dias' },
          ].map((p) => (
            <button
              key={p.days}
              type="button"
              className={`admin-icon-btn ${isPresetActive(p.days) ? 'is-primary' : ''}`}
              onClick={() => applyPreset(p.days)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexWrap: 'wrap' }}>
          <select
            className="admin-select"
            value={canal}
            onChange={(e) => updateUrlCanal(e.target.value)}
            aria-label="Filtrar canal de vendas"
          >
            <option value="ONLINE">Somente E-commerce (Online)</option>
            <option value="BALCAO">Somente Balcão (PDV)</option>
            <option value="TODOS">Consolidado (Online + Balcão)</option>
          </select>

          {canal === 'BALCAO' && (
            <div style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
              {[
                { code: 'TODOS', label: 'Todos os PDVs' },
                { code: 'PDV-01', label: 'PDV 1' },
                { code: 'PDV-02', label: 'PDV 2' },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`admin-icon-btn ${terminal === opt.code ? 'is-primary' : ''}`}
                  onClick={() => updateUrlTerminal(opt.code)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>De:</label>
          <input
            type="date"
            className="admin-select mono"
            value={inicio}
            max={hojeIso}
            onChange={(e) => handleInicioChange(e.target.value)}
          />
          <label className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray)' }}>Até:</label>
          <input
            type="date"
            className="admin-select mono"
            value={fim}
            max={hojeIso}
            onChange={(e) => handleFimChange(e.target.value)}
          />
          <button
            type="button"
            className="admin-icon-btn"
            onClick={loadReport}
            title="Atualizar relatório agora"
          >
            <FaSyncAlt /> Atualizar
          </button>
        </div>
      </div>

      {loading && !report ? (
        <div className="skeleton" style={{ height: 280 }} />
      ) : report ? (
        <>
          <div className="admin-kpi-grid" style={{ opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s' }}>
            <div className="admin-kpi-card panel">
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Receita Líquida</span>
                <span className="admin-kpi-icon is-green">
                  <FaDollarSign />
                </span>
              </div>
              <div className="admin-kpi-value mono">{formatCurrency(Number(report.receitaLiquida))}</div>
              <span className="admin-kpi-foot mono">
                Bruta: {formatCurrency(Number(report.receitaBruta))}
              </span>
            </div>

            <div className="admin-kpi-card panel">
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Ticket Médio</span>
                <span className="admin-kpi-icon is-blue">
                  <FaChartBar />
                </span>
              </div>
              <div className="admin-kpi-value mono">{formatCurrency(Number(report.ticketMedio))}</div>
              <span className="admin-kpi-foot mono">{report.pedidosValidos} pedidos válidos</span>
            </div>

            <div className="admin-kpi-card panel">
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Descontos &amp; Fretes</span>
                <span className="admin-kpi-icon is-amber">
                  <FaReceipt />
                </span>
              </div>
              <div className="admin-kpi-value mono">{formatCurrency(Number(report.totalFretes))}</div>
              <span className="admin-kpi-foot mono">
                Descontos: - {formatCurrency(Number(report.totalDescontos))}
              </span>
            </div>

            <div className="admin-kpi-card panel">
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Cancelamentos</span>
                <span className="admin-kpi-icon">
                  <FaReceipt />
                </span>
              </div>
              <div className="admin-kpi-value mono">{report.pedidosCancelados}</div>
              <span className="admin-kpi-foot mono">
                de {report.totalPedidos} pedidos no período
              </span>
            </div>
          </div>

          <div className="admin-grid-equal" style={{ opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s' }}>
            <div className="admin-card panel">
              <div className="admin-card-head">
                <h2>
                  <FaTrophy /> Ranking de Peças no Período
                </h2>
              </div>
              {report.produtosMaisVendidos.length === 0 ? (
                <p className="admin-subtext">Sem vendas registradas neste período.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Produto</th>
                        <th>Qtd</th>
                        <th>Receita</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.produtosMaisVendidos.map((p) => (
                        <tr key={p.produtoSlug}>
                          <td>{p.nome}</td>
                          <td className="mono">{p.quantidadeVendida}</td>
                          <td className="mono">{formatCurrency(Number(p.receita))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="admin-card panel">
              <div className="admin-card-head">
                <h2>
                  <FaChartBar /> Faturamento Diário (Dias com movimento)
                </h2>
              </div>
              <div className="admin-table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Dia</th>
                      <th>Pedidos</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.serieDiaria.filter((d) => d.pedidos > 0).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="admin-subtext">
                          Sem movimentação financeira no período selecionado.
                        </td>
                      </tr>
                    ) : (
                      report.serieDiaria
                        .filter((d) => d.pedidos > 0)
                        .map((d) => (
                          <tr key={d.data}>
                            <td className="mono">{d.data}</td>
                            <td className="mono">{d.pedidos}</td>
                            <td className="mono">{formatCurrency(Number(d.total))}</td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Central de Exportação Unificada para Excel & Google Sheets */}
          <div ref={exportSectionRef} className="admin-card panel" style={{ marginTop: 18 }}>
            <div className="admin-card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2>
                  <FaFileExcel style={{ color: '#4ade80' }} /> Central de Exportação para Planilhas (Excel &amp; Google Sheets)
                </h2>
                <span className="admin-subtext">
                  Baixe qualquer módulo individual em .xlsx / .csv ou gere o arquivo completo com todas as 13 abas de dados da loja.
                </span>
              </div>
              <AdminExportButtons
                modulo="completo"
                params={{ inicio: exportParams.inicio, fim: exportParams.fim }}
                showCsv={false}
                compact={false}
                excelLabel="Baixar Backup Completo (.xlsx · 13 Abas)"
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 12,
                marginTop: 12,
              }}
            >
              {[
                { modulo: 'vendas', title: 'Vendas (Período, Canal & PDV)', desc: 'Pedidos, cupons, formas de pagamento e aba com itens vendidos.', params: exportParams },
                { modulo: 'produtos', title: 'Produtos & Estoque', desc: 'Preços de compra/venda, margem, fornecedor, SKU, EAN, NCM, localização e aplicações.' },
                { modulo: 'fornecedores', title: 'Fornecedores', desc: 'Distribuidoras, CNPJ, representantes, WhatsApp, prazos e condições de pagamento.' },
                { modulo: 'promocoes', title: 'Promoções & Cupons', desc: 'Campanhas de oferta vigentes/agendadas e cupons de desconto.' },
                { modulo: 'clientes', title: 'Clientes', desc: 'Cadastro completo com total de compras e valor gasto por cliente.' },
                { modulo: 'funcionarios', title: 'Funcionários & Admins', desc: 'Equipe cadastrada, cargos, departamentos e níveis de acesso.' },
                { modulo: 'caixas', title: 'Sessões de Caixa (PDV)', desc: 'Abertura, fechamento, vendas por meio, sangrias, suprimentos e quebras.' },
                { modulo: 'auditoria', title: 'Auditoria & Eventos PDV', desc: 'Histórico imutável de descontos, cancelamentos, devoluções e ajustes.' },
                { modulo: 'orcamentos', title: 'Orçamentos PDV', desc: 'Pré-vendas geradas no balcão, validade e status de conversão.' },
                { modulo: 'notas', title: 'Notas Fiscais (NFC-e / NF-e)', desc: 'Números, séries, chaves de acesso, status SEFAZ e tributos IBPT.' },
              ].map((item) => (
                <div
                  key={item.modulo}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 8,
                    border: '1px solid var(--line)',
                    background: 'var(--surface-2)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem', color: '#fff' }}>{item.title}</strong>
                    <span style={{ fontSize: '0.76rem', color: 'var(--gray)', lineHeight: 1.4, display: 'block', marginTop: 3 }}>
                      {item.desc}
                    </span>
                  </div>
                  <AdminExportButtons modulo={item.modulo} params={item.params || {}} />
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </AdminLayout>
  )
}
