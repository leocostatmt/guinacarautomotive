import { useState, useEffect, useCallback } from 'react'
import toast from 'react-hot-toast'
import { FaChartBar, FaDollarSign, FaReceipt, FaTrophy, FaFileExcel } from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import AdminExportButtons from '../../components/AdminExportButtons'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'

function isoDaysAgo(days) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

export default function AdminReports() {
  const [inicio, setInicio] = useState(() => isoDaysAgo(29))
  const [fim, setFim] = useState(() => isoDaysAgo(0))
  const [canal, setCanal] = useState('ONLINE') // ONLINE | BALCAO | TODOS
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminFetch('/api/admin/relatorios/vendas', {
        params: { inicio, fim, canal },
      })
      setReport(data)
    } catch (err) {
      toast.error(err.message || 'Erro ao gerar relatório')
    } finally {
      setLoading(false)
    }
  }, [inicio, fim, canal])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const applyPreset = (days) => {
    setInicio(isoDaysAgo(days))
    setFim(isoDaysAgo(0))
  }

  return (
    <AdminLayout
      eyebrow="Inteligência Comercial"
      title="Relatórios & Exportação de Planilhas"
      subtitle="Analise receita bruta, líquida, descontos, fretes e exporte todos os dados da operação para Excel (.xlsx) e Google Sheets."
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <AdminExportButtons modulo="vendas" params={{ inicio, fim, canal }} excelLabel="Vendas (.xlsx)" />
          <AdminExportButtons
            modulo="completo"
            params={{ inicio, fim }}
            showCsv={false}
            compact={false}
            excelLabel="Planilha Completa (Todas as Abas)"
          />
        </div>
      }
    >
      <div className="admin-toolbar panel">
        <div className="admin-tabs">
          <button type="button" className="admin-icon-btn" onClick={() => applyPreset(0)}>
            Hoje
          </button>
          <button type="button" className="admin-icon-btn" onClick={() => applyPreset(6)}>
            7 dias
          </button>
          <button type="button" className="admin-icon-btn" onClick={() => applyPreset(29)}>
            30 dias
          </button>
          <button type="button" className="admin-icon-btn" onClick={() => applyPreset(89)}>
            90 dias
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto', flexWrap: 'wrap' }}>
          <select
            className="admin-select"
            value={canal}
            onChange={(e) => setCanal(e.target.value)}
            aria-label="Filtrar canal de vendas"
          >
            <option value="ONLINE">Somente E-commerce (Online)</option>
            <option value="BALCAO">Somente Balcão (PDV)</option>
            <option value="TODOS">Consolidado (Online + Balcão)</option>
          </select>
          <input
            type="date"
            className="admin-select mono"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
          />
          <span style={{ color: 'var(--gray)' }}>até</span>
          <input
            type="date"
            className="admin-select mono"
            value={fim}
            onChange={(e) => setFim(e.target.value)}
          />
        </div>
      </div>

      {loading || !report ? (
        <div className="skeleton" style={{ height: 280 }} />
      ) : (
        <>
          <div className="admin-kpi-grid">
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
                <span className="admin-kpi-label">Descontos & Fretes</span>
                <span className="admin-kpi-icon is-amber">
                  <FaReceipt />
                </span>
              </div>
              <div className="admin-kpi-value mono">{formatCurrency(Number(report.totalFretes))}</div>
              <span className="admin-kpi-foot mono">
                Descontos PIX: - {formatCurrency(Number(report.totalDescontos))}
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

          <div className="admin-grid-equal">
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
          <div className="admin-card panel" style={{ marginTop: 18 }}>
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
                params={{ inicio, fim }}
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
                { modulo: 'vendas', title: 'Vendas (Período & Canal)', desc: 'Pedidos, cupons, formas de pagamento e aba com itens vendidos.', params: { inicio, fim, canal } },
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
      )}
    </AdminLayout>
  )
}
