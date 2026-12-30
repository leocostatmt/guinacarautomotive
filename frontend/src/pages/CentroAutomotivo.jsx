import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useReducedMotion,
} from 'framer-motion'
import toast from 'react-hot-toast'
import {
  FaWrench,
  FaCalendarAlt,
  FaCheckCircle,
  FaCar,
  FaClock,
  FaShieldAlt,
  FaSearch,
  FaPlus,
  FaCheck,
  FaArrowRight,
  FaCamera,
  FaChevronLeft,
  FaChevronRight,
  FaPause,
  FaPlay,
} from 'react-icons/fa'
import CarThumbnail from '../components/CarThumbnail'
import { AnimatedSwitchPanel } from '../components/MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { adminFetch } from '../services/adminApi'
import { formatCurrency } from '../utils/formatCurrency'
import {
  CAR_COLORS,
  SERVICO_CATEGORIAS,
  formatPlaca,
  inferirCarroceria,
  fmtDateOnly,
} from '../utils/oficinaUtils'
import './oficina/OficinaPages.css'
import './CentroAutomotivo.css'

const DRAFT_STORAGE_KEY = 'guinacar_agendamento_draft_v1'
const OFICINA_HERO_SLIDE_MS = 7000
const MESES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]
const DIAS_CAL_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const OFICINA_HERO_IMAGES = [
  {
    id: 'ofc-01',
    image: '/images/oficina-hero/oficina-hero-01.jpg',
    alt: 'Clássico vermelho com roda esportiva Porsche na oficina',
    pos: 'center 58%',
  },
  {
    id: 'ofc-02',
    image: '/images/oficina-hero/oficina-hero-02.jpg',
    alt: 'Motor Acura i-VTEC 2.4 DOHC em detalhe mecânico',
    pos: 'center center',
  },
  {
    id: 'ofc-03',
    image: '/images/oficina-hero/oficina-hero-03.jpg',
    alt: 'Traseira esportiva clássica com escapamento inox em estúdio',
    pos: 'center 55%',
  },
  {
    id: 'ofc-04',
    image: '/images/oficina-hero/oficina-hero-04.jpg',
    alt: 'Tampa de válvulas Honda DOHC VTEC vermelha em close',
    pos: 'center center',
  },
  {
    id: 'ofc-05',
    image: '/images/oficina-hero/oficina-hero-05.jpg',
    alt: 'Motor traseiro aberto preparado em oficina especializada',
    pos: 'center 48%',
  },
  {
    id: 'ofc-06',
    image: '/images/oficina-hero/oficina-hero-06.jpg',
    alt: 'Cofre de motor Honda DOHC VTEC com barra estabilizadora',
    pos: 'center center',
  },
  {
    id: 'ofc-07',
    image: '/images/oficina-hero/oficina-hero-07.jpg',
    alt: 'Motor Honda i-VTEC com iluminação escura de precisão',
    pos: 'center center',
  },
  {
    id: 'ofc-08',
    image: '/images/oficina-hero/oficina-hero-08.jpg',
    alt: 'Honda Civic Si prata i-VTEC em movimento',
    pos: 'center 58%',
  },
]

function shuffleHeroDeck(items, avoidFirstId = null) {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  if (avoidFirstId && arr.length > 1 && arr[0].id === avoidFirstId) {
    const swapIdx = 1 + Math.floor(Math.random() * (arr.length - 1))
    const tmp = arr[0]
    arr[0] = arr[swapIdx]
    arr[swapIdx] = tmp
  }
  return arr
}

