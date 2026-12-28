import { useState, useEffect, useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  FaHeadset,
  FaTimes,
  FaBoxOpen,
  FaWrench,
  FaChevronRight,
  FaArrowLeft,
  FaPaperPlane,
  FaCheck,
  FaComments,
  FaSignInAlt,
  FaBolt,
  FaClock,
} from 'react-icons/fa'
import { EASE_AUTO } from '../MotionPrimitives'
import ChatPanel from './ChatPanel'
import { useAuth } from '../../context/AuthContext'
import { adminFetch } from '../../services/adminApi'
import { formatCurrency } from '../../utils/formatCurrency'
import './ChatWidget.css'

const SUPPORT_DRAFT_KEY = 'guinacar_support_wizard_draft_v1'

const STEPS = [
  { num: 1, label: 'Setor' },
  { num: 2, label: 'Assunto' },
  { num: 3, label: 'Mensagem' },
  { num: 4, label: 'Chat' },
]

const FALLBACK_OPTIONS = {
  LOJA: [
    { id: 'ped-compatibilidade', titulo: 'Confirmar se a peça serve no meu carro' },
    { id: 'ped-prazo', titulo: 'Prazo de entrega e rastreio' },
    { id: 'ped-retirada', titulo: 'Combinar retirada na loja ou endereço' },
    { id: 'ped-troca', titulo: 'Troca, devolução ou garantia' },
    { id: 'ped-atendente', titulo: 'Falar com um vendedor agora' },
  ],
  OFICINA: [
    { id: 'os-orcamento', titulo: 'Dúvida sobre orçamento ou serviços' },
    { id: 'os-previsao', titulo: 'Previsão de entrega do meu carro' },
    { id: 'os-fotos', titulo: 'Pedir fotos ou detalhes do serviço' },
    { id: 'os-pagamento', titulo: 'Como funciona pagamento e retirada' },
    { id: 'os-atendente', titulo: 'Falar direto com a oficina' },
  ],
}

