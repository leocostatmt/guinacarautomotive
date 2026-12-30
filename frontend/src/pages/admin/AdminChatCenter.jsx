import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaComments,
  FaRobot,
  FaSearch,
  FaSyncAlt,
  FaPlus,
  FaTrash,
  FaSave,
  FaBoxOpen,
  FaWrench,
  FaBolt,
  FaCheckCircle,
  FaArrowUp,
  FaArrowDown,
  FaChevronRight,
} from 'react-icons/fa'
import AdminLayout from '../../components/AdminLayout'
import ChatPanel from '../../components/chat/ChatPanel'
import UserAvatar from '../../components/UserAvatar'
import { AnimatedSwitchPanel } from '../../components/MotionPrimitives'
import { useAuth } from '../../context/AuthContext'
import { adminFetch } from '../../services/adminApi'
import '../../components/chat/ChatWidget.css'

function formatShortTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const sameDay =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  return sameDay
    ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

export default function AdminChatCenter() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()

  const tabParam = (searchParams.get('tab') || 'INBOX').toUpperCase()
  const tipoParam = (searchParams.get('tipo') || 'TODOS').toUpperCase()
  const conversaParam = searchParams.get('conversa')

  const [tab, setTab] = useState(tabParam === 'CONFIG' && isAdmin ? 'CONFIG' : 'INBOX')
  const [conversas, setConversas] = useState([])
  const [loadingList, setLoadingList] = useState(true)
  const [selectedId, setSelectedId] = useState(conversaParam ? Number(conversaParam) : null)

  // Filtros da Inbox
  const [filterTipo, setFilterTipo] = useState(
    tipoParam === 'PEDIDO' || tipoParam === 'ORDEM_SERVICO' ? tipoParam : 'TODOS'
  )
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [busca, setBusca] = useState('')
  const [debouncedBusca, setDebouncedBusca] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setDebouncedBusca(busca), 240)
    return () => clearTimeout(t)
  }, [busca])

  // Configurador de Auto-Atendimento (ADMIN)
  const [configs, setConfigs] = useState({})
  const [configChannel, setConfigChannel] = useState('PEDIDO') // 'PEDIDO' | 'ORDEM_SERVICO'
  const [loadingConfig, setLoadingConfig] = useState(false)
  const [savingConfig, setSavingConfig] = useState(false)

  useEffect(() => {
    if (tabParam === 'CONFIG' && isAdmin) {
      setTab('CONFIG')
    } else {
      setTab('INBOX')
    }
    if (tipoParam === 'PEDIDO' || tipoParam === 'ORDEM_SERVICO') {
      setFilterTipo(tipoParam)
    }
    if (conversaParam) {
      setSelectedId(Number(conversaParam))
    }
  }, [tabParam, tipoParam, conversaParam, isAdmin])

  const loadConversas = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingList(true)
      try {
        const list = await adminFetch('/api/admin/chat/conversas', {
          params: {
            contextoTipo: filterTipo !== 'TODOS' ? filterTipo : undefined,
            somenteNaoLidas: onlyUnread ? true : undefined,
            busca: debouncedBusca.trim() || undefined,
          },
        })
        const arr = Array.isArray(list) ? list : []
        setConversas(arr)
        if (arr.length > 0) {
          setSelectedId((prev) => prev || arr[0].id)
        }
      } catch (err) {
        if (!silent) toast.error(err.message || 'Erro ao carregar conversas')
      } finally {
        if (!silent) setLoadingList(false)
      }
    },
    [filterTipo, onlyUnread, debouncedBusca]
  )

  useEffect(() => {
    loadConversas(false)
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadConversas(true)
      }
    }, 10000)
    return () => clearInterval(timer)
  }, [loadConversas])

  const loadConfigs = useCallback(async () => {
    setLoadingConfig(true)
    try {
      const list = await adminFetch('/api/admin/chat/config')
      const map = {}
      ;(Array.isArray(list) ? list : []).forEach((c) => {
        map[c.contextoTipo] = c
      })
      setConfigs(map)
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar configurações de atendimento automático')
    } finally {
      setLoadingConfig(false)
    }
  }, [])

  useEffect(() => {
    if (tab === 'CONFIG') {
      loadConfigs()
    }
  }, [tab, loadConfigs])

  const activeConfig = configs[configChannel] || null

  const updateActiveConfig = (updater) => {
    setConfigs((prev) => {
      const curr = prev[configChannel]
      if (!curr) return prev
      const next = typeof updater === 'function' ? updater(curr) : { ...curr, ...updater }
      return { ...prev, [configChannel]: next }
    })
  }

  const handleAddOption = () => {
    updateActiveConfig((curr) => ({
      ...curr,
      opcoes: [
        ...(curr.opcoes || []),
        {
          id: `opt-${Date.now()}`,
          ordem: (curr.opcoes?.length || 0) + 1,
          titulo: '',
          respostaAutomatica: '',
          chamarAtendente: true,
          ativo: true,
        },
      ],
    }))
  }

  const handleMoveOption = (index, delta) => {
    updateActiveConfig((curr) => {
      const list = [...(curr.opcoes || [])]
      const target = index + delta
      if (target < 0 || target >= list.length) return curr
      const temp = list[index]
      list[index] = list[target]
      list[target] = temp
      return { ...curr, opcoes: list.map((o, i) => ({ ...o, ordem: i + 1 })) }
    })
  }

  const handleUpdateOption = (index, field, value) => {
    updateActiveConfig((curr) => ({
      ...curr,
      opcoes: (curr.opcoes || []).map((o, i) => (i === index ? { ...o, [field]: value } : o)),
    }))
  }

  const handleRemoveOption = (index) => {
    updateActiveConfig((curr) => ({
      ...curr,
      opcoes: (curr.opcoes || []).filter((_, i) => i !== index).map((o, i) => ({ ...o, ordem: i + 1 })),
    }))
  }

  const handleAddQuickReply = () => {
    updateActiveConfig((curr) => ({
      ...curr,
      respostasRapidas: [
        ...(curr.respostasRapidas || []),
        { id: `rr-${Date.now()}`, titulo: '', texto: '' },
      ],
    }))
  }

  const handleUpdateQuickReply = (index, field, value) => {
    updateActiveConfig((curr) => ({
      ...curr,
      respostasRapidas: (curr.respostasRapidas || []).map((r, i) =>
        i === index ? { ...r, [field]: value } : r
      ),
    }))
  }

  const handleRemoveQuickReply = (index) => {
    updateActiveConfig((curr) => ({
      ...curr,
      respostasRapidas: (curr.respostasRapidas || []).filter((_, i) => i !== index),
    }))
  }

  const handleSaveConfig = async (e) => {
    e.preventDefault()
    if (!activeConfig) return
    setSavingConfig(true)
    try {
      const saved = await adminFetch(`/api/admin/chat/config/${configChannel}`, {
        method: 'PUT',
        body: activeConfig,
      })
      setConfigs((prev) => ({ ...prev, [configChannel]: saved }))
      toast.success(
        `Mensagens automáticas de ${
          configChannel === 'PEDIDO' ? 'Pedidos da Loja' : 'Oficina Mecânica'
        } salvas com sucesso!`
      )
    } catch (err) {
      toast.error(err.message || 'Não foi possível salvar as configurações.')
    } finally {
      setSavingConfig(false)
    }
  }

  const switchTab = (nextTab) => {
    setTab(nextTab)
    setSearchParams({ tab: nextTab }, { replace: true })
  }

  const handleConversationUpdated = useCallback((updated) => {
    if (!updated) return
    setConversas((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
  }, [])

  const totalUnread = conversas.reduce((acc, c) => acc + Number(c.naoLidasEquipe || 0), 0)

  return (
    <AdminLayout
      eyebrow="Atendimento ao Cliente · Loja & Oficina"
      title="Central de Mensagens & Chat"
      subtitle="Converse diretamente com clientes sobre pedidos ou serviços na oficina e configure o primeiro atendimento automático."
      actions={
        <button type="button" className="btn btn-outline" onClick={() => loadConversas(false)}>
          <FaSyncAlt /> Atualizar
        </button>
      }
    >
      {/* Abas principais */}
      <div className="admin-tabs" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`admin-tab ${tab === 'INBOX' ? 'is-active' : ''}`}
          onClick={() => switchTab('INBOX')}
        >
          <FaComments /> Mensagens dos Clientes
          {totalUnread > 0 && <span className="admin-nav-unread mono">{totalUnread}</span>}
        </button>
        {isAdmin && (
          <button
            type="button"
            className={`admin-tab ${tab === 'CONFIG' ? 'is-active' : ''}`}
            onClick={() => switchTab('CONFIG')}
          >
            <FaRobot /> Mensagens Automáticas (Primeiro Atendimento)
          </button>
        )}
      </div>

      {/* ==================== ABA 1: INBOX UNIFICADA ==================== */}
      <AnimatedSwitchPanel activeKey={tab}>
      {tab === 'INBOX' && (
        <div className="gc-inbox-shell">
          <div className="gc-inbox-list-panel">
            <div className="gc-inbox-filters">
              <div className="gc-inbox-search">
                <FaSearch size={13} />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar cliente, nº pedido ou OS..."
                />
              </div>

              <div className="gc-inbox-pills">
                {[
                  { id: 'TODOS', label: 'Todos' },
                  { id: 'PEDIDO', label: 'Pedidos Loja' },
                  { id: 'ORDEM_SERVICO', label: 'Oficina' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`gc-inbox-pill ${filterTipo === opt.id ? 'is-active' : ''}`}
                    onClick={() => setFilterTipo(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`gc-inbox-pill ${onlyUnread ? 'is-active' : ''}`}
                  onClick={() => setOnlyUnread((v) => !v)}
                >
                  Não lidas
                </button>
              </div>
            </div>

            <div className="gc-inbox-items">
              {loadingList ? (
                <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="skeleton" style={{ height: 64, borderRadius: 8 }} />
                  <div className="skeleton" style={{ height: 64, borderRadius: 8 }} />
                </div>
              ) : conversas.length === 0 ? (
                <div className="gc-inbox-empty">
                  <FaComments size={28} />
                  <strong>Nenhuma conversa encontrada</strong>
                  <span style={{ fontSize: '0.82rem' }}>
                    Quando um cliente enviar uma mensagem em um pedido ou OS (ou quando você iniciar o chat), ela aparecerá aqui.
                  </span>
                </div>
              ) : (
                conversas.map((c) => {
                  const isOs = c.contextoTipo === 'ORDEM_SERVICO' || c.contextoTipo === 'ATENDIMENTO_OFICINA'
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`gc-inbox-item ${selectedId === c.id ? 'is-selected' : ''} ${
                        c.naoLidasEquipe > 0 ? 'is-unread' : ''
                      }`}
                      onClick={() => {
                        setSelectedId(c.id)
                        setSearchParams({ tab: 'INBOX', conversa: String(c.id) }, { replace: true })
                      }}
                    >
                      <UserAvatar
                        name={c.clienteNome}
                        photoUrl={c.clienteFotoUrl}
                        size="sm"
                        accent={isOs ? 'amber' : 'blue'}
                      />
                      <div className="gc-inbox-item-main">
                        <div className="gc-inbox-item-top">
                          <strong>{c.clienteNome}</strong>
                          <span className="gc-inbox-item-time mono">{formatShortTime(c.ultimaMensagemEm)}</span>
                        </div>
                        <div className="gc-inbox-item-ref">
                          <span className={`gc-chat-status-pill mono ${isOs ? 'is-oficina' : 'is-pedido'}`}>
                            {isOs ? <FaWrench size={9} /> : <FaBoxOpen size={9} />}
                            {c.referenciaCodigo}
                          </span>
                          {c.naoLidasEquipe > 0 && (
                            <span className="admin-nav-unread mono">{c.naoLidasEquipe}</span>
                          )}
                        </div>
                        <span className="gc-inbox-item-preview">
                          {c.ultimaMensagemResumo || c.referenciaResumo}
                        </span>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <div className="gc-inbox-chat-pane">
            {selectedId ? (
              <ChatPanel
                conversaId={selectedId}
                perspective="EQUIPE"
                onConversationUpdated={handleConversationUpdated}
              />
            ) : (
              <div className="gc-inbox-empty">
                <FaComments size={38} style={{ color: '#71717a' }} />
                <strong style={{ color: '#fff' }}>Selecione uma conversa ao lado</strong>
                <span style={{ maxWidth: 360, fontSize: '0.86rem' }}>
                  Todas as conversas de Pedidos Online e Ordens de Serviço da Oficina ficam organizadas aqui para resposta rápida.
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ABA 2: CONFIGURADOR DE AUTO-ATENDIMENTO (ADMIN) ==================== */}
      {tab === 'CONFIG' && isAdmin && (
        <div>
          {/* Seletor de Canal: Loja vs Oficina */}
          <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${configChannel === 'PEDIDO' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setConfigChannel('PEDIDO')}
            >
              <FaBoxOpen /> Primeiro Atendimento · Pedidos da Loja
            </button>
            <button
              type="button"
              className={`btn ${configChannel === 'ORDEM_SERVICO' ? 'btn-primary' : 'btn-outline'}`}
              style={
                configChannel === 'ORDEM_SERVICO'
                  ? { background: '#d97706', borderColor: '#f59e0b' }
                  : { borderColor: 'rgba(245, 158, 11, 0.45)', color: '#fde68a' }
              }
              onClick={() => setConfigChannel('ORDEM_SERVICO')}
            >
              <FaWrench /> Primeiro Atendimento · Oficina Mecânica
            </button>
          </div>

          {loadingConfig || !activeConfig ? (
            <div className="skeleton" style={{ height: 340, borderRadius: 12 }} />
          ) : (
            <form onSubmit={handleSaveConfig} className="gc-bot-grid">
              {/* Coluna Esquerda: Formulário Editável */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {/* Bloco Geral */}
                <div className="admin-card panel">
                  <div className="admin-card-head">
                    <h2>
                      <FaRobot /> Boas-Vindas e Horário ({configChannel === 'PEDIDO' ? 'Loja' : 'Oficina'})
                    </h2>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: '0.85rem',
                        color: activeConfig.ativo ? '#4ade80' : '#a1a1aa',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(activeConfig.ativo)}
                        onChange={(e) => updateActiveConfig({ ativo: e.target.checked })}
                      />
                      <strong>{activeConfig.ativo ? 'Auto-atendimento ATIVO' : 'Desativado'}</strong>
                    </label>
                  </div>

                  <div className="admin-form-grid">
                    <div className="form-field">
                      <label>Nome exibido no chat automático</label>
                      <input
                        value={activeConfig.nomeAssistente || ''}
                        onChange={(e) => updateActiveConfig({ nomeAssistente: e.target.value })}
                        placeholder="Ex: Atendimento Loja GuinaCar"
                      />
                    </div>
                    <div className="form-field">
                      <label>Horário de atendimento (exibido no topo)</label>
                      <input
                        value={activeConfig.horarioAtendimento || ''}
                        onChange={(e) => updateActiveConfig({ horarioAtendimento: e.target.value })}
                        placeholder="Seg a Sex das 08h às 18h · Sáb das 08h às 13h"
                      />
                    </div>
                    <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Mensagem automática de boas-vindas *</label>
                      <textarea
                        rows={3}
                        value={activeConfig.mensagemBoasVindas || ''}
                        onChange={(e) => updateActiveConfig({ mensagemBoasVindas: e.target.value })}
                        placeholder="Mensagem exibida automaticamente assim que o cliente abre o chat..."
                        required
                      />
                    </div>
                    <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Mensagem de confirmação quando o cliente digita texto livre</label>
                      <textarea
                        rows={2}
                        value={activeConfig.mensagemFallback || ''}
                        onChange={(e) => updateActiveConfig({ mensagemFallback: e.target.value })}
                        placeholder="Ex: Recebemos sua mensagem! Nossa equipe já foi avisada e responderá em breve."
                      />
                    </div>
                  </div>
                </div>

                {/* Bloco de Opções Clicáveis (Menu do Primeiro Atendimento) */}
                <div className="admin-card panel">
                  <div className="admin-card-head">
                    <h2>
                      <FaBolt /> Opções de Contato (Botões para o Cliente)
                    </h2>
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleAddOption}>
                      <FaPlus /> Nova Opção
                    </button>
                  </div>
                  <p className="admin-subtext" style={{ marginBottom: 14 }}>
                    Essas opções aparecem como botões clicáveis no chat do cliente (igual ao Mercado Livre). Quando ele toca em uma opção, o sistema envia a resposta automática na hora!
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {(activeConfig.opcoes || []).map((opt, idx) => (
                      <div key={opt.id || idx} className="gc-bot-option-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong className="mono" style={{ color: '#fbbf24', fontSize: '0.8rem' }}>
                            OPÇÃO #{idx + 1}
                          </strong>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <button
                              type="button"
                              className="gc-chat-icon-btn"
                              style={{ width: 28, height: 28 }}
                              onClick={() => handleMoveOption(idx, -1)}
                              disabled={idx === 0}
                              title="Subir"
                            >
                              <FaArrowUp size={11} />
                            </button>
                            <button
                              type="button"
                              className="gc-chat-icon-btn"
                              style={{ width: 28, height: 28 }}
                              onClick={() => handleMoveOption(idx, 1)}
                              disabled={idx === (activeConfig.opcoes?.length || 0) - 1}
                              title="Descer"
                            >
                              <FaArrowDown size={11} />
                            </button>
                            <button
                              type="button"
                              className="gc-chat-icon-btn"
                              style={{ width: 28, height: 28, color: '#f87171' }}
                              onClick={() => handleRemoveOption(idx)}
                              title="Remover opção"
                            >
                              <FaTrash size={11} />
                            </button>
                          </div>
                        </div>

                        <div className="form-field">
                          <label>Texto do botão (o que o cliente vê)</label>
                          <input
                            value={opt.titulo || ''}
                            onChange={(e) => handleUpdateOption(idx, 'titulo', e.target.value)}
                            placeholder="Ex: Prazo de entrega e rastreio"
                            required
                          />
                        </div>

                        <div className="form-field">
                          <label>Resposta automática enviada na hora</label>
                          <textarea
                            rows={2}
                            value={opt.respostaAutomatica || ''}
                            onChange={(e) => handleUpdateOption(idx, 'respostaAutomatica', e.target.value)}
                            placeholder="Digite a resposta clara que o cliente receberá ao escolher esta opção..."
                            required
                          />
                        </div>

                        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: '0.82rem' }}>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={Boolean(opt.chamarAtendente)}
                              onChange={(e) => handleUpdateOption(idx, 'chamarAtendente', e.target.checked)}
                            />
                            Avisar equipe humana quando o cliente escolher esta opção
                          </label>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={Boolean(opt.ativo)}
                              onChange={(e) => handleUpdateOption(idx, 'ativo', e.target.checked)}
                            />
                            Opção visível no chat
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bloco de Respostas Rápidas da Equipe */}
                <div className="admin-card panel">
                  <div className="admin-card-head">
                    <h2>
                      <FaCheckCircle /> Respostas Rápidas da Equipe (1 Clique)
                    </h2>
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleAddQuickReply}>
                      <FaPlus /> Nova Resposta Rápida
                    </button>
                  </div>
                  <p className="admin-subtext" style={{ marginBottom: 14 }}>
                    Atalhos que aparecem apenas para você e seus funcionários responderem mensagens comuns sem digitar tudo do zero.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(activeConfig.respostasRapidas || []).map((rr, idx) => (
                      <div key={rr.id || idx} className="gc-bot-option-card">
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                          <input
                            style={{ flex: 1 }}
                            value={rr.titulo || ''}
                            onChange={(e) => handleUpdateQuickReply(idx, 'titulo', e.target.value)}
                            placeholder="Nome curto do atalho (ex: Pronto para retirada)"
                          />
                          <button
                            type="button"
                            className="gc-chat-icon-btn"
                            style={{ color: '#f87171' }}
                            onClick={() => handleRemoveQuickReply(idx)}
                            title="Remover"
                          >
                            <FaTrash size={12} />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={rr.texto || ''}
                          onChange={(e) => handleUpdateQuickReply(idx, 'texto', e.target.value)}
                          placeholder="Texto completo que será inserido no campo de resposta..."
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <button type="submit" className="btn btn-primary" disabled={savingConfig}>
                    <FaSave /> {savingConfig ? 'Salvando configurações...' : 'Salvar Mensagens Automáticas'}
                  </button>
                </div>
              </div>

              {/* Coluna Direita: Prévia ao Vivo de Como o Cliente Vê */}
              <div className="gc-bot-preview-box">
                <div
                  className={`gc-chat-head ${configChannel === 'ORDEM_SERVICO' ? 'is-oficina' : ''}`}
                  style={{ padding: '12px 14px' }}
                >
                  <div className="gc-chat-head-meta">
                    <strong style={{ fontSize: '0.9rem', color: '#fff' }}>
                      Prévia ao Vivo (Visão do Cliente)
                    </strong>
                    <span className="gc-chat-head-sub">
                      {activeConfig.horarioAtendimento || 'Sem horário informado'}
                    </span>
                  </div>
                </div>

                <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {!activeConfig.ativo ? (
                    <p style={{ color: '#a1a1aa', fontSize: '0.85rem', textAlign: 'center', margin: '18px 0' }}>
                      Auto-atendimento desativado para este canal. O cliente verá o chat livre direto com a equipe.
                    </p>
                  ) : (
                    <>
                      <div className="gc-chat-msg-row is-other is-bot" style={{ maxWidth: '100%' }}>
                        <span className="gc-avatar gc-avatar-xs gc-avatar-bot">
                          <FaRobot size={12} />
                        </span>
                        <div className="gc-chat-bubble">
                          <div className="gc-chat-bubble-sender">
                            <span>{activeConfig.nomeAssistente || 'Assistente GuinaCar'}</span>
                            <span className="gc-chat-bubble-role">Atendimento Automático</span>
                          </div>
                          <div>{activeConfig.mensagemBoasVindas}</div>
                        </div>
                      </div>

                      <div className="gc-chat-options-box">
                        <div className="gc-chat-options-title mono">
                          <FaBolt size={11} style={{ color: configChannel === 'ORDEM_SERVICO' ? '#fbbf24' : '#e0122a' }} />
                          Opções clicáveis exibidas ao cliente:
                        </div>
                        <div className="gc-chat-options-grid">
                          {(activeConfig.opcoes || [])
                            .filter((o) => o.ativo && o.titulo?.trim())
                            .map((opt, idx) => (
                              <span
                                key={opt.id || idx}
                                className={`gc-chat-option-chip ${
                                  configChannel === 'ORDEM_SERVICO' ? 'is-oficina' : ''
                                }`}
                                style={{ cursor: 'default' }}
                              >
                                <span>{opt.titulo}</span>
                                <FaChevronRight size={10} />
                              </span>
                            ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </form>
          )}
        </div>
      )}
      </AnimatedSwitchPanel>
    </AdminLayout>
  )
}