function nextBusinessDateIso() {
  const d = new Date()
  if (d.getHours() >= 16) d.setDate(d.getDate() + 1)
  if (d.getDay() === 0) d.setDate(d.getDate() + 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function CentroAutomotivo() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { isLoggedIn, user } = useAuth()
  const prefersReduced = useReducedMotion()

  // Carrossel cinematográfico de fundo (ordem embaralhada a cada visita e a cada ciclo completo)
  const heroRef = useRef(null)
  const [heroDeck, setHeroDeck] = useState(() => shuffleHeroDeck(OFICINA_HERO_IMAGES))
  const [heroIndex, setHeroIndex] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroMediaY = useTransform(heroScrollProgress, [0, 1], ['0%', '14%'])

  const goNextHero = useCallback(() => {
    setHeroIndex((prev) => {
      if (prev + 1 < heroDeck.length) return prev + 1
      const lastShownId = heroDeck[prev]?.id
      setHeroDeck(shuffleHeroDeck(OFICINA_HERO_IMAGES, lastShownId))
      return 0
    })
  }, [heroDeck])

  const goPrevHero = useCallback(() => {
    setHeroIndex((prev) => (prev - 1 + heroDeck.length) % heroDeck.length)
  }, [heroDeck.length])

  useEffect(() => {
    if (heroPaused || prefersReduced) return undefined
    const timer = setTimeout(goNextHero, OFICINA_HERO_SLIDE_MS)
    return () => clearTimeout(timer)
  }, [heroIndex, heroDeck, heroPaused, prefersReduced, goNextHero])

  // Pré-carrega a próxima foto embaralhada para crossfade instantâneo sem piscadas
  useEffect(() => {
    const nextItem = heroDeck[(heroIndex + 1) % heroDeck.length]
    if (nextItem?.image) {
      const preload = new Image()
      preload.src = nextItem.image
    }
  }, [heroIndex, heroDeck])

  const activeHeroSlide = heroDeck[heroIndex] || OFICINA_HERO_IMAGES[0]

  const abaParam = (searchParams.get('aba') || 'TABELA').toUpperCase()
  const activeTab = abaParam === 'AGENDAR' ? 'AGENDAR' : 'TABELA'

  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams)
    if (tab === 'TABELA') next.delete('aba')
    else next.set('aba', tab)
    setSearchParams(next, { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Catálogo público de serviços e montadoras
  const [servicos, setServicos] = useState([])
  const [loadingServicos, setLoadingServicos] = useState(true)
  const [buscaServico, setBuscaServico] = useState('')
  const [catFiltro, setCatFiltro] = useState('TODAS')
  const [montadoras, setMontadoras] = useState([])

  // Veículos salvos na garagem do cliente logado
  const [meusVeiculos, setMeusVeiculos] = useState([])
  const [carMode, setCarMode] = useState('NOVO') // 'GARAGEM' | 'NOVO'

  // Formulário de Agendamento
  const [selectedServiceIds, setSelectedServiceIds] = useState([])
  const [veiculoId, setVeiculoId] = useState('')
  const [novoCarro, setNovoCarro] = useState({
    placa: '',
    montadora: '',
    modelo: '',
    anoModelo: new Date().getFullYear(),
    cor: 'PRATA',
    kmAtual: '',
  })
  const [dataAgendada, setDataAgendada] = useState(nextBusinessDateIso)
  const [horarioPreferencial, setHorarioPreferencial] = useState('')
  const [telefoneContato, setTelefoneContato] = useState('')
  const [descricaoProblema, setDescricaoProblema] = useState('')

  // Disponibilidade em tempo real + mini-calendário do mês
  const [disponibilidade, setDisponibilidade] = useState(null)
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [calMonthState, setCalMonthState] = useState(() => {
    const [y, m] = nextBusinessDateIso().split('-').map(Number)
    return { ano: y, mes: m }
  })
  const [calPublico, setCalPublico] = useState(null)
  const [loadingCalPublico, setLoadingCalPublico] = useState(false)

  // Carrega tabela pública de serviços + montadoras
  useEffect(() => {
    let active = true
    setLoadingServicos(true)
    Promise.all([
      adminFetch('/api/oficina-cliente/servicos').catch(() => []),
      adminFetch('/api/veiculos/montadoras').catch(() => []),
    ])
      .then(([servList, montList]) => {
        if (!active) return
        setServicos(Array.isArray(servList) ? servList : [])
        setMontadoras(Array.isArray(montList) ? montList : [])
      })
      .finally(() => {
        if (active) setLoadingServicos(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Restaura eventual rascunho salvo antes do login
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY)
      if (!raw) return
      const draft = JSON.parse(raw)
      if (Array.isArray(draft.selectedServiceIds)) setSelectedServiceIds(draft.selectedServiceIds)
      if (draft.novoCarro) setNovoCarro((p) => ({ ...p, ...draft.novoCarro }))
      if (draft.dataAgendada) setDataAgendada(draft.dataAgendada)
      if (draft.horarioPreferencial) setHorarioPreferencial(draft.horarioPreferencial)
      if (draft.descricaoProblema) setDescricaoProblema(draft.descricaoProblema)
      if (draft.telefoneContato) setTelefoneContato(draft.telefoneContato)
      sessionStorage.removeItem(DRAFT_STORAGE_KEY)
    } catch {
      // ignore
    }
  }, [])

  // Preenche telefone do cliente logado e carrega veículos da Minha Garagem
  useEffect(() => {
    if (user?.telefone && !telefoneContato) {
      setTelefoneContato(user.telefone)
    }
    if (!isLoggedIn) {
      setMeusVeiculos([])
      setCarMode('NOVO')
      return
    }
    adminFetch('/api/minha-oficina/veiculos')
      .then((list) => {
        const arr = Array.isArray(list) ? list : []
        setMeusVeiculos(arr)
        const preVid = searchParams.get('veiculoId')
        if (preVid && arr.some((v) => String(v.id) === String(preVid))) {
          setCarMode('GARAGEM')
          setVeiculoId(String(preVid))
        } else if (arr.length > 0) {
          setCarMode('GARAGEM')
          setVeiculoId((prev) => prev || String(arr[0].id))
        } else {
          setCarMode('NOVO')
        }
      })
      .catch(() => setMeusVeiculos([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, user?.telefone])

  // Consulta horários disponíveis sempre que a data mudar
  const loadDisponibilidade = useCallback(async (isoDate) => {
    if (!isoDate) return
    setLoadingSlots(true)
    try {
      const res = await adminFetch('/api/oficina-cliente/disponibilidade', {
        params: { data: isoDate },
      })
      setDisponibilidade(res)
      const disponiveis = (res?.horarios || []).filter((h) => h.disponivel)
      setHorarioPreferencial((prev) => {
        if (prev && disponiveis.some((h) => h.horario === prev)) return prev
        return disponiveis[0]?.horario || ''
      })
    } catch {
      setDisponibilidade(null)
    } finally {
      setLoadingSlots(false)
    }
  }, [])

  useEffect(() => {
    loadDisponibilidade(dataAgendada)
  }, [dataAgendada, loadDisponibilidade])

  // Carrega mini-calendário do mês (mostra dias livres, lotados, domingos e feriados)
  useEffect(() => {
    if (activeTab !== 'AGENDAR') return
    let alive = true
    setLoadingCalPublico(true)
    adminFetch('/api/oficina-cliente/calendario', {
      params: { ano: calMonthState.ano, mes: calMonthState.mes },
    })
      .then((res) => {
        if (alive) setCalPublico(res)
      })
      .catch(() => {
        if (alive) setCalPublico(null)
      })
      .finally(() => {
        if (alive) setLoadingCalPublico(false)
      })
    return () => {
      alive = false
    }
  }, [activeTab, calMonthState])

  const changeClientCalMonth = (delta) => {
    setCalMonthState((prev) => {
      let m = prev.mes + delta
      let y = prev.ano
      if (m < 1) {
        m = 12
        y -= 1
      } else if (m > 12) {
        m = 1
        y += 1
      }
      return { ano: y, mes: m }
    })
  }

  const clientCalCells = useMemo(() => {
    if (!calPublico?.dias?.length) return []
    const first = calPublico.dias[0]
    const offset = first.diaSemana === 7 ? 0 : first.diaSemana
    const cells = []
    for (let i = 0; i < offset; i++) cells.push({ empty: true, key: `e-${i}` })
    calPublico.dias.forEach((d) => cells.push({ empty: false, key: d.data, day: d }))
    return cells
  }, [calPublico])

  const toggleService = (id) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const servicosFiltrados = useMemo(() => {
    const q = buscaServico.trim().toLowerCase()
    return servicos.filter((s) => {
      if (catFiltro !== 'TODAS' && s.categoria !== catFiltro) return false
      if (!q) return true
      return (
        String(s.nome || '').toLowerCase().includes(q) ||
        String(s.descricao || '').toLowerCase().includes(q) ||
        String(s.categoria || '').toLowerCase().includes(q)
      )
    })
  }, [servicos, buscaServico, catFiltro])

  const servicosSelecionados = useMemo(
    () => servicos.filter((s) => selectedServiceIds.includes(s.id)),
    [servicos, selectedServiceIds]
  )

  const valorEstimado = useMemo(
    () => servicosSelecionados.reduce((acc, s) => acc + Number(s.precoPadrao || 0), 0),
    [servicosSelecionados]
  )

  const montadoraObj = useMemo(
    () =>
      montadoras.find(
        (m) => m.name.toLowerCase() === String(novoCarro.montadora || '').trim().toLowerCase()
      ),
    [montadoras, novoCarro.montadora]
  )

  const handleConfirmBooking = async (e) => {
    e.preventDefault()

    if (!isLoggedIn) {
      sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          selectedServiceIds,
          novoCarro,
          dataAgendada,
          horarioPreferencial,
          descricaoProblema,
          telefoneContato,
        })
      )
      toast('Entre na sua conta ou cadastre-se rapidinho para concluir o agendamento!', {
        icon: '🔑',
      })
      navigate('/login?redirect=' + encodeURIComponent('/centro-automotivo?aba=AGENDAR'))
      return
    }

    if (carMode === 'GARAGEM' && !veiculoId) {
      toast.error('Selecione o seu veículo ou clique em "Outro veículo".')
      return
    }
    if (carMode === 'NOVO' && (!novoCarro.placa.trim() || !novoCarro.montadora.trim() || !novoCarro.modelo.trim())) {
      toast.error('Informe Placa, Montadora e Modelo do seu veículo.')
      return
    }
    if (selectedServiceIds.length === 0 && descricaoProblema.trim().length < 4) {
      toast.error('Escolha ao menos um serviço da tabela ou descreva o que seu carro precisa.')
      return
    }
    if (!horarioPreferencial) {
      toast.error('Escolha um horário disponível para o atendimento.')
      return
    }

    setSubmitting(true)
    try {
      const ag = await adminFetch('/api/minha-oficina/agendamentos', {
        method: 'POST',
        body: {
          veiculoId: carMode === 'GARAGEM' ? Number(veiculoId) : null,
          placa: carMode === 'NOVO' ? novoCarro.placa.trim() : null,
          montadora: carMode === 'NOVO' ? novoCarro.montadora.trim() : null,
          modelo: carMode === 'NOVO' ? novoCarro.modelo.trim() : null,
          anoModelo: carMode === 'NOVO' ? Number(novoCarro.anoModelo) || null : null,
          cor: carMode === 'NOVO' ? novoCarro.cor : null,
          carroceria: carMode === 'NOVO' ? inferirCarroceria(novoCarro.modelo) : null,
          kmAtual: carMode === 'NOVO' && novoCarro.kmAtual !== '' ? Number(novoCarro.kmAtual) : null,
          telefoneContato: telefoneContato.trim() || null,
          dataAgendada,
          horarioPreferencial,
          servicoIds: selectedServiceIds,
          descricaoProblema: descricaoProblema.trim() || null,
        },
      })
      toast.success(`Agendamento ${ag.protocolo} enviado! Nossa equipe já recebeu seu pedido.`)
      navigate('/minha-oficina?tab=AGENDAMENTOS')
    } catch (err) {
      toast.error(err.message || 'Não foi possível concluir o agendamento')
    } finally {
      setSubmitting(false)
    }
  }

  const getCategoriaLabel = (key) =>
    SERVICO_CATEGORIAS.find((c) => c.key === key)?.label || key || 'Serviço'

  return (
    <div className="page ca-page">
      {/* HERO CINEMATOGRÁFICO COM CARROSSEL ALEATÓRIO (NITIDEZ NATIVA + FUNDO AMBIENTE) */}
      <section ref={heroRef} className="ca-hero" aria-label="Centro Automotivo GuinaCar">
        <motion.div
          className="ca-hero-media-clip"
          style={prefersReduced ? undefined : { y: heroMediaY }}
          aria-hidden="true"
        >
          <AnimatePresence mode="sync">
            <motion.div
              key={activeHeroSlide.id}
              className="ca-hero-slide-layer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.85, ease: 'easeInOut' }}
            >
              {/* Camada 1: fundo atmosférico desfocado com as cores reais da foto */}
              <img
                src={activeHeroSlide.image}
                alt=""
                className="ca-hero-ambient-img"
              />
              {/* Camada 2: foto nítida em proporção natural (sem zoom exagerado nem perda de qualidade) */}
              <motion.div
                className="ca-hero-sharp-wrap"
                initial={{ scale: prefersReduced ? 1 : 1.03 }}
                animate={{ scale: 1 }}
                transition={{ duration: OFICINA_HERO_SLIDE_MS / 1000, ease: 'easeOut' }}
              >
                <img
                  src={activeHeroSlide.image}
                  alt={activeHeroSlide.alt}
                  className="ca-hero-sharp-img"
                  style={{ objectPosition: activeHeroSlide.pos || 'center center' }}
                />
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <div className="ca-hero-vignette" aria-hidden="true" />

        <div className="container ca-hero-stage">
          <div className="ca-hero-copy">
            <span className="ca-eyebrow">
              <FaWrench /> GuinaCar Centro Automotivo · Barueri/SP
            </span>
            <h1>Cuidado mecânico completo com transparência total.</h1>
            <p>
              Consulte nossa tabela oficial de serviços, agende seu horário online sem esperar em
              fila e acompanhe cada etapa do seu veículo com fotos, laudo técnico e garantia.
            </p>
            <div className="ca-hero-ctas">
              <button
                type="button"
                className="btn btn-primary ca-btn-amber"
                onClick={() => setActiveTab('AGENDAR')}
              >
                <FaCalendarAlt /> Agendar Serviço Online
              </button>
              <Link
                to={isLoggedIn ? '/minha-oficina' : '/login?redirect=%2Fminha-oficina'}
                className="btn btn-outline ca-hero-btn-glass"
              >
                <FaCar /> Minha Garagem &amp; Serviços ao Vivo
              </Link>
            </div>
          </div>

          <div className="ca-hero-bottom">
            <div className="ca-hero-highlights-strip">
              <div className="ca-highlight-row">
                <div className="ca-highlight-icon">
                  <FaCheckCircle />
                </div>
                <div>
                  <strong>Tabela de Preços Transparente</strong>
                  <span>Valores base, tempo estimado e garantia antes de sair de casa.</span>
                </div>
              </div>
              <div className="ca-highlight-row">
                <div className="ca-highlight-icon">
                  <FaCamera />
                </div>
                <div>
                  <strong>Acompanhamento ao Vivo em 5 Etapas</strong>
                  <span>Fotos, laudo Semáforo e aprovação do orçamento pelo celular.</span>
                </div>
              </div>
              <div className="ca-highlight-row">
                <div className="ca-highlight-icon">
                  <FaShieldAlt />
                </div>
                <div>
                  <strong>Só Pague Quando Estiver Pronto</strong>
                  <span>Pagamento liberado somente após o carro ser revisado no box.</span>
                </div>
              </div>
            </div>

            {/* Barra discreta de controle do carrossel cinematográfico */}
            <div className="ca-hero-controls">
              <div className="ca-hero-dots" role="tablist" aria-label="Fotos do Centro Automotivo">
                {heroDeck.map((slide, idx) => {
                  const isActive = idx === heroIndex
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Ver imagem ${idx + 1} de ${heroDeck.length}`}
                      className={`ca-hero-dot ${isActive ? 'is-active' : ''}`}
                      onClick={() => setHeroIndex(idx)}
                    >
                      {isActive && (
                        <span
                          key={`${slide.id}-${heroPaused ? 'paused' : 'run'}`}
                          className={`ca-hero-dot-fill ${heroPaused ? 'is-paused' : ''}`}
                          style={{ animationDuration: `${OFICINA_HERO_SLIDE_MS}ms` }}
                        />
                      )}
                    </button>
                  )
                })}
              </div>

              <div className="ca-hero-nav-btns">
                <button
                  type="button"
                  className="ca-hero-nav-btn"
                  onClick={goPrevHero}
                  aria-label="Imagem anterior"
                >
                  <FaChevronLeft size={11} />
                </button>
                <button
                  type="button"
                  className="ca-hero-nav-btn"
                  onClick={() => setHeroPaused((p) => !p)}
                  aria-label={heroPaused ? 'Retomar rotação automática' : 'Pausar rotação automática'}
                >
                  {heroPaused ? <FaPlay size={10} /> : <FaPause size={10} />}
                </button>
                <button
                  type="button"
                  className="ca-hero-nav-btn"
                  onClick={goNextHero}
                  aria-label="Próxima imagem"
                >
                  <FaChevronRight size={11} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container">
        {/* 2 ABAS AMPLAS (ZERO POLUIÇÃO VISUAL) */}
        <div className="ca-main-tabs" role="tablist">
          <button
            type="button"
            className={`ca-main-tab ${activeTab === 'TABELA' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('TABELA')}
          >
            <FaWrench /> Tabela de Serviços &amp; Valores
            <span className="ca-tab-count">{servicos.length}</span>
          </button>
          <button
            type="button"
            className={`ca-main-tab ${activeTab === 'AGENDAR' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('AGENDAR')}
          >
            <FaCalendarAlt /> Agendar Horário na Oficina
            {selectedServiceIds.length > 0 && (
              <span className="ca-tab-count">{selectedServiceIds.length} selecionado(s)</span>
            )}
          </button>
        </div>

        {/* ==================== ABA 1: TABELA DE SERVIÇOS & VALORES ==================== */}
        <AnimatedSwitchPanel activeKey={activeTab}>
        {activeTab === 'TABELA' && (
          <div>
            <div className="ca-filter-bar panel">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FaSearch style={{ color: 'var(--gray)' }} />
                <input
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--white)',
                    fontSize: '0.96rem',
                    outline: 'none',
                  }}
                  placeholder="Buscar serviço (ex: troca de óleo, freio, alinhamento, scanner, suspensão)..."
                  value={buscaServico}
                  onChange={(e) => setBuscaServico(e.target.value)}
                />
              </div>
              <div className="ca-cat-pills">
                <button
                  type="button"
                  className={`ca-cat-pill ${catFiltro === 'TODAS' ? 'is-active' : ''}`}
                  onClick={() => setCatFiltro('TODAS')}
                >
                  Todos ({servicos.length})
                </button>
                {SERVICO_CATEGORIAS.map((cat) => {
                  const count = servicos.filter((s) => s.categoria === cat.key).length
                  if (count === 0) return null
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      className={`ca-cat-pill ${catFiltro === cat.key ? 'is-active' : ''}`}
                      onClick={() => setCatFiltro(cat.key)}
                    >
                      {cat.label} ({count})
                    </button>
                  )
                })}
              </div>
            </div>

            {loadingServicos ? (
              <div className="skeleton" style={{ height: 280, borderRadius: 12 }} />
            ) : servicosFiltrados.length === 0 ? (
              <div className="panel" style={{ padding: 40, textAlign: 'center' }}>
                <p style={{ color: 'var(--gray)', margin: '0 0 14px' }}>
                  Não encontrou o serviço específico na lista? Você pode agendar uma avaliação técnica descrevendo o sintoma do seu carro!
                </p>
                <button
                  type="button"
                  className="btn btn-primary ca-btn-amber"
                  onClick={() => setActiveTab('AGENDAR')}
                >
                  Agendar Avaliação Técnica <FaArrowRight />
                </button>
              </div>
            ) : (
              <div className="ca-services-grid">
                {servicosFiltrados.map((s) => {
                  const selected = selectedServiceIds.includes(s.id)
                  return (
                    <div
                      key={s.id}
                      className={`ca-service-card ${selected ? 'is-selected' : ''}`}
                    >
                      <div>
                        <span className="ca-service-cat">{getCategoriaLabel(s.categoria)}</span>
                        <h3>{s.nome}</h3>
                        {s.descricao && <p>{s.descricao}</p>}
                        <div className="ca-service-meta">
                          {s.tempoEstimadoMin ? (
                            <span>
                              <FaClock size={11} /> ~{s.tempoEstimadoMin} min
                            </span>
                          ) : null}
                          <span>
                            <FaShieldAlt size={11} /> Garantia {s.garantiaDias || 90} dias
                          </span>
                        </div>
                      </div>

                      <div className="ca-service-foot">
                        <div className="ca-service-price">
                          <span>Mão de obra ref.</span>
                          <strong>{formatCurrency(Number(s.precoPadrao || 0))}</strong>
                        </div>
                        <button
                          type="button"
                          className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-outline'}`}
                          style={
                            selected
                              ? { background: '#16a34a', borderColor: '#22c55e' }
                              : { borderColor: 'rgba(245,158,11,0.55)', color: '#fde68a' }
                          }
                          onClick={() => toggleService(s.id)}
                        >
                          {selected ? (
                            <>
                              <FaCheck /> Selecionado
                            </>
                          ) : (
                            <>
                              <FaPlus /> Agendar
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {selectedServiceIds.length > 0 && (
              <div className="ca-floating-bar">
                <div>
                  <strong style={{ color: '#fff', display: 'block', fontSize: '0.96rem' }}>
                    {selectedServiceIds.length} serviço(s) selecionado(s) para o seu veículo
                  </strong>
                  <span className="mono" style={{ fontSize: '0.82rem', color: '#86efac' }}>
                    Estimativa de mão de obra: {formatCurrency(valorEstimado)} (peças cotadas após inspeção)
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setSelectedServiceIds([])}
                  >
                    Limpar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary ca-btn-amber"
                    onClick={() => setActiveTab('AGENDAR')}
                  >
                    Escolher Dia e Horário <FaArrowRight />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== ABA 2: AGENDAR SERVIÇO EM 3 PASSOS SIMPLES ==================== */}
        {activeTab === 'AGENDAR' && (
          <form className="ca-booking-grid" onSubmit={handleConfirmBooking}>
            <div>
              {/* PASSO 1: VEÍCULO */}
              <div className="ca-step-box panel">
                <div className="ca-step-head">
                  <span className="ca-step-num">1</span>
                  <div>
                    <h3>Qual é o seu veículo?</h3>
                    <span className="admin-subtext">
                      Escolha um veículo salvo na sua garagem ou informe os dados abaixo.
                    </span>
                  </div>
                </div>

                {meusVeiculos.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`ca-cat-pill ${carMode === 'GARAGEM' ? 'is-active' : ''}`}
                      onClick={() => setCarMode('GARAGEM')}
                    >
                      Meus Veículos ({meusVeiculos.length})
                    </button>
                    <button
                      type="button"
                      className={`ca-cat-pill ${carMode === 'NOVO' ? 'is-active' : ''}`}
                      onClick={() => setCarMode('NOVO')}
                    >
                      + Outro Veículo
                    </button>
                  </div>
                )}

                {carMode === 'GARAGEM' && meusVeiculos.length > 0 ? (
                  <div className="ca-garage-pick-grid">
                    {meusVeiculos.map((v) => {
                      const active = String(veiculoId) === String(v.id)
                      return (
                        <button
                          key={v.id}
                          type="button"
                          className={`ca-garage-pick-card ${active ? 'is-selected' : ''}`}
                          onClick={() => setVeiculoId(String(v.id))}
                        >
                          <CarThumbnail
                            montadora={v.montadora}
                            modelo={v.modelo}
                            carroceria={v.carroceria}
                            cor={v.cor}
                            placa={v.placa}
                            fotoUrl={v.fotoUrl}
                            size="sm"
                          />
                          <div>
                            <strong style={{ display: 'block', fontSize: '0.95rem' }}>
                              {v.montadora} {v.modelo} {v.anoModelo || ''}
                            </strong>
                            <span className="mono" style={{ fontSize: '0.78rem', color: '#fbbf24' }}>
                              Placa {formatPlaca(v.placa)}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <CarThumbnail
                      montadora={novoCarro.montadora || 'Seu'}
                      modelo={novoCarro.modelo || 'Veículo'}
                      carroceria={inferirCarroceria(novoCarro.modelo)}
                      cor={novoCarro.cor}
                      placa={novoCarro.placa || 'ABC1D23'}
                      size="md"
                    />
                    <div className="admin-form-grid">
                      <div className="form-field">
                        <label>Placa *</label>
                        <input
                          className="mono"
                          style={{ textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.08em' }}
                          placeholder="ABC-1D23"
                          maxLength={8}
                          value={novoCarro.placa}
                          onChange={(e) =>
                            setNovoCarro((p) => ({ ...p, placa: e.target.value.toUpperCase() }))
                          }
                          required
                        />
                      </div>
                      <div className="form-field">
                        <label>Montadora *</label>
                        <input
                          list="ca-montadoras"
                          placeholder="Ex: Chevrolet, VW, Fiat..."
                          value={novoCarro.montadora}
                          onChange={(e) => setNovoCarro((p) => ({ ...p, montadora: e.target.value }))}
                          required
                        />
                        <datalist id="ca-montadoras">
                          {montadoras.map((m) => (
                            <option key={m.id} value={m.name} />
                          ))}
                        </datalist>
                      </div>
                      <div className="form-field">
                        <label>Modelo *</label>
                        <input
                          list="ca-modelos"
                          placeholder="Ex: Onix, Corolla, Gol..."
                          value={novoCarro.modelo}
                          onChange={(e) => setNovoCarro((p) => ({ ...p, modelo: e.target.value }))}
                          required
                        />
                        <datalist id="ca-modelos">
                          {(montadoraObj?.modelos || []).map((m) => (
                            <option key={m.id} value={m.nome} />
                          ))}
                        </datalist>
                      </div>
                      <div className="form-field">
                        <label>Ano / KM aproximado</label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                          <input
                            type="number"
                            className="mono"
                            placeholder="Ano"
                            value={novoCarro.anoModelo}
                            onChange={(e) =>
                              setNovoCarro((p) => ({ ...p, anoModelo: e.target.value }))
                            }
                          />
                          <input
                            type="number"
                            className="mono"
                            placeholder="KM atual"
                            value={novoCarro.kmAtual}
                            onChange={(e) => setNovoCarro((p) => ({ ...p, kmAtual: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div className="form-field admin-form-full">
                        <label>Cor do Veículo</label>
                        <div className="ofc-color-grid">
                          {CAR_COLORS.map((c) => (
                            <button
                              key={c.key}
                              type="button"
                              className={`ofc-color-chip ${novoCarro.cor === c.key ? 'is-selected' : ''}`}
                              onClick={() => setNovoCarro((p) => ({ ...p, cor: c.key }))}
                            >
                              <span className="ofc-color-dot" style={{ background: c.hex }} />
                              {c.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* PASSO 2: O QUE O CARRO PRECISA */}
              <div className="ca-step-box panel">
                <div className="ca-step-head">
                  <span className="ca-step-num">2</span>
                  <div>
                    <h3>O que seu carro precisa?</h3>
                    <span className="admin-subtext">
                      Marque os serviços desejados ou conte com suas palavras o que está acontecendo.
                    </span>
                  </div>
                </div>

                {servicos.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.78rem',
                        color: 'var(--gray)',
                        textTransform: 'uppercase',
                        marginBottom: 8,
                      }}
                    >
                      Serviços rápidos da tabela (opcional):
                    </label>
                    <div className="ca-cat-pills">
                      {servicos.slice(0, 10).map((s) => {
                        const sel = selectedServiceIds.includes(s.id)
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className={`ca-cat-pill ${sel ? 'is-active' : ''}`}
                            onClick={() => toggleService(s.id)}
                          >
                            {sel ? '✓ ' : '+ '}
                            {s.nome} ({formatCurrency(Number(s.precoPadrao || 0))})
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="form-field" style={{ marginBottom: 12 }}>
                  <label>Relato / Sintoma ou Observação para o Mecânico</label>
                  <textarea
                    rows={3}
                    placeholder="Ex: Revisão preventiva antes de viagem, barulho na roda dianteira ao frear, luz de injeção acesa..."
                    value={descricaoProblema}
                    onChange={(e) => setDescricaoProblema(e.target.value)}
                  />
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>WhatsApp / Telefone para Confirmação</label>
                  <input
                    placeholder="(11) 99999-0000"
                    value={telefoneContato}
                    onChange={(e) => setTelefoneContato(e.target.value)}
                  />
                </div>
              </div>

              {/* PASSO 3: DIA E HORÁRIO */}
              <div className="ca-step-box panel">
                <div className="ca-step-head">
                  <span className="ca-step-num">3</span>
                  <div>
                    <h3>Escolha o dia e o horário</h3>
                    <span className="admin-subtext">
                      Seg a Sex: 08h às 11h e 14h às 17h · Sábados: 08h às 11h e 14h às 16h · Domingos e feriados: fechado.
                    </span>
                  </div>
                </div>

                {/* Mini-calendário visual com dias livres, feriados e domingos */}
                <div className="ca-mini-calendar">
                  <div className="ca-mini-cal-head">
                    <button
                      type="button"
                      className="admin-icon-btn"
                      onClick={() => changeClientCalMonth(-1)}
                      aria-label="Mês anterior"
                    >
                      <FaChevronLeft size={11} />
                    </button>
                    <strong style={{ fontSize: '0.94rem', color: '#fff' }}>
                      {MESES_PT[calMonthState.mes - 1]} {calMonthState.ano}
                    </strong>
                    <button
                      type="button"
                      className="admin-icon-btn"
                      onClick={() => changeClientCalMonth(1)}
                      aria-label="Próximo mês"
                    >
                      <FaChevronRight size={11} />
                    </button>
                  </div>

                  <div className="ofc-calendar-weekdays" style={{ marginBottom: 6 }}>
                    {DIAS_CAL_PT.map((w) => (
                      <span key={w}>{w}</span>
                    ))}
                  </div>

                  {loadingCalPublico && !calPublico ? (
                    <div className="skeleton" style={{ height: 180, borderRadius: 10 }} />
                  ) : (
                    <div className="ca-mini-cal-grid">
                      {clientCalCells.map((cell) => {
                        if (cell.empty) return <div key={cell.key} />
                        const d = cell.day
                        const num = Number(d.data.split('-')[2])
                        const open = d.diaAtendimento && d.vagasRestantes > 0
                        const selected = d.data === dataAgendada
                        const dotCls = !open
                          ? 'is-closed'
                          : d.vagasRestantes <= 2
                            ? 'is-low'
                            : 'is-open'
                        return (
                          <button
                            key={d.data}
                            type="button"
                            disabled={!open}
                            title={
                              d.ehFeriado
                                ? `Feriado: ${d.nomeFeriado} (Fechado)`
                                : !open
                                  ? d.motivoFechamento || 'Indisponível'
                                  : `${d.vagasRestantes} vaga(s) aberta(s)`
                            }
                            className={`ca-mini-cal-day ${selected ? 'is-selected' : ''} ${
                              d.ehFeriado ? 'is-holiday' : ''
                            }`}
                            onClick={() => setDataAgendada(d.data)}
                          >
                            <span>{num}</span>
                            <span className={`ca-mini-cal-dot ${dotCls}`} />
                          </button>
                        )
                      })}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                      marginTop: 10,
                      paddingTop: 8,
                      borderTop: '1px solid rgba(255,255,255,0.07)',
                      fontSize: '0.75rem',
                      color: '#94a3b8',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <span className="ca-mini-cal-dot is-open" /> Disponível
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <span className="ca-mini-cal-dot is-low" /> Poucas vagas
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <span className="ca-mini-cal-dot is-closed" /> Fechado / Feriado
                      </span>
                    </div>
                    <input
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      value={dataAgendada}
                      onChange={(e) => {
                        const val = e.target.value
                        setDataAgendada(val)
                        if (val && val.length === 10) {
                          const [y, m] = val.split('-').map(Number)
                          setCalMonthState({ ano: y, mes: m })
                        }
                      }}
                      aria-label="Selecionar data manualmente"
                      style={{
                        background: '#111216',
                        border: '1px solid rgba(255,255,255,0.14)',
                        borderRadius: 7,
                        color: '#fff',
                        padding: '4px 8px',
                        fontSize: '0.8rem',
                      }}
                    />
                  </div>
                </div>

                {loadingSlots ? (
                  <div className="skeleton" style={{ height: 110, borderRadius: 10 }} />
                ) : disponibilidade && !disponibilidade.diaAtendimento ? (
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      border: '1px solid rgba(239,68,68,0.45)',
                      background: 'rgba(239,68,68,0.1)',
                      color: '#fca5a5',
                      fontSize: '0.88rem',
                    }}
                  >
                    {disponibilidade.mensagemDia}
                  </div>
                ) : (
                  <>
                    <span className="admin-subtext" style={{ display: 'block', marginBottom: 8 }}>
                      {disponibilidade?.mensagemDia || 'Selecione o horário de chegada:'}
                    </span>
                    <div className="ca-slots-grid">
                      {(disponibilidade?.horarios || []).map((slot) => {
                        const sel = horarioPreferencial === slot.horario && slot.disponivel
                        return (
                          <button
                            key={slot.horario}
                            type="button"
                            disabled={!slot.disponivel}
                            className={`ca-slot-btn ${sel ? 'is-selected' : ''}`}
                            onClick={() => setHorarioPreferencial(slot.horario)}
                          >
                            <span className="ca-slot-time">{slot.horario}</span>
                            <span style={{ fontSize: '0.7rem', color: 'var(--gray)' }}>
                              {slot.periodo === 'MANHA' ? 'Manhã' : 'Tarde'}
                            </span>
                            <span className="ca-slot-vagas">
                              {slot.disponivel
                                ? `${slot.vagasRestantes} vaga(s)`
                                : slot.motivoIndisponivel || 'Indisponível'}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* RESUMO FIXO À DIREITA */}
            <aside className="panel" style={{ padding: 22, borderRadius: 14, position: 'sticky', top: 96 }}>
              <span className="ca-eyebrow" style={{ marginBottom: 6 }}>
                Resumo do Agendamento
              </span>
              <h3 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Confirme seus dados</h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.88rem', marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ color: 'var(--gray)' }}>Data:</span>
                  <strong className="mono">{fmtDateOnly(dataAgendada)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ color: 'var(--gray)' }}>Horário:</span>
                  <strong className="mono" style={{ color: '#fbbf24' }}>
                    {horarioPreferencial || 'Escolha ao lado'}
                  </strong>
                </div>
                <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                  <span style={{ color: 'var(--gray)', display: 'block', marginBottom: 6 }}>
                    Serviços selecionados ({servicosSelecionados.length}):
                  </span>
                  {servicosSelecionados.length === 0 ? (
                    <span style={{ color: '#cbd5e1', fontSize: '0.84rem' }}>
                      Avaliação / diagnóstico conforme relato
                    </span>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: 18, color: '#fff', lineHeight: 1.55 }}>
                      {servicosSelecionados.map((s) => (
                        <li key={s.id}>
                          {s.nome} —{' '}
                          <span className="mono" style={{ color: '#86efac' }}>
                            {formatCurrency(Number(s.precoPadrao || 0))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {valorEstimado > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderTop: '1px solid var(--line)',
                      paddingTop: 10,
                    }}
                  >
                    <span style={{ color: 'var(--gray)' }}>Mão de obra estimada:</span>
                    <strong className="mono" style={{ fontSize: '1.2rem', color: '#4ade80' }}>
                      {formatCurrency(valorEstimado)}
                    </strong>
                  </div>
                )}
              </div>

              <p className="admin-subtext" style={{ margin: '0 0 16px', lineHeight: 1.45 }}>
                Você <strong>não paga nada agora</strong>. O pagamento só é realizado após o serviço
                ser aprovado por você e finalizado pela nossa oficina.
              </p>

              <button
                type="submit"
                className="btn btn-primary ca-btn-amber"
                style={{ width: '100%', justifyContent: 'center', minHeight: 48, fontSize: '0.98rem' }}
                disabled={submitting || (disponibilidade && !disponibilidade.diaAtendimento)}
              >
                <FaCheckCircle />{' '}
                {submitting
                  ? 'Confirmando...'
                  : isLoggedIn
                    ? 'Confirmar Agendamento'
                    : 'Entrar e Confirmar Agendamento'}
              </button>
            </aside>
          </form>
        )}
        </AnimatedSwitchPanel>
      </div>
    </div>
  )
}