export default function SupportChatWidget() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isLoggedIn } = useAuth()

  const { pathname } = location
  const isHiddenRoute =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/pdv') ||
    pathname.startsWith('/os/') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/cadastro') ||
    pathname.startsWith('/recuperar-senha') ||
    pathname.startsWith('/redefinir-senha') ||
    pathname.startsWith('/minhas-mensagens')

  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(1) // 1: Setor | 2: Assunto | 3: Mensagem | 4: Chat ao Vivo
  const [canal, setCanal] = useState(null) // 'LOJA' | 'OFICINA'
  const [selectedOption, setSelectedOption] = useState(null) // { id, titulo }
  const [selectedContext, setSelectedContext] = useState({ tipo: null, id: null, label: 'Dúvida Geral' })
  const [mensagemInicial, setMensagemInicial] = useState('')
  const [activeConversaId, setActiveConversaId] = useState(null)
  const [starting, setStarting] = useState(false)

  // Dados auxiliares
  const [publicConfigs, setPublicConfigs] = useState({})
  const [minhasConversas, setMinhasConversas] = useState([])
  const [meusPedidos, setMeusPedidos] = useState([])
  const [minhasOs, setMinhasOs] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)

  // Restaura rascunho se cliente acabou de fazer login para enviar mensagem
  useEffect(() => {
    if (!isLoggedIn || isHiddenRoute) return
    try {
      const raw = sessionStorage.getItem(SUPPORT_DRAFT_KEY)
      if (!raw) return
      const draft = JSON.parse(raw)
      sessionStorage.removeItem(SUPPORT_DRAFT_KEY)
      if (draft.canal) setCanal(draft.canal)
      if (draft.selectedOption) setSelectedOption(draft.selectedOption)
      if (draft.mensagemInicial) setMensagemInicial(draft.mensagemInicial)
      setStep(3)
      setOpen(true)
    } catch {
      // ignore
    }
  }, [isLoggedIn, isHiddenRoute])

  // Fecha com ESC
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Contador discreto de mensagens não lidas para o cliente logado
  const loadUnread = useCallback(async () => {
    if (!isLoggedIn || isHiddenRoute) {
      setUnreadCount(0)
      return
    }
    try {
      const res = await adminFetch('/api/chat/nao-lidas')
      setUnreadCount(Number(res?.totalNaoLidas || 0))
    } catch {
      // silent
    }
  }, [isLoggedIn, isHiddenRoute])

  useEffect(() => {
    loadUnread()
    if (!isLoggedIn || isHiddenRoute) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadUnread()
    }, 15000)
    return () => clearInterval(timer)
  }, [loadUnread, isLoggedIn, isHiddenRoute])

  // Carrega opções públicas configuradas pelo Admin + conversas/pedidos/OS do cliente ao abrir
  const loadDrawerData = useCallback(async () => {
    try {
      const configs = await adminFetch('/api/chat/opcoes-publicas').catch(() => [])
      const map = {}
      ;(Array.isArray(configs) ? configs : []).forEach((c) => {
        map[c.contextoTipo] = c
      })
      setPublicConfigs(map)
    } catch {
      // usa fallback
    }

    if (!isLoggedIn) {
      setMinhasConversas([])
      setMeusPedidos([])
      setMinhasOs([])
      return
    }

    Promise.all([
      adminFetch('/api/chat/minhas-conversas').catch(() => []),
      adminFetch('/api/pedidos').catch(() => []),
      adminFetch('/api/minha-oficina/resumo').catch(() => null),
    ]).then(([convs, peds, ofc]) => {
      setMinhasConversas(Array.isArray(convs) ? convs : [])
      setMeusPedidos(Array.isArray(peds) ? peds.slice(0, 5) : [])
      const todasOs = [
        ...(ofc?.ordensAtivas || []),
        ...(ofc?.historicoOrdens || []),
      ].slice(0, 5)
      setMinhasOs(todasOs)
    })
  }, [isLoggedIn])

  useEffect(() => {
    if (open) {
      loadDrawerData()
    }
  }, [open, loadDrawerData])

  const optionsForCanal = useMemo(() => {
    if (!canal) return []
    const cfg = canal === 'OFICINA' ? publicConfigs.ORDEM_SERVICO : publicConfigs.PEDIDO
    const activeOpts = (cfg?.opcoes || []).filter((o) => o.ativo !== false)
    if (activeOpts.length > 0) return activeOpts
    return FALLBACK_OPTIONS[canal] || []
  }, [canal, publicConfigs])

  const horarioCanal = useMemo(() => {
    const cfg = canal === 'OFICINA' ? publicConfigs.ORDEM_SERVICO : publicConfigs.PEDIDO
    return cfg?.horarioAtendimento || 'Seg a Sex das 08h às 11h e 14h às 17h · Sáb das 08h às 11h e 14h às 16h'
  }, [canal, publicConfigs])

  const resetWizard = useCallback(() => {
    setStep(1)
    setCanal(null)
    setSelectedOption(null)
    setSelectedContext({ tipo: null, id: null, label: 'Dúvida Geral' })
    setMensagemInicial('')
    setActiveConversaId(null)
  }, [])

  const handleSelectCanal = (nextCanal) => {
    setCanal(nextCanal)
    setSelectedOption(null)
    setSelectedContext({ tipo: null, id: null, label: 'Dúvida Geral' })
    setStep(2)
  }

  const handleSelectOption = (opt) => {
    setSelectedOption(opt)
    setStep(3)
  }

  const handleOpenExisting = (conversa) => {
    const ehOficina =
      conversa.contextoTipo === 'ORDEM_SERVICO' || conversa.contextoTipo === 'ATENDIMENTO_OFICINA'
    setCanal(ehOficina ? 'OFICINA' : 'LOJA')
    setActiveConversaId(conversa.id)
    setStep(4)
  }

  const handleStartChat = async (e) => {
    e.preventDefault()
    if (!isLoggedIn) {
      sessionStorage.setItem(
        SUPPORT_DRAFT_KEY,
        JSON.stringify({
          canal,
          selectedOption,
          mensagemInicial,
        })
      )
      setOpen(false)
      toast('Entre na sua conta para iniciar o atendimento com a GuinaCar!')
      navigate('/login')
      return
    }

    const isCustomOption = selectedOption?.id === 'outro'
    if (isCustomOption && !mensagemInicial.trim()) {
      toast.error('Escreva sua dúvida ou mensagem antes de enviar.')
      return
    }

    setStarting(true)
    try {
      const resp = await adminFetch('/api/chat/iniciar-atendimento', {
        method: 'POST',
        body: {
          canal: canal || 'LOJA',
          contextoTipo: selectedContext.tipo || null,
          contextoId: selectedContext.id || null,
          opcaoId: !isCustomOption ? selectedOption?.id || null : null,
          assuntoTitulo: selectedOption?.titulo || null,
          mensagemInicial: mensagemInicial.trim() || null,
        },
        retryOnNetworkError: true,
      })
      const convId = resp?.conversa?.id
      if (convId) {
        setActiveConversaId(convId)
        setStep(4)
        setMensagemInicial('')
        loadUnread()
      }
    } catch (err) {
      toast.error(err?.message || 'Não foi possível iniciar o atendimento.')
    } finally {
      setStarting(false)
    }
  }

  const handleConversationUpdated = useCallback(() => {
    loadUnread()
  }, [loadUnread])

  if (isHiddenRoute) return null

  const isOficinaTheme = canal === 'OFICINA'

  return (
    <>
      {/* Botão flutuante global de atendimento */}
      <button
        type="button"
        className={`gc-support-fab ${pathname.startsWith('/centro-automotivo') || pathname.startsWith('/minha-oficina') ? 'is-oficina' : ''}`}
        onClick={() => setOpen(true)}
        aria-label="Abrir Central de Atendimento GuinaCar"
      >
        <span className="gc-support-fab-icon">
          <FaHeadset size={18} />
        </span>
        <span className="gc-support-fab-label">Atendimento</span>
        {unreadCount > 0 && (
          <span className="gc-support-fab-badge mono">{unreadCount > 9 ? '9+' : unreadCount}</span>
        )}
      </button>

      {/* Drawer Guiado com Linha do Tempo */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="gc-chat-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false)
            }}
          >
            <motion.div
              className="gc-chat-modal-drawer gc-support-drawer"
              initial={{ x: 42, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 42, opacity: 0 }}
              transition={{ duration: 0.24, ease: EASE_AUTO }}
            >
              {/* Barra superior da Linha do Tempo (sempre visível para orientar o cliente) */}
              <div className={`gc-support-timeline-bar ${isOficinaTheme ? 'is-oficina' : ''}`}>
                <div className="gc-support-timeline-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    {step > 1 && (
                      <button
                        type="button"
                        className="gc-chat-icon-btn"
                        style={{ width: 28, height: 28 }}
                        onClick={() => {
                          if (step === 4) {
                            resetWizard()
                          } else {
                            setStep((s) => Math.max(1, s - 1))
                          }
                        }}
                        title={step === 4 ? 'Voltar ao início do atendimento' : 'Etapa anterior'}
                      >
                        <FaArrowLeft size={11} />
                      </button>
                    )}
                    <div>
                      <strong style={{ fontSize: '0.94rem', color: '#fff', display: 'block' }}>
                        Central de Atendimento GuinaCar
                      </strong>
                      <span style={{ fontSize: '0.73rem', color: '#a1a1aa' }}>
                        {step === 1 && 'Passo 1 de 4 · Escolha com quem deseja falar'}
                        {step === 2 && 'Passo 2 de 4 · Selecione o assunto do atendimento'}
                        {step === 3 && 'Passo 3 de 4 · Escreva os detalhes e envie'}
                        {step === 4 && 'Passo 4 de 4 · Conversa ativa com a equipe'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="gc-chat-icon-btn"
                    onClick={() => setOpen(false)}
                    title="Fechar atendimento"
                  >
                    <FaTimes size={14} />
                  </button>
                </div>

                {/* Linha do Tempo visual das 4 etapas */}
                <div className="gc-support-steps" role="list" aria-label="Etapas do atendimento">
                  {STEPS.map((st, idx) => {
                    const done = step > st.num
                    const current = step === st.num
                    const clickable = done && st.num < 4
                    return (
                      <div key={st.num} className="gc-support-step-wrap" role="listitem">
                        <button
                          type="button"
                          disabled={!clickable}
                          onClick={() => clickable && setStep(st.num)}
                          className={`gc-support-step ${done ? 'is-done' : ''} ${current ? 'is-current' : ''} ${
                            isOficinaTheme ? 'is-oficina' : ''
                          }`}
                        >
                          <span className="gc-support-step-dot mono">
                            {done ? <FaCheck size={9} /> : st.num}
                          </span>
                          <span className="gc-support-step-text">{st.label}</span>
                        </button>
                        {idx < STEPS.length - 1 && (
                          <span
                            className={`gc-support-step-line ${done ? 'is-done' : ''} ${
                              isOficinaTheme ? 'is-oficina' : ''
                            }`}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* ETAPA 1: ESCOLHER SETOR (LOJA OU OFICINA) */}
              {step === 1 && (
                <div className="gc-support-stage">
                  <div className="gc-support-intro">
                    <h3>Como podemos te ajudar hoje?</h3>
                    <p>Escolha o setor desejado para ser atendido rapidinho por aqui mesmo.</p>
                  </div>

                  <div className="gc-support-sector-grid">
                    <button
                      type="button"
                      className="gc-support-sector-card is-loja"
                      onClick={() => handleSelectCanal('LOJA')}
                    >
                      <span className="gc-support-sector-icon is-loja">
                        <FaBoxOpen size={20} />
                      </span>
                      <div style={{ flex: 1, textAlign: 'left' }}>
                        <strong>Loja de Autopeças</strong>
                        <span>
                          Dúvidas sobre peças, compatibilidade com seu veículo, pedidos, entrega ou retirada na loja.
                        </span>
                      </div>
                      <FaChevronRight className="gc-support-sector-arrow" />
                    </button>

                    <button
                      type="button"
                      className="gc-support-sector-card is-oficina"
                      onClick={() => handleSelectCanal('OFICINA')}
                    >
                      <span className="gc-support-sector-icon is-oficina">
                        <FaWrench size={20} />
                      </span>
                      <div style={{ flex: 1, textAlign: 'left' }}>
                        <strong>Oficina / Centro Automotivo</strong>
                        <span>
                          Orçamentos de manutenção, agendamentos, dúvidas técnicas ou status do seu carro no box.
                        </span>
                      </div>
                      <FaChevronRight className="gc-support-sector-arrow" />
                    </button>
                  </div>

                  {/* Conversas anteriores do cliente (atalho rápido direto para Etapa 4) */}
                  {isLoggedIn && minhasConversas.length > 0 && (
                    <div className="gc-support-recent-box">
                      <div className="gc-support-recent-head">
                        <span>
                          <FaComments size={12} /> Suas conversas recentes ({minhasConversas.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false)
                            navigate('/minhas-mensagens')
                          }}
                        >
                          Ver todas
                        </button>
                      </div>
                      <div className="gc-support-recent-list">
                        {minhasConversas.slice(0, 4).map((c) => {
                          const ehOfc =
                            c.contextoTipo === 'ORDEM_SERVICO' || c.contextoTipo === 'ATENDIMENTO_OFICINA'
                          return (
                            <button
                              key={c.id}
                              type="button"
                              className="gc-support-recent-item"
                              onClick={() => handleOpenExisting(c)}
                            >
                              <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span className={`gc-chat-status-pill mono ${ehOfc ? 'is-oficina' : 'is-pedido'}`}>
                                    {c.referenciaCodigo}
                                  </span>
                                  {c.status === 'ENCERRADA' && (
                                    <span className="gc-chat-status-pill mono is-closed">Encerrada</span>
                                  )}
                                  {c.naoLidasCliente > 0 && (
                                    <span className="admin-nav-unread mono">{c.naoLidasCliente}</span>
                                  )}
                                </div>
                                <span className="gc-support-recent-preview">
                                  {c.ultimaMensagemResumo || c.referenciaResumo}
                                </span>
                              </div>
                              <FaChevronRight size={11} style={{ color: '#71717a', flexShrink: 0 }} />
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div className="gc-support-hours-note">
                    <FaClock size={12} /> {horarioCanal}
                  </div>
                </div>
              )}

              {/* ETAPA 2: ESCOLHER ASSUNTO PRÉ-DEFINIDO (+ PEDIDO/OS OPCIONAL) */}
              {step === 2 && (
                <div className="gc-support-stage">
                  <div className="gc-support-intro">
                    <h3>
                      {isOficinaTheme ? 'Sobre o que deseja falar na Oficina?' : 'Sobre o que deseja falar na Loja?'}
                    </h3>
                    <p>Toque em uma opção abaixo para receber resposta imediata ou falar com nossa equipe.</p>
                  </div>

                  {/* Vínculo opcional a um Pedido ou OS existente */}
                  {isLoggedIn &&
                    ((!isOficinaTheme && meusPedidos.length > 0) || (isOficinaTheme && minhasOs.length > 0)) && (
                      <div className="gc-support-context-picker">
                        <span className="gc-support-section-label mono">
                          {isOficinaTheme
                            ? 'Vincular a uma Ordem de Serviço (opcional):'
                            : 'Vincular a um Pedido seu (opcional):'}
                        </span>
                        <div className="gc-support-context-pills">
                          <button
                            type="button"
                            className={`gc-inbox-pill ${!selectedContext.id ? 'is-active' : ''}`}
                            onClick={() => setSelectedContext({ tipo: null, id: null, label: 'Dúvida Geral' })}
                          >
                            Dúvida Geral
                          </button>
                          {!isOficinaTheme
                            ? meusPedidos.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  className={`gc-inbox-pill ${
                                    selectedContext.tipo === 'PEDIDO' && selectedContext.id === p.id ? 'is-active' : ''
                                  }`}
                                  onClick={() =>
                                    setSelectedContext({
                                      tipo: 'PEDIDO',
                                      id: p.id,
                                      label: `Pedido #${String(p.id).padStart(4, '0')} (${formatCurrency(Number(p.total || 0))})`,
                                    })
                                  }
                                >
                                  Pedido #{String(p.id).padStart(4, '0')}
                                </button>
                              ))
                            : minhasOs.map((os) => (
                                <button
                                  key={os.id}
                                  type="button"
                                  className={`gc-inbox-pill ${
                                    selectedContext.tipo === 'ORDEM_SERVICO' && selectedContext.id === os.id
                                      ? 'is-active'
                                      : ''
                                  }`}
                                  onClick={() =>
                                    setSelectedContext({
                                      tipo: 'ORDEM_SERVICO',
                                      id: os.id,
                                      label: `${os.numeroOs} · ${os.veiculo?.modelo || 'Veículo'}`,
                                    })
                                  }
                                >
                                  {os.numeroOs}
                                </button>
                              ))}
                        </div>
                      </div>
                    )}

                  <div className="gc-support-topic-list">
                    <span className="gc-support-section-label mono">
                      <FaBolt size={10} style={{ color: isOficinaTheme ? '#fbbf24' : '#e0122a' }} /> Opções de atendimento:
                    </span>
                    {optionsForCanal.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`gc-support-topic-btn ${isOficinaTheme ? 'is-oficina' : ''}`}
                        onClick={() => handleSelectOption(opt)}
                      >
                        <span>{opt.titulo}</span>
                        <FaChevronRight size={11} />
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`gc-support-topic-btn ${isOficinaTheme ? 'is-oficina' : ''}`}
                      onClick={() => handleSelectOption({ id: 'outro', titulo: 'Outro assunto / Escrever mensagem' })}
                    >
                      <span>Outro assunto / Escrever minha dúvida</span>
                      <FaChevronRight size={11} />
                    </button>
                  </div>
                </div>
              )}

              {/* ETAPA 3: CONFIRMAR & ENVIAR MENSAGEM */}
              {step === 3 && (
                <form className="gc-support-stage" onSubmit={handleStartChat}>
                  <div className="gc-support-intro">
                    <h3>Envie sua mensagem</h3>
                    <p>
                      Confira o resumo abaixo e, se quiser, adicione mais detalhes (como modelo/ano do veículo ou código da peça).
                    </p>
                  </div>

                  <div className="gc-support-summary-card">
                    <div>
                      <span>Setor:</span>
                      <strong style={{ color: isOficinaTheme ? '#fbbf24' : '#fca5a5' }}>
                        {isOficinaTheme ? 'Oficina / Centro Automotivo' : 'Loja de Autopeças'}
                      </strong>
                    </div>
                    <div>
                      <span>Assunto:</span>
                      <strong>{selectedOption?.titulo || 'Atendimento GuinaCar'}</strong>
                    </div>
                    <div>
                      <span>Referência:</span>
                      <strong>{selectedContext.label}</strong>
                    </div>
                  </div>

                  <label className="gc-support-textarea-label">
                    <span>
                      {selectedOption?.id === 'outro'
                        ? 'Escreva sua mensagem *'
                        : 'Mensagem adicional (opcional — você já receberá a resposta rápida do assunto escolhido):'}
                    </span>
                    <textarea
                      rows={4}
                      maxLength={2000}
                      value={mensagemInicial}
                      onChange={(e) => setMensagemInicial(e.target.value)}
                      placeholder={
                        isOficinaTheme
                          ? 'Ex: Olá! Tenho um Honda Civic 2010 e gostaria de saber sobre troca de óleo e revisão...'
                          : 'Ex: Olá! Quero confirmar se a pastilha de freio serve no meu Onix 2022 1.0...'
                      }
                    />
                  </label>

                  {!isLoggedIn && (
                    <div className="gc-support-login-hint">
                      <FaSignInAlt size={14} />
                      <span>
                        Para continuar o chat e receber a resposta da nossa equipe, você fará login rapidinho na sua conta.
                      </span>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 10, marginTop: 'auto', paddingTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setStep(2)}
                      disabled={starting}
                    >
                      Voltar
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      style={{
                        flex: 1,
                        ...(isOficinaTheme ? { background: '#d97706', borderColor: '#f59e0b' } : {}),
                      }}
                      disabled={starting}
                    >
                      {isLoggedIn ? (
                        <>
                          <FaPaperPlane size={12} /> {starting ? 'Abrindo chat...' : 'Iniciar Chat e Enviar'}
                        </>
                      ) : (
                        <>
                          <FaSignInAlt size={13} /> Entrar para Iniciar Chat
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* ETAPA 4: CHAT AO VIVO (MESMO FLUXO COMPLETO QUE JÁ EXISTE) */}
              {step === 4 && activeConversaId && (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <ChatPanel
                    conversaId={activeConversaId}
                    perspective="CLIENTE"
                    onClose={() => setOpen(false)}
                    hideCloseButton
                    onConversationUpdated={handleConversationUpdated}
                    onStartNew={resetWizard}
                  />
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
