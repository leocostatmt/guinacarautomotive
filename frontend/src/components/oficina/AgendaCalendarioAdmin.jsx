import { useState, useEffect, useCallback, useMemo } from 'react'
import toast from 'react-hot-toast'
import {
  FaCalendarAlt,
  FaListUl,
  FaCog,
  FaChevronLeft,
  FaChevronRight,
  FaCheckCircle,
  FaWrench,
  FaWhatsapp,
  FaBan,
  FaClock,
  FaUserCog,
  FaUndo,
  FaSave,
  FaPlus,
  FaTrash,
  FaSearch,
  FaSyncAlt,
  FaSun,
  FaCloudSun,
  FaCalendarTimes,
  FaLock,
} from 'react-icons/fa'
import CarThumbnail from '../CarThumbnail'
import UserAvatar from '../UserAvatar'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import { fmtDateOnly, formatPlaca } from '../../utils/oficinaUtils'

const MESES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

const DIAS_CABECALHO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const DIAS_SEMANA_EXTENSO = [
  '',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
]

const HORARIOS_MANHA = ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00']
const HORARIOS_TARDE = ['13:00', '14:00', '15:00', '16:00', '17:00', '18:00']

function todayIsoLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function formatFullDatePt(isoDate) {
  if (!isoDate) return ''
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const dowIso = dt.getDay() === 0 ? 7 : dt.getDay()
  return `${DIAS_SEMANA_EXTENSO[dowIso]}, ${String(d).padStart(2, '0')} de ${MESES_PT[m - 1]} de ${y}`
}

function buildWhatsAppUrl(ag) {
  const foneDigits = String(ag.clienteTelefone || '').replace(/\D/g, '')
  const waPhone =
    foneDigits.length >= 10
      ? foneDigits.startsWith('55')
        ? foneDigits
        : `55${foneDigits}`
      : ''
  const waMsg = encodeURIComponent(
    `Olá, *${ag.clienteNome}*! Aqui é da *GuinaCar Centro Automotivo* 🔧\n\n` +
      `Recebemos seu agendamento *${ag.protocolo}* do *${ag.montadora} ${ag.modelo}* (${formatPlaca(ag.placa)}) para *${fmtDateOnly(ag.dataAgendada)} às ${ag.horarioPreferencial}*.`
  )
  return waPhone ? `https://wa.me/${waPhone}?text=${waMsg}` : `https://wa.me/?text=${waMsg}`
}

function statusBadgeMeta(ag) {
  if (ag.status === 'PENDENTE') return { cls: 'admin-badge-amber', label: 'Aguardando Confirmação' }
  if (ag.status === 'CONFIRMADO') return { cls: 'admin-badge-green', label: 'Confirmado' }
  if (ag.status === 'EM_ATENDIMENTO') return { cls: 'admin-badge-blue', label: `OS ${ag.numeroOsGerada || ''}` }
  if (ag.status === 'CONCLUIDO') return { cls: 'admin-badge-green', label: 'Concluído' }
  return { cls: 'admin-badge-red', label: ag.status || 'Cancelado' }
}

/**
 * Editor reutilizável de grade semanal (Segunda..Domingo) com toggles grandes e chips de hora.
 */
function WeeklyScheduleEditor({ dias, onChange, disabled }) {
  const toggleDiaAtivo = (diaSemana) => {
    const next = dias.map((d) => {
      if (d.diaSemana !== diaSemana) return d
      const novoAtivo = !d.ativo
      const defaultHrs =
        diaSemana === 6
          ? ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00']
          : ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00']
      return {
        ...d,
        ativo: novoAtivo,
        horarios: novoAtivo && (!d.horarios || d.horarios.length === 0) ? defaultHrs : d.horarios,
      }
    })
    onChange(next)
  }

  const toggleHora = (diaSemana, hora) => {
    const next = dias.map((d) => {
      if (d.diaSemana !== diaSemana) return d
      const set = new Set(d.horarios || [])
      if (set.has(hora)) set.delete(hora)
      else set.add(hora)
      const list = Array.from(set).sort()
      return { ...d, ativo: list.length > 0, horarios: list }
    })
    onChange(next)
  }

  const copiarSegundaParaSemana = () => {
    const seg = dias.find((d) => d.diaSemana === 1)
    if (!seg) return
    const next = dias.map((d) =>
      d.diaSemana >= 2 && d.diaSemana <= 5
        ? { ...d, ativo: seg.ativo, horarios: [...(seg.horarios || [])] }
        : d
    )
    onChange(next)
    toast.success('Horários da Segunda-feira copiados para Terça a Sexta!')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="admin-icon-btn"
          disabled={disabled}
          onClick={copiarSegundaParaSemana}
          title="Copia a configuração da Segunda-feira para Terça, Quarta, Quinta e Sexta"
        >
          Copiar Segunda para Ter–Sex
        </button>
      </div>

      {dias.map((d) => {
        const horasSet = new Set(d.horarios || [])
        return (
          <div
            key={d.diaSemana}
            className={`ofc-cfg-day-row ${d.ativo ? 'is-open' : 'is-closed'}`}
          >
            <div className="ofc-cfg-day-left">
              <strong style={{ fontSize: '0.94rem', color: d.ativo ? '#fff' : '#94a3b8' }}>
                {d.nomeDia}
              </strong>
              <button
                type="button"
                disabled={disabled}
                className={`ofc-cfg-toggle ${d.ativo ? 'is-on' : ''}`}
                onClick={() => toggleDiaAtivo(d.diaSemana)}
              >
                {d.ativo ? 'Aberto' : 'Fechado'}
              </button>
            </div>

            {d.ativo ? (
              <div className="ofc-cfg-hours-wrap">
                <div className="ofc-cfg-period-group">
                  <span className="ofc-cfg-period-label">
                    <FaSun size={11} /> Manhã
                  </span>
                  <div className="ofc-cfg-chips">
                    {HORARIOS_MANHA.map((h) => (
                      <button
                        key={h}
                        type="button"
                        disabled={disabled}
                        className={`ofc-hour-chip ${horasSet.has(h) ? 'is-active' : ''}`}
                        onClick={() => toggleHora(d.diaSemana, h)}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ofc-cfg-period-group">
                  <span className="ofc-cfg-period-label">
                    <FaCloudSun size={11} /> Tarde
                  </span>
                  <div className="ofc-cfg-chips">
                    {HORARIOS_TARDE.map((h) => (
                      <button
                        key={h}
                        type="button"
                        disabled={disabled}
                        className={`ofc-hour-chip ${horasSet.has(h) ? 'is-active' : ''}`}
                        onClick={() => toggleHora(d.diaSemana, h)}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <span style={{ color: '#94a3b8', fontSize: '0.84rem', fontStyle: 'italic' }}>
                Sem atendimento neste dia da semana (clique em &quot;Fechado&quot; se quiser abrir).
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function AgendaCalendarioAdmin({
  agendData,
  agendFilter,
  setAgendFilter,
  loadingAgend,
  busyAgendId,
  busyAgendAction,
  onConfirmar,
  onConverter,
  onCancelar,
  onOpenOs,
  refreshVersion = 0,
}) {
  const hojeIso = useMemo(() => todayIsoLocal(), [])
  const nowDate = useMemo(() => new Date(), [])

  const [subView, setSubView] = useState('CALENDARIO') // 'CALENDARIO' | 'LISTA' | 'CONFIG'
  const [cfgSubTab, setCfgSubTab] = useState('PADRAO') // 'PADRAO' | 'EQUIPE' | 'FERIADOS'

  // Estado do calendário mensal
  const [calYear, setCalYear] = useState(nowDate.getFullYear())
  const [calMonth, setCalMonth] = useState(nowDate.getMonth() + 1)
  const [calData, setCalData] = useState(null)
  const [loadingCal, setLoadingCal] = useState(true)
  const [selectedDate, setSelectedDate] = useState(hojeIso)

  // Busca na aba Lista
  const [listSearch, setListSearch] = useState('')

  // Estado da configuração de horários & feriados
  const [agendaConfig, setAgendaConfig] = useState(null)
  const [loadingConfig, setLoadingConfig] = useState(false)
  const [padraoDraft, setPadraoDraft] = useState([])
  const [savingPadrao, setSavingPadrao] = useState(false)

  // Edição por profissional
  const [editingProfId, setEditingProfId] = useState(null)
  const [profDraftDias, setProfDraftDias] = useState([])
  const [savingProfId, setSavingProfId] = useState(null)

  // Novo feriado/bloqueio
  const [bloqueioForm, setBloqueioForm] = useState({
    data: hojeIso,
    tipo: 'FERIADO',
    mecanicoId: '',
    recorrenteAnual: false,
    horariosBloqueados: [],
    descricao: '',
  })
  const [savingBloqueio, setSavingBloqueio] = useState(false)

  const loadCalendar = useCallback(async (ano = calYear, mes = calMonth) => {
    setLoadingCal(true)
    try {
      const res = await adminFetch('/api/admin/oficina/agendamentos/calendario', {
        params: { ano, mes },
      })
      setCalData(res)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar calendário de agendamentos')
    } finally {
      setLoadingCal(false)
    }
  }, [calYear, calMonth])

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true)
    try {
      const res = await adminFetch('/api/admin/oficina/agenda/config')
      setAgendaConfig(res)
      setPadraoDraft(res?.padraoOficina || [])
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar configuração de horários')
    } finally {
      setLoadingConfig(false)
    }
  }, [])

  useEffect(() => {
    loadCalendar(calYear, calMonth)
  }, [loadCalendar, calYear, calMonth, refreshVersion])

  useEffect(() => {
    if (subView === 'CONFIG' && !agendaConfig) {
      loadConfig()
    }
  }, [subView, agendaConfig, loadConfig])

  // Se o dia selecionado não está no mês atual carregado, seleciona o primeiro dia com agendamento ou hoje/dia 1
  useEffect(() => {
    if (!calData?.dias?.length) return
    const exists = calData.dias.some((d) => d.data === selectedDate)
    if (!exists) {
      const comAgend = calData.dias.find(
        (d) => d.agendamentosPendentes + d.agendamentosConfirmados + d.agendamentosEmAtendimento > 0
      )
      const hojeNoMes = calData.dias.find((d) => d.data === hojeIso)
      setSelectedDate((hojeNoMes || comAgend || calData.dias[0]).data)
    }
  }, [calData, selectedDate, hojeIso])

  const selectedDayObj = useMemo(() => {
    if (!calData?.dias) return null
    return calData.dias.find((d) => d.data === selectedDate) || calData.dias[0] || null
  }, [calData, selectedDate])

  // Células do calendário mensal (com espaços vazios no início para alinhar Dom..Sáb)
  const calendarGridCells = useMemo(() => {
    if (!calData?.dias?.length) return []
    const first = calData.dias[0]
    // first.diaSemana é ISO (1=Seg..7=Dom). Em grade Dom=0..Sáb=6:
    const startOffset = first.diaSemana === 7 ? 0 : first.diaSemana
    const cells = []
    for (let i = 0; i < startOffset; i++) {
      cells.push({ empty: true, key: `empty-${i}` })
    }
    calData.dias.forEach((d) => {
      cells.push({ empty: false, key: d.data, day: d })
    })
    return cells
  }, [calData])

  const changeMonth = (delta) => {
    let m = calMonth + delta
    let y = calYear
    if (m < 1) {
      m = 12
      y -= 1
    } else if (m > 12) {
      m = 1
      y += 1
    }
    setCalYear(y)
    setCalMonth(m)
  }

  const goToday = () => {
    const d = new Date()
    setCalYear(d.getFullYear())
    setCalMonth(d.getMonth() + 1)
    setSelectedDate(hojeIso)
  }

  const jumpToBlockDate = (isoDate) => {
    setBloqueioForm((prev) => ({ ...prev, data: isoDate, tipo: 'BLOQUEIO_DIA', descricao: '' }))
    setSubView('CONFIG')
    setCfgSubTab('FERIADOS')
    if (!agendaConfig) loadConfig()
  }

  // ---- Handlers da Configuração ----

  const handleSalvarPadrao = async () => {
    setSavingPadrao(true)
    try {
      const updated = await adminFetch('/api/admin/oficina/agenda/padrao', {
        method: 'PUT',
        body: {
          dias: padraoDraft.map((d) => ({
            diaSemana: d.diaSemana,
            ativo: d.ativo,
            horarios: d.horarios || [],
          })),
        },
      })
      setAgendaConfig(updated)
      setPadraoDraft(updated?.padraoOficina || [])
      toast.success('Horário padrão da oficina salvo com sucesso!')
      loadCalendar(calYear, calMonth)
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar horário padrão')
    } finally {
      setSavingPadrao(false)
    }
  }

  const handleRestaurarPadrao = async () => {
    setSavingPadrao(true)
    try {
      const updated = await adminFetch('/api/admin/oficina/agenda/padrao/restaurar', {
        method: 'POST',
        body: {},
        retryOnNetworkError: true,
      })
      setAgendaConfig(updated)
      setPadraoDraft(updated?.padraoOficina || [])
      toast.success('Padrão GuinaCar restaurado (Seg–Sex 08–11h / 14–17h · Sáb 08–11h / 14–16h)!')
      loadCalendar(calYear, calMonth)
    } catch (err) {
      toast.error(err.message || 'Erro ao restaurar padrão')
    } finally {
      setSavingPadrao(false)
    }
  }

  const startEditProf = (prof) => {
    if (editingProfId === prof.usuarioId) {
      setEditingProfId(null)
      return
    }
    setEditingProfId(prof.usuarioId)
    setProfDraftDias((prof.dias || []).map((d) => ({ ...d, horarios: [...(d.horarios || [])] })))
  }

  const handleSalvarProf = async (usuarioId, usandoPadrao) => {
    setSavingProfId(usuarioId)
    try {
      const updated = await adminFetch(`/api/admin/oficina/agenda/profissionais/${usuarioId}`, {
        method: 'PUT',
        body: {
          usandoPadrao,
          dias: usandoPadrao
            ? []
            : profDraftDias.map((d) => ({
                diaSemana: d.diaSemana,
                ativo: d.ativo,
                horarios: d.horarios || [],
              })),
        },
      })
      setAgendaConfig(updated)
      setEditingProfId(null)
      toast.success(
        usandoPadrao
          ? 'Profissional voltou a seguir o horário padrão da oficina!'
          : 'Horários personalizados do profissional salvos!'
      )
      loadCalendar(calYear, calMonth)
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar horários do profissional')
    } finally {
      setSavingProfId(null)
    }
  }

  const toggleBloqueioHora = (hora) => {
    setBloqueioForm((prev) => {
      const set = new Set(prev.horariosBloqueados || [])
      if (set.has(hora)) set.delete(hora)
      else set.add(hora)
      return { ...prev, horariosBloqueados: Array.from(set).sort() }
    })
  }

  const handleCriarBloqueio = async (e) => {
    e.preventDefault()
    if (!bloqueioForm.data) {
      toast.error('Escolha a data.')
      return
    }
    setSavingBloqueio(true)
    try {
      await adminFetch('/api/admin/oficina/agenda/bloqueios', {
        method: 'POST',
        body: {
          data: bloqueioForm.data,
          tipo: bloqueioForm.tipo,
          recorrenteAnual: bloqueioForm.tipo === 'FERIADO' && bloqueioForm.recorrenteAnual,
          mecanicoId: bloqueioForm.mecanicoId ? Number(bloqueioForm.mecanicoId) : null,
          horariosBloqueados:
            bloqueioForm.tipo === 'BLOQUEIO_HORARIOS' ? bloqueioForm.horariosBloqueados : [],
          descricao: bloqueioForm.descricao.trim(),
        },
      })
      toast.success('Regra registrada na agenda da oficina!')
      setBloqueioForm((prev) => ({ ...prev, descricao: '', horariosBloqueados: [] }))
      await Promise.all([loadConfig(), loadCalendar(calYear, calMonth)])
    } catch (err) {
      toast.error(err.message || 'Não foi possível salvar o feriado/bloqueio')
    } finally {
      setSavingBloqueio(false)
    }
  }

  const handleRemoverBloqueio = async (id) => {
    try {
      await adminFetch(`/api/admin/oficina/agenda/bloqueios/${id}`, { method: 'DELETE' })
      toast.success('Feriado/bloqueio removido.')
      await Promise.all([loadConfig(), loadCalendar(calYear, calMonth)])
    } catch (err) {
      toast.error(err.message || 'Erro ao remover bloqueio')
    }
  }

  // Lista filtrada pela busca rápida (na aba Lista)
  const listaFiltrada = useMemo(() => {
    const all = agendData?.agendamentos || []
    const q = listSearch.trim().toLowerCase()
    if (!q) return all
    return all.filter((ag) => {
      const blob = [
        ag.protocolo,
        ag.clienteNome,
        ag.clienteTelefone,
        ag.placa,
        ag.montadora,
        ag.modelo,
        ag.servicosResumo,
        fmtDateOnly(ag.dataAgendada),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return blob.includes(q)
    })
  }, [agendData, listSearch])

  const morningSlots = useMemo(
    () => (selectedDayObj?.horarios || []).filter((s) => s.periodo === 'MANHA'),
    [selectedDayObj]
  )
  const afternoonSlots = useMemo(
    () => (selectedDayObj?.horarios || []).filter((s) => s.periodo !== 'MANHA'),
    [selectedDayObj]
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* BARRA SUPERIOR: 3 VISÕES CLARAS E FÁCEIS DE ACESSAR */}
      <div className="admin-toolbar panel ofc-agenda-topbar">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`ofc-agenda-mode-btn ${subView === 'CALENDARIO' ? 'is-active' : ''}`}
            onClick={() => setSubView('CALENDARIO')}
          >
            <FaCalendarAlt /> Calendário &amp; Horários
          </button>
          <button
            type="button"
            className={`ofc-agenda-mode-btn ${subView === 'LISTA' ? 'is-active' : ''}`}
            onClick={() => setSubView('LISTA')}
          >
            <FaListUl /> Lista &amp; Busca
            {(agendData?.totalAtivos || 0) > 0 && (
              <span className="ofc-agenda-pill-count">{agendData.totalAtivos}</span>
            )}
          </button>
          <button
            type="button"
            className={`ofc-agenda-mode-btn ${subView === 'CONFIG' ? 'is-active' : ''}`}
            onClick={() => setSubView('CONFIG')}
          >
            <FaCog /> Configurar Horários &amp; Feriados
          </button>
        </div>

        <button
          type="button"
          className="admin-icon-btn"
          onClick={() => {
            loadCalendar(calYear, calMonth)
            if (subView === 'CONFIG') loadConfig()
          }}
        >
          <FaSyncAlt /> Atualizar
        </button>
      </div>

      {/* ==================== VISÃO 1: CALENDÁRIO MENSAL + AGENDA DO DIA ==================== */}
      {subView === 'CALENDARIO' && (
        <>
          {/* RESUMO RÁPIDO DO MÊS */}
          {calData && (
            <div className="ofc-agenda-kpis">
              <div className="ofc-agenda-kpi panel">
                <span>Agendados em {MESES_PT[calMonth - 1]}</span>
                <strong className="mono">{calData.totalAgendamentosMes}</strong>
              </div>
              <div className="ofc-agenda-kpi panel is-amber">
                <span>Aguardando Confirmação</span>
                <strong className="mono">{calData.pendentesMes}</strong>
              </div>
              <div className="ofc-agenda-kpi panel is-green">
                <span>Confirmados</span>
                <strong className="mono">{calData.confirmadosMes}</strong>
              </div>
              <div className="ofc-agenda-kpi panel is-blue">
                <span>Vagas Abertas no Mês</span>
                <strong className="mono">{calData.totalVagasAbertasMes}</strong>
              </div>
            </div>
          )}

          <div className="ofc-calendar-split">
            {/* COLUNA ESQUERDA: CALENDÁRIO INTERATIVO */}
            <div className="ofc-calendar-card panel">
              <div className="ofc-calendar-nav">
                <button
                  type="button"
                  className="admin-icon-btn"
                  onClick={() => changeMonth(-1)}
                  aria-label="Mês anterior"
                >
                  <FaChevronLeft />
                </button>
                <div style={{ textAlign: 'center' }}>
                  <strong style={{ fontSize: '1.08rem', color: '#fff', display: 'block' }}>
                    {MESES_PT[calMonth - 1]} {calYear}
                  </strong>
                  <span className="admin-subtext" style={{ fontSize: '0.76rem' }}>
                    Clique em um dia para ver os horários ocupados e livres
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="admin-icon-btn" onClick={goToday}>
                    Hoje
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={() => changeMonth(1)}
                    aria-label="Próximo mês"
                  >
                    <FaChevronRight />
                  </button>
                </div>
              </div>

              <div className="ofc-calendar-weekdays">
                {DIAS_CABECALHO.map((lbl) => (
                  <span key={lbl}>{lbl}</span>
                ))}
              </div>

              {loadingCal && !calData ? (
                <div className="skeleton" style={{ height: 340, borderRadius: 12 }} />
              ) : (
                <div className="ofc-calendar-grid">
                  {calendarGridCells.map((cell) => {
                    if (cell.empty) {
                      return <div key={cell.key} className="ofc-cal-cell is-empty" />
                    }
                    const d = cell.day
                    const dayNum = Number(d.data.split('-')[2])
                    const totalAgDay =
                      d.agendamentosPendentes + d.agendamentosConfirmados + d.agendamentosEmAtendimento
                    const isSelected = d.data === selectedDate
                    const isToday = d.data === hojeIso
                    const isClosed = !d.diaAtendimento
                    const isFull = d.diaAtendimento && d.vagasRestantes === 0 && d.totalVagas > 0

                    return (
                      <button
                        key={d.data}
                        type="button"
                        title={
                          d.nomeFeriado
                            ? `Feriado: ${d.nomeFeriado}`
                            : d.motivoFechamento || `${totalAgDay} agendado(s) · ${d.vagasRestantes} vaga(s) livre(s)`
                        }
                        className={[
                          'ofc-cal-cell',
                          isSelected ? 'is-selected' : '',
                          isToday ? 'is-today' : '',
                          isClosed ? 'is-closed' : '',
                          d.ehFeriado ? 'is-holiday' : '',
                          d.agendamentosPendentes > 0 ? 'has-pending' : '',
                          totalAgDay > 0 ? 'has-bookings' : '',
                          isFull ? 'is-full' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => setSelectedDate(d.data)}
                      >
                        <div className="ofc-cal-cell-top">
                          <span className="ofc-cal-day-num">{dayNum}</span>
                          {isToday && <span className="ofc-cal-today-tag">HOJE</span>}
                        </div>

                        <div className="ofc-cal-cell-badges">
                          {d.ehFeriado ? (
                            <span className="ofc-cal-mini-badge is-red">Feriado</span>
                          ) : d.ehDomingo && isClosed ? (
                            <span className="ofc-cal-mini-badge is-muted">Domingo</span>
                          ) : isClosed ? (
                            <span className="ofc-cal-mini-badge is-muted">Fechado</span>
                          ) : (
                            <>
                              {totalAgDay > 0 && (
                                <span
                                  className={`ofc-cal-mini-badge ${
                                    d.agendamentosPendentes > 0 ? 'is-amber' : 'is-blue'
                                  }`}
                                >
                                  {totalAgDay} agend.
                                </span>
                              )}
                              <span
                                className={`ofc-cal-mini-badge ${
                                  d.vagasRestantes > 0 ? 'is-green' : 'is-red'
                                }`}
                              >
                                {d.vagasRestantes > 0 ? `${d.vagasRestantes} livre${d.vagasRestantes > 1 ? 's' : ''}` : 'Lotado'}
                              </span>
                            </>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}

              <div className="ofc-calendar-legend">
                <span><i className="is-green" /> Horários livres</span>
                <span><i className="is-amber" /> Aguardando confirmação</span>
                <span><i className="is-blue" /> Confirmado / OS</span>
                <span><i className="is-red" /> Feriado / Lotado</span>
              </div>
            </div>

            {/* COLUNA DIREITA: GRADE DETALHADA DE HORÁRIOS DO DIA SELECIONADO */}
            <div className="ofc-day-detail panel">
              {!selectedDayObj ? (
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--gray)' }}>
                  Selecione um dia no calendário ao lado.
                </div>
              ) : (
                <>
                  <div className="ofc-day-detail-head">
                    <div>
                      <strong style={{ fontSize: '1.08rem', color: '#fff', display: 'block' }}>
                        {formatFullDatePt(selectedDayObj.data)}
                      </strong>
                      <span className="admin-subtext">
                        {selectedDayObj.diaAtendimento
                          ? `${selectedDayObj.vagasOcupadas} agendado(s) · ${selectedDayObj.vagasRestantes} vaga(s) em aberto de ${selectedDayObj.totalVagas} no dia`
                          : selectedDayObj.motivoFechamento || 'Oficina fechada nesta data'}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="admin-icon-btn"
                      onClick={() => jumpToBlockDate(selectedDayObj.data)}
                      title="Registrar feriado, bloqueio ou folga de mecânico neste dia"
                    >
                      <FaLock size={11} /> Bloquear / Folga
                    </button>
                  </div>

                  {!selectedDayObj.diaAtendimento && (selectedDayObj.horarios || []).length === 0 ? (
                    <div className="ofc-day-closed-box">
                      <FaCalendarTimes size={28} style={{ color: '#f87171' }} />
                      <strong style={{ color: '#fff', fontSize: '1rem' }}>
                        {selectedDayObj.ehFeriado
                          ? `Feriado: ${selectedDayObj.nomeFeriado}`
                          : selectedDayObj.ehDomingo
                            ? 'Domingo — Oficina Fechada'
                            : 'Sem atendimento nesta data'}
                      </strong>
                      <p className="admin-subtext" style={{ margin: 0, maxWidth: 420 }}>
                        {selectedDayObj.motivoFechamento ||
                          'Não há horários abertos para agendamento online neste dia.'}
                      </p>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setBloqueioForm((prev) => ({
                            ...prev,
                            data: selectedDayObj.data,
                            tipo: selectedDayObj.ehFeriado ? 'ABERTO_EXCECAO' : 'BLOQUEIO_DIA',
                            descricao: selectedDayObj.ehFeriado
                              ? `Plantão especial (${selectedDayObj.nomeFeriado})`
                              : '',
                          }))
                          setSubView('CONFIG')
                          setCfgSubTab(selectedDayObj.ehFeriado ? 'FERIADOS' : 'PADRAO')
                          if (!agendaConfig) loadConfig()
                        }}
                      >
                        {selectedDayObj.ehFeriado
                          ? 'Abrir exceção neste feriado'
                          : 'Ajustar horários da semana'}
                      </button>
                    </div>
                  ) : (
                    <div className="ofc-slots-timeline">
                      {[
                        { key: 'MANHA', title: 'Manhã', icon: <FaSun style={{ color: '#fbbf24' }} />, list: morningSlots },
                        { key: 'TARDE', title: 'Tarde', icon: <FaCloudSun style={{ color: '#fb923c' }} />, list: afternoonSlots },
                      ].map(
                        (sec) =>
                          sec.list.length > 0 && (
                            <div key={sec.key} className="ofc-slots-period-block">
                              <div className="ofc-slots-period-title">
                                {sec.icon} <strong>{sec.title}</strong>
                                <span>
                                  {sec.list.reduce((acc, s) => acc + s.vagasRestantes, 0)} vaga(s) aberta(s)
                                </span>
                              </div>

                              <div className="ofc-slots-list">
                                {sec.list.map((slot) => {
                                  const hasBookings = (slot.agendamentos || []).length > 0
                                  return (
                                    <div
                                      key={slot.horario}
                                      className={`ofc-slot-row ${
                                        hasBookings ? 'has-booking' : ''
                                      } ${slot.disponivel ? 'is-open' : 'is-full'}`}
                                    >
                                      <div className="ofc-slot-row-head">
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                          <span className="ofc-slot-clock mono">
                                            <FaClock size={12} /> {slot.horario}
                                          </span>
                                          <span
                                            className={`admin-badge ${
                                              slot.disponivel
                                                ? hasBookings
                                                  ? 'admin-badge-amber'
                                                  : 'admin-badge-green'
                                                : 'admin-badge-red'
                                            }`}
                                          >
                                            {slot.disponivel
                                              ? `${slot.vagasRestantes} de ${slot.capacidadeTotal} livre(s)`
                                              : slot.motivoIndisponivel || 'Lotado'}
                                          </span>
                                        </div>

                                        {(slot.profissionaisDisponiveis || []).length > 0 && (
                                          <div className="ofc-slot-profs" title="Equipe disponível neste horário">
                                            <FaUserCog size={11} style={{ color: '#94a3b8' }} />
                                            <span>
                                              {slot.profissionaisDisponiveis
                                                .map((p) => p.nome.split(' ')[0])
                                                .join(', ')}
                                            </span>
                                          </div>
                                        )}
                                      </div>

                                      {hasBookings ? (
                                        <div className="ofc-slot-bookings">
                                          {slot.agendamentos.map((ag) => {
                                            const badge = statusBadgeMeta(ag)
                                            return (
                                              <div key={ag.id} className="ofc-slot-booking-card">
                                                <div className="ofc-slot-booking-top">
                                                  <div>
                                                    <span className="mono" style={{ color: '#fbbf24', fontWeight: 700, fontSize: '0.84rem' }}>
                                                      {ag.protocolo}
                                                    </span>
                                                    <strong style={{ color: '#fff', display: 'block', fontSize: '0.94rem' }}>
                                                      {ag.montadora} {ag.modelo} {ag.anoModelo || ''} · Placa{' '}
                                                      <span className="mono">{formatPlaca(ag.placa)}</span>
                                                    </strong>
                                                    <span style={{ fontSize: '0.82rem', color: 'var(--gray)' }}>
                                                      Cliente: <strong style={{ color: '#e2e8f0' }}>{ag.clienteNome}</strong>
                                                      {ag.clienteTelefone ? ` · ${ag.clienteTelefone}` : ''}
                                                    </span>
                                                  </div>
                                                  <span className={`admin-badge ${badge.cls}`}>{badge.label}</span>
                                                </div>

                                                <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                                                  <strong>Serviços:</strong> {ag.servicosResumo || 'Avaliação técnica'}
                                                  {Number(ag.valorEstimado || 0) > 0 && (
                                                    <strong className="mono" style={{ color: '#4ade80', marginLeft: 6 }}>
                                                      ({formatCurrency(Number(ag.valorEstimado))})
                                                    </strong>
                                                  )}
                                                </div>

                                                {ag.descricaoProblema && (
                                                  <div style={{ fontSize: '0.8rem', color: 'var(--gray)' }}>
                                                    <strong>Relato:</strong> {ag.descricaoProblema}
                                                  </div>
                                                )}

                                                <div className="ofc-slot-booking-actions">
                                                  <a
                                                    href={buildWhatsAppUrl(ag)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="admin-icon-btn"
                                                    style={{ color: '#4ade80' }}
                                                  >
                                                    <FaWhatsapp /> WhatsApp
                                                  </a>

                                                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginLeft: 'auto' }}>
                                                    {ag.status === 'PENDENTE' && (
                                                      <button
                                                        type="button"
                                                        className="btn btn-outline btn-sm"
                                                        style={{ borderColor: 'rgba(34,197,94,0.6)', color: '#86efac' }}
                                                        disabled={busyAgendId === ag.id}
                                                        onClick={() => onConfirmar(ag)}
                                                      >
                                                        <FaCheckCircle />{' '}
                                                        {busyAgendId === ag.id && busyAgendAction === 'CONFIRMAR'
                                                          ? 'Confirmando...'
                                                          : 'Confirmar'}
                                                      </button>
                                                    )}
                                                    {(ag.status === 'PENDENTE' || ag.status === 'CONFIRMADO') && (
                                                      <>
                                                        <button
                                                          type="button"
                                                          className="btn btn-primary btn-sm"
                                                          style={{ background: '#d97706', borderColor: '#f59e0b' }}
                                                          disabled={busyAgendId === ag.id}
                                                          onClick={() => onConverter(ag)}
                                                        >
                                                          <FaWrench />{' '}
                                                          {busyAgendId === ag.id && busyAgendAction === 'CONVERTER'
                                                            ? 'Abrindo OS...'
                                                            : 'Carro Chegou · Abrir OS'}
                                                        </button>
                                                        <button
                                                          type="button"
                                                          className="admin-icon-btn"
                                                          style={{ color: '#fca5a5' }}
                                                          disabled={busyAgendId === ag.id}
                                                          onClick={() => onCancelar(ag)}
                                                          title="Cancelar agendamento"
                                                        >
                                                          <FaBan />
                                                        </button>
                                                      </>
                                                    )}
                                                    {ag.ordemServicoId && (
                                                      <button
                                                        type="button"
                                                        className="btn btn-primary btn-sm"
                                                        onClick={() => onOpenOs(ag.ordemServicoId)}
                                                      >
                                                        Abrir {ag.numeroOsGerada || 'OS'}
                                                      </button>
                                                    )}
                                                  </div>
                                                </div>
                                              </div>
                                            )
                                          })}
                                        </div>
                                      ) : (
                                        <div className="ofc-slot-empty-msg">
                                          Horário em aberto — disponível para agendamento online
                                        </div>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* ==================== VISÃO 2: LISTA COMPLETA & BUSCA RÁPIDA ==================== */}
      {subView === 'LISTA' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="admin-toolbar panel" style={{ justifyContent: 'space-between', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 260px' }}>
              <FaSearch style={{ color: 'var(--gray)' }} />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Buscar por placa, nome do cliente, protocolo, modelo ou serviço..."
                style={{
                  flex: 1,
                  background: '#111216',
                  border: '1px solid var(--line)',
                  borderRadius: 8,
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: '0.9rem',
                }}
              />
            </div>

            <div className="admin-filter-group">
              {[
                { key: 'ATIVOS', label: `Pendentes & Confirmados (${agendData.totalAtivos || 0})` },
                { key: 'PENDENTE', label: `Aguardando (${agendData.pendentes || 0})` },
                { key: 'CONFIRMADO', label: 'Confirmados' },
                { key: 'EM_ATENDIMENTO', label: 'Já viraram OS' },
                { key: 'TODOS', label: 'Todos' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`admin-icon-btn ${agendFilter === f.key ? 'is-primary' : ''}`}
                  style={
                    agendFilter === f.key
                      ? { background: '#d97706', borderColor: '#f59e0b', color: '#fff' }
                      : undefined
                  }
                  onClick={() => setAgendFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loadingAgend ? (
            <div className="skeleton" style={{ height: 240 }} />
          ) : listaFiltrada.length === 0 ? (
            <div className="admin-card panel" style={{ textAlign: 'center', padding: '44px 24px', alignItems: 'center' }}>
              <FaCalendarAlt style={{ fontSize: '2.2rem', color: '#f59e0b' }} />
              <h3 style={{ margin: 0 }}>Nenhum agendamento encontrado</h3>
              <p className="admin-subtext" style={{ maxWidth: 460 }}>
                Ajuste o filtro ou a busca, ou clique em <strong>Calendário &amp; Horários</strong> para visualizar o mês inteiro.
              </p>
            </div>
          ) : (
            <div className="ofc-patio-grid">
              {listaFiltrada.map((ag) => {
                const badge = statusBadgeMeta(ag)
                return (
                  <div key={ag.id} className="ofc-patio-card panel">
                    <div className="ofc-patio-head">
                      <span className="ofc-patio-os-num">{ag.protocolo}</span>
                      <span className={`admin-badge ${badge.cls}`}>{badge.label}</span>
                    </div>

                    <CarThumbnail
                      montadora={ag.montadora}
                      modelo={ag.modelo}
                      carroceria={ag.carroceria}
                      cor={ag.cor}
                      placa={ag.placa}
                      size="md"
                    />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.86rem' }}>
                      <strong style={{ color: '#fbbf24', fontSize: '0.98rem' }} className="mono">
                        📅 {fmtDateOnly(ag.dataAgendada)} às {ag.horarioPreferencial} ({ag.periodo === 'MANHA' ? 'Manhã' : 'Tarde'})
                      </strong>
                      <strong style={{ color: '#fff', fontSize: '0.96rem' }}>
                        {ag.montadora} {ag.modelo} {ag.anoModelo || ''} · Placa {formatPlaca(ag.placa)}
                      </strong>
                      <span style={{ color: 'var(--gray)' }}>
                        Cliente: <strong style={{ color: '#fff' }}>{ag.clienteNome}</strong>
                        {ag.clienteTelefone ? ` · ${ag.clienteTelefone}` : ''}
                      </span>
                      <span style={{ color: '#cbd5e1' }}>
                        <strong>Serviços:</strong> {ag.servicosResumo || 'Avaliação técnica'}
                        {Number(ag.valorEstimado || 0) > 0 && (
                          <strong className="mono" style={{ color: '#4ade80', marginLeft: 6 }}>
                            ({formatCurrency(Number(ag.valorEstimado))})
                          </strong>
                        )}
                      </span>
                      {ag.descricaoProblema && (
                        <span style={{ color: 'var(--gray)' }}>
                          <strong>Relato:</strong> {ag.descricaoProblema}
                        </span>
                      )}
                    </div>

                    <div className="ofc-patio-footer" style={{ flexWrap: 'wrap', gap: 8 }}>
                      <a
                        href={buildWhatsAppUrl(ag)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-icon-btn"
                        style={{ color: '#4ade80' }}
                      >
                        <FaWhatsapp /> WhatsApp
                      </a>

                      <div className="ofc-patio-actions" style={{ marginLeft: 'auto' }}>
                        {ag.status === 'PENDENTE' && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ borderColor: 'rgba(34,197,94,0.6)', color: '#86efac' }}
                            disabled={busyAgendId === ag.id}
                            onClick={() => onConfirmar(ag)}
                          >
                            <FaCheckCircle />{' '}
                            {busyAgendId === ag.id && busyAgendAction === 'CONFIRMAR'
                              ? 'Confirmando...'
                              : 'Confirmar'}
                          </button>
                        )}
                        {(ag.status === 'PENDENTE' || ag.status === 'CONFIRMADO') && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ background: '#d97706', borderColor: '#f59e0b' }}
                              disabled={busyAgendId === ag.id}
                              onClick={() => onConverter(ag)}
                            >
                              <FaWrench />{' '}
                              {busyAgendId === ag.id && busyAgendAction === 'CONVERTER'
                                ? 'Abrindo OS...'
                                : 'Carro Chegou · Abrir OS'}
                            </button>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              style={{ color: '#fca5a5' }}
                              disabled={busyAgendId === ag.id}
                              onClick={() => onCancelar(ag)}
                              title="Cancelar agendamento"
                            >
                              <FaBan />
                            </button>
                          </>
                        )}
                        {ag.ordemServicoId && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onOpenOs(ag.ordemServicoId)}
                          >
                            Abrir {ag.numeroOsGerada || 'OS'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== VISÃO 3: CONFIGURAR HORÁRIOS, MECÂNICOS & FERIADOS ==================== */}
      {subView === 'CONFIG' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="ofc-cfg-subtabs">
            <button
              type="button"
              className={`ofc-cfg-subtab ${cfgSubTab === 'PADRAO' ? 'is-active' : ''}`}
              onClick={() => setCfgSubTab('PADRAO')}
            >
              <FaClock /> 1. Horário Padrão da Oficina
            </button>
            <button
              type="button"
              className={`ofc-cfg-subtab ${cfgSubTab === 'EQUIPE' ? 'is-active' : ''}`}
              onClick={() => setCfgSubTab('EQUIPE')}
            >
              <FaUserCog /> 2. Horários por Mecânico / Funcionário ({agendaConfig?.equipe?.length || 0})
            </button>
            <button
              type="button"
              className={`ofc-cfg-subtab ${cfgSubTab === 'FERIADOS' ? 'is-active' : ''}`}
              onClick={() => setCfgSubTab('FERIADOS')}
            >
              <FaCalendarTimes /> 3. Feriados &amp; Folgas ({agendaConfig?.bloqueiosCustomizados?.length || 0})
            </button>
          </div>

          {loadingConfig && !agendaConfig ? (
            <div className="skeleton" style={{ height: 320, borderRadius: 12 }} />
          ) : (
            <>
              {/* SUB-ABA 1: HORÁRIO PADRÃO */}
              {cfgSubTab === 'PADRAO' && (
                <div className="admin-card panel" style={{ gap: 18 }}>
                  <div className="admin-card-head" style={{ flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <h2 style={{ margin: 0 }}>Horário Padrão da Oficina</h2>
                      <span className="admin-subtext">
                        Vale automaticamente para todos os mecânicos e funcionários que estiverem no modo padrão.
                        Padrão GuinaCar: Seg–Sex 08h às 11h e 14h às 17h · Sábados 08h às 11h e 14h às 16h · Domingos e feriados fechado.
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={savingPadrao}
                        onClick={handleRestaurarPadrao}
                      >
                        <FaUndo /> Restaurar Padrão GuinaCar
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ background: '#16a34a', borderColor: '#22c55e' }}
                        disabled={savingPadrao}
                        onClick={handleSalvarPadrao}
                      >
                        <FaSave /> {savingPadrao ? 'Salvando...' : 'Salvar Horário Padrão'}
                      </button>
                    </div>
                  </div>

                  <WeeklyScheduleEditor
                    dias={padraoDraft}
                    onChange={setPadraoDraft}
                    disabled={savingPadrao}
                  />
                </div>
              )}

              {/* SUB-ABA 2: POR MECÂNICO / FUNCIONÁRIO */}
              {cfgSubTab === 'EQUIPE' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="admin-card panel" style={{ padding: '16px 20px' }}>
                    <strong style={{ color: '#fff', fontSize: '0.96rem' }}>
                      Cada profissional disponível em um horário soma +1 vaga para agendamentos online
                    </strong>
                    <span className="admin-subtext">
                      Todos já vêm configurados automaticamente no padrão da oficina. Só clique em{' '}
                      <strong>Personalizar</strong> se quiser ajustar os dias ou horários de alguém específico.
                    </span>
                  </div>

                  {(agendaConfig?.equipe || []).map((prof) => {
                    const isEditing = editingProfId === prof.usuarioId
                    const isSaving = savingProfId === prof.usuarioId
                    return (
                      <div key={prof.usuarioId} className="admin-card panel" style={{ gap: 14 }}>
                        <div className="ofc-prof-cfg-head">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <UserAvatar
                              name={prof.nome}
                              photoUrl={prof.fotoPerfilUrl}
                              size="md"
                              accent={prof.mecanico ? 'amber' : 'blue'}
                            />
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <strong style={{ color: '#fff', fontSize: '0.98rem' }}>{prof.nome}</strong>
                                {prof.mecanico && (
                                  <span className="admin-badge admin-badge-amber">Mecânico</span>
                                )}
                                <span className="admin-badge" style={{ background: 'rgba(148,163,184,0.16)', color: '#cbd5e1' }}>
                                  {prof.cargo || prof.role}
                                </span>
                              </div>
                              <span className="admin-subtext">
                                {prof.usandoPadrao
                                  ? 'Seguindo o horário padrão da oficina (Seg–Sex 08h–11h / 14h–17h · Sáb 08h–11h / 14h–16h)'
                                  : 'Com horários personalizados'}
                              </span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span
                              className={`admin-badge ${
                                prof.usandoPadrao ? 'admin-badge-green' : 'admin-badge-amber'
                              }`}
                            >
                              {prof.usandoPadrao ? 'Padrão' : 'Personalizado'}
                            </span>
                            {!prof.usandoPadrao && (
                              <button
                                type="button"
                                className="admin-icon-btn"
                                disabled={isSaving}
                                onClick={() => handleSalvarProf(prof.usuarioId, true)}
                              >
                                <FaUndo /> Voltar ao Padrão
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={isSaving}
                              onClick={() => startEditProf(prof)}
                            >
                              {isEditing ? 'Fechar Edição' : 'Personalizar Horários'}
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div
                            style={{
                              borderTop: '1px solid var(--line)',
                              paddingTop: 14,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 14,
                            }}
                          >
                            <WeeklyScheduleEditor
                              dias={profDraftDias}
                              onChange={setProfDraftDias}
                              disabled={isSaving}
                            />
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={isSaving}
                                onClick={() => setEditingProfId(null)}
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                style={{ background: '#16a34a', borderColor: '#22c55e' }}
                                disabled={isSaving}
                                onClick={() => handleSalvarProf(prof.usuarioId, false)}
                              >
                                <FaSave /> {isSaving ? 'Salvando...' : `Salvar Horários de ${prof.nome.split(' ')[0]}`}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {/* SUB-ABA 3: FERIADOS & FOLGAS */}
              {cfgSubTab === 'FERIADOS' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <form className="admin-card panel" onSubmit={handleCriarBloqueio} style={{ gap: 16 }}>
                    <div>
                      <h2 style={{ margin: 0 }}>Adicionar Feriado Municipal, Fechamento ou Folga</h2>
                      <span className="admin-subtext">
                        Feriados nacionais já ficam fechados automaticamente. Use este formulário para feriados municipais, folgas de mecânicos ou plantões especiais.
                      </span>
                    </div>

                    <div className="admin-form-grid">
                      <div className="form-field">
                        <label>O que você quer registrar? *</label>
                        <select
                          value={bloqueioForm.tipo}
                          onChange={(e) =>
                            setBloqueioForm((p) => ({
                              ...p,
                              tipo: e.target.value,
                              mecanicoId: e.target.value === 'FOLGA_MECANICO' ? p.mecanicoId : '',
                            }))
                          }
                        >
                          <option value="FERIADO">Feriado Municipal / Ponto Facultativo (Fecha oficina)</option>
                          <option value="BLOQUEIO_DIA">Fechar oficina nesta data</option>
                          <option value="FOLGA_MECANICO">Folga / Ausência de um mecânico ou funcionário</option>
                          <option value="BLOQUEIO_HORARIOS">Bloquear apenas alguns horários deste dia</option>
                          <option value="ABERTO_EXCECAO">Abrir exceção em um Feriado Nacional (Plantão)</option>
                        </select>
                      </div>

                      <div className="form-field">
                        <label>Data *</label>
                        <input
                          type="date"
                          value={bloqueioForm.data}
                          onChange={(e) => setBloqueioForm((p) => ({ ...p, data: e.target.value }))}
                          required
                        />
                      </div>

                      {bloqueioForm.tipo === 'FOLGA_MECANICO' && (
                        <div className="form-field">
                          <label>Mecânico / Funcionário *</label>
                          <select
                            value={bloqueioForm.mecanicoId}
                            onChange={(e) => setBloqueioForm((p) => ({ ...p, mecanicoId: e.target.value }))}
                            required
                          >
                            <option value="">Selecione...</option>
                            {(agendaConfig?.equipe || []).map((u) => (
                              <option key={u.usuarioId} value={u.usuarioId}>
                                {u.nome} {u.mecanico ? '(Mecânico)' : `(${u.cargo || u.role})`}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="form-field">
                        <label>Descrição / Motivo</label>
                        <input
                          type="text"
                          maxLength={140}
                          placeholder={
                            bloqueioForm.tipo === 'FERIADO'
                              ? 'Ex: Aniversário de Barueri'
                              : bloqueioForm.tipo === 'FOLGA_MECANICO'
                                ? 'Ex: Folga / Consulta médica'
                                : 'Ex: Manutenção dos elevadores'
                          }
                          value={bloqueioForm.descricao}
                          onChange={(e) => setBloqueioForm((p) => ({ ...p, descricao: e.target.value }))}
                        />
                      </div>
                    </div>

                    {bloqueioForm.tipo === 'BLOQUEIO_HORARIOS' && (
                      <div>
                        <span className="admin-subtext" style={{ display: 'block', marginBottom: 8 }}>
                          Clique nos horários que ficarão bloqueados nesta data:
                        </span>
                        <div className="ofc-cfg-chips">
                          {[...HORARIOS_MANHA, ...HORARIOS_TARDE].map((h) => (
                            <button
                              key={h}
                              type="button"
                              className={`ofc-hour-chip ${
                                (bloqueioForm.horariosBloqueados || []).includes(h) ? 'is-danger-active' : ''
                              }`}
                              onClick={() => toggleBloqueioHora(h)}
                            >
                              {h}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {bloqueioForm.tipo === 'FERIADO' && (
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: '#e2e8f0', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={bloqueioForm.recorrenteAnual}
                          onChange={(e) =>
                            setBloqueioForm((p) => ({ ...p, recorrenteAnual: e.target.checked }))
                          }
                        />
                        Repetir automaticamente todo ano nesta data (ex.: feriado municipal fixo)
                      </label>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        style={{ background: '#d97706', borderColor: '#f59e0b' }}
                        disabled={savingBloqueio}
                      >
                        <FaPlus /> {savingBloqueio ? 'Salvando...' : 'Adicionar na Agenda'}
                      </button>
                    </div>
                  </form>

                  {/* BLOQUEIOS CUSTOMIZADOS */}
                  <div className="admin-card panel" style={{ gap: 12 }}>
                    <h3 style={{ margin: 0, fontSize: '1rem' }}>
                      Feriados Municipais, Bloqueios &amp; Folgas Cadastrados
                    </h3>
                    {(agendaConfig?.bloqueiosCustomizados || []).length === 0 ? (
                      <span className="admin-subtext">
                        Nenhum bloqueio ou folga manual cadastrado ainda.
                      </span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {agendaConfig.bloqueiosCustomizados.map((b) => (
                          <div key={b.id} className="ofc-bloqueio-item">
                            <div>
                              <strong className="mono" style={{ color: '#fbbf24', marginRight: 10 }}>
                                {fmtDateOnly(b.data)}
                              </strong>
                              <strong style={{ color: '#fff' }}>{b.descricao}</strong>
                              <span className="admin-subtext" style={{ display: 'block', marginTop: 2 }}>
                                {b.tipo === 'FOLGA_MECANICO' && b.mecanicoNome
                                  ? `Folga individual: ${b.mecanicoNome}`
                                  : b.tipo === 'ABERTO_EXCECAO'
                                    ? 'Exceção: Oficina aberta neste feriado'
                                    : b.tipo === 'BLOQUEIO_HORARIOS'
                                      ? `Horários bloqueados: ${(b.horariosBloqueados || []).join(', ')}`
                                      : 'Oficina fechada o dia inteiro'}
                                {b.recorrenteAnual ? ' · Repete todo ano' : ''}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="admin-icon-btn"
                              style={{ color: '#fca5a5' }}
                              onClick={() => handleRemoverBloqueio(b.id)}
                              title="Remover"
                            >
                              <FaTrash />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* FERIADOS NACIONAIS AUTOMÁTICOS */}
                  <div className="admin-card panel" style={{ gap: 12 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1rem' }}>
                        Feriados Nacionais Automáticos (Fechados sem precisar cadastrar)
                      </h3>
                      <span className="admin-subtext">
                        O sistema já bloqueia todos estes feriados automaticamente todos os anos (incluindo Carnaval, Sexta-Feira Santa e Corpus Christi).
                      </span>
                    </div>
                    <div className="ofc-national-holidays-grid">
                      {(agendaConfig?.feriadosNacionais || []).map((f) => (
                        <div key={`${f.data}-${f.nome}`} className="ofc-national-holiday-pill">
                          <strong className="mono" style={{ color: '#fca5a5' }}>
                            {fmtDateOnly(f.data)}
                          </strong>
                          <span>{f.nome}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
