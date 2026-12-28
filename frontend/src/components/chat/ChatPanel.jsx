import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaPaperPlane,
  FaCamera,
  FaTimes,
  FaRobot,
  FaClock,
  FaBolt,
  FaCheckDouble,
  FaCheck,
  FaExternalLinkAlt,
  FaLock,
  FaUnlock,
  FaWrench,
  FaBoxOpen,
  FaChevronRight,
  FaHeadset,
  FaRedo,
} from 'react-icons/fa'
import UserAvatar, { resolveAvatarUrl } from '../UserAvatar'
import { adminFetch, adminUploadFile } from '../../services/adminApi'
import './ChatWidget.css'

function formatMsgTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

const STATUS_META = {
  ABERTA: { label: 'Em atendimento', cls: 'is-pedido' },
  AGUARDANDO_EQUIPE: { label: 'Aguardando equipe', cls: 'is-waiting' },
  RESPONDIDA: { label: 'Respondida', cls: 'is-answered' },
  ENCERRADA: { label: 'Encerrada', cls: 'is-closed' },
}

export default function ChatPanel({
  contextoTipo, // 'PEDIDO' | 'ORDEM_SERVICO' (opcional se conversaId for passado)
  contextoId,
  conversaId,
  perspective = 'CLIENTE', // 'CLIENTE' | 'EQUIPE'
  onClose,
  hideCloseButton = false,
  onConversationUpdated,
  onStartNew,
}) {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [togglingStatus, setTogglingStatus] = useState(false)
  const [uploadingImg, setUploadingImg] = useState(false)
  const [text, setText] = useState('')
  const [anexoUrl, setAnexoUrl] = useState('')
  const [lightboxImg, setLightboxImg] = useState('')
  const [showOptions, setShowOptions] = useState(true)

  const bodyRef = useRef(null)
  const fileRef = useRef(null)
  const prevMsgCountRef = useRef(0)
  const onConversationUpdatedRef = useRef(onConversationUpdated)
  const lastNotifiedSigRef = useRef('')
  const requestSeqRef = useRef(0)
  const optionsInitializedRef = useRef(false)

  useEffect(() => {
    onConversationUpdatedRef.current = onConversationUpdated
  }, [onConversationUpdated])

  const notifyConversationIfChanged = useCallback((conversaObj) => {
    if (!conversaObj || !onConversationUpdatedRef.current) return
    const sig = [
      conversaObj.id,
      conversaObj.status,
      conversaObj.ultimaMensagemEm,
      conversaObj.ultimaMensagemResumo,
      conversaObj.naoLidasEquipe,
      conversaObj.naoLidasCliente,
    ].join('|')
    if (sig !== lastNotifiedSigRef.current) {
      lastNotifiedSigRef.current = sig
      onConversationUpdatedRef.current(conversaObj)
    }
  }, [])

  const buildBasePath = useCallback(() => {
    if (conversaId) return `/api/chat/conversas/${conversaId}`
    return `/api/chat/contexto/${contextoTipo}/${contextoId}`
  }, [conversaId, contextoTipo, contextoId])

  const loadChat = useCallback(
    async (silent = false) => {
      if (!conversaId && (!contextoTipo || !contextoId)) return
      const seq = ++requestSeqRef.current
      if (!silent) setLoading(true)
      try {
        const payload = await adminFetch(buildBasePath())
        if (seq !== requestSeqRef.current) return
        setData(payload)
        if (!optionsInitializedRef.current) {
          const hasHumanMsg = (payload?.mensagens || []).some(
            (m) => m.remetenteTipo === 'CLIENTE' || m.remetenteTipo === 'EQUIPE'
          )
          setShowOptions(!hasHumanMsg)
          optionsInitializedRef.current = true
        }
        notifyConversationIfChanged(payload?.conversa)
      } catch (err) {
        if (!silent && seq === requestSeqRef.current) {
          toast.error(err?.message || 'Não foi possível abrir o chat.')
        }
      } finally {
        if (!silent && seq === requestSeqRef.current) setLoading(false)
      }
    },
    [buildBasePath, conversaId, contextoTipo, contextoId, notifyConversationIfChanged]
  )

  useEffect(() => {
    prevMsgCountRef.current = 0
    lastNotifiedSigRef.current = ''
    optionsInitializedRef.current = false
    setShowOptions(false)
    loadChat(false)
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadChat(true)
      }
    }, 4000)
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        loadChat(true)
      }
    }
    window.addEventListener('focus', onFocusOrVisible)
    document.addEventListener('visibilitychange', onFocusOrVisible)
    return () => {
      requestSeqRef.current += 1
      clearInterval(timer)
      window.removeEventListener('focus', onFocusOrVisible)
      document.removeEventListener('visibilitychange', onFocusOrVisible)
    }
  }, [loadChat])

  // Auto-scroll suave quando carrega, quando chegam novas mensagens ou quando a conversa é encerrada
  useEffect(() => {
    const count = data?.mensagens?.length || 0
    if (!loading && bodyRef.current && count > prevMsgCountRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    }
    prevMsgCountRef.current = count
  }, [data?.mensagens?.length, data?.conversa?.status, loading])

  const sendPayload = async ({ conteudo = '', opcaoId = '', fotoUrl = '' }) => {
    if (!conteudo.trim() && !opcaoId && !fotoUrl) return
    setSending(true)
    try {
      const updated = await adminFetch(`${buildBasePath()}/mensagens`, {
        method: 'POST',
        body: {
          conteudo: conteudo.trim() || null,
          opcaoId: opcaoId || null,
          anexoUrl: fotoUrl || null,
        },
      })
      setData(updated)
      setText('')
      setAnexoUrl('')
      if (perspective !== 'EQUIPE') {
        setShowOptions(false)
      }
      notifyConversationIfChanged(updated?.conversa)
    } catch (err) {
      toast.error(err?.message || 'Não foi possível enviar a mensagem.')
      if (String(err?.message || '').toLowerCase().includes('encerrado')) {
        loadChat(true)
      }
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    sendPayload({ conteudo: text, fotoUrl: anexoUrl })
  }

  const handleUploadImage = async (file) => {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5 MB.')
      return
    }
    setUploadingImg(true)
    try {
      const json = await adminUploadFile('/api/chat/upload-anexo', file)
      setAnexoUrl(json.url)
      toast.success('Foto anexada! Escreva uma legenda ou clique em Enviar.')
    } catch (err) {
      toast.error(err?.message || 'Não foi possível anexar a foto.')
    } finally {
      setUploadingImg(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleToggleClosed = async () => {
    if (!data?.conversa?.id || togglingStatus) return
    const nextStatus = data.conversa.status === 'ENCERRADA' ? 'ABERTA' : 'ENCERRADA'
    setTogglingStatus(true)
    try {
      const updatedResumo = await adminFetch(`/api/admin/chat/conversas/${data.conversa.id}/status`, {
        method: 'PUT',
        body: { status: nextStatus },
        retryOnNetworkError: true,
      })
      setData((prev) => (prev ? { ...prev, conversa: updatedResumo } : prev))
      notifyConversationIfChanged(updatedResumo)
      toast.success(
        nextStatus === 'ENCERRADA'
          ? 'Atendimento encerrado! O cliente já foi notificado.'
          : 'Conversa reaberta!'
      )
      await loadChat(true)
    } catch (err) {
      toast.error(err?.message || 'Erro ao atualizar status da conversa.')
    } finally {
      setTogglingStatus(false)
    }
  }

  const handleReopenByClient = async () => {
    if (!data?.conversa?.id || togglingStatus) return
    setTogglingStatus(true)
    try {
      const updated = await adminFetch(`/api/chat/conversas/${data.conversa.id}/reabrir`, {
        method: 'POST',
        body: {},
        retryOnNetworkError: true,
      })
      setData(updated)
      notifyConversationIfChanged(updated?.conversa)
      toast.success('Conversa reaberta! Pode enviar sua mensagem.')
    } catch (err) {
      toast.error(err?.message || 'Não foi possível reabrir a conversa.')
    } finally {
      setTogglingStatus(false)
    }
  }

  const conversa = data?.conversa
  const tipoAtual = conversa?.contextoTipo || contextoTipo
  const isOficina = tipoAtual === 'ORDEM_SERVICO' || tipoAtual === 'ATENDIMENTO_OFICINA'
  const isAtendimentoGeral = tipoAtual === 'ATENDIMENTO_LOJA' || tipoAtual === 'ATENDIMENTO_OFICINA'
  const isStaffView = perspective === 'EQUIPE'
  const isClosed = conversa?.status === 'ENCERRADA'
  const statusInfo = STATUS_META[conversa?.status] || STATUS_META.ABERTA

  const contextLink =
    conversa && !isAtendimentoGeral && conversa.contextoId
      ? isStaffView
        ? isOficina
          ? `/admin/oficina/ordens?osId=${conversa.contextoId}`
          : `/admin/pedidos?pedido=${conversa.contextoId}`
        : isOficina
          ? `/minha-oficina?tab=SERVICOS&os=${conversa.contextoId}`
          : `/meus-pedidos?pedido=${conversa.contextoId}`
      : null

  const handleOpenContext = () => {
    if (!contextLink) return
    onClose?.()
    navigate(contextLink)
  }

  return (
    <div className="gc-chat-panel">
      {/* Cabeçalho */}
      <div className={`gc-chat-head ${isOficina ? 'is-oficina' : ''}`}>
        <div className="gc-chat-head-left">
          {isStaffView ? (
            <UserAvatar
              name={conversa?.clienteNome || 'Cliente'}
              photoUrl={conversa?.clienteFotoUrl}
              size="sm"
              accent={isOficina ? 'amber' : 'red'}
            />
          ) : (
            <UserAvatar
              name={isOficina ? 'OF' : 'GC'}
              size="sm"
              accent={isOficina ? 'amber' : 'red'}
            />
          )}

          <div className="gc-chat-head-meta">
            <div className="gc-chat-head-title">
              <strong>
                {isStaffView
                  ? conversa?.clienteNome || 'Carregando...'
                  : isOficina
                  ? 'Chat com a Oficina GuinaCar'
                  : 'Chat com a Loja GuinaCar'}
              </strong>
              <span className={`gc-chat-status-pill mono ${isOficina ? 'is-oficina' : 'is-pedido'}`}>
                {isAtendimentoGeral ? (
                  <FaHeadset size={10} />
                ) : isOficina ? (
                  <FaWrench size={10} />
                ) : (
                  <FaBoxOpen size={10} />
                )}
                {conversa?.referenciaCodigo || (isOficina ? 'Oficina' : 'Loja')}
              </span>
              {conversa && (
                <span className={`gc-chat-status-pill mono ${statusInfo.cls}`}>{statusInfo.label}</span>
              )}
            </div>
            <span className="gc-chat-head-sub">
              {conversa?.referenciaResumo || 'Atendimento direto dentro do sistema GuinaCar'}
            </span>
          </div>
        </div>

        <div className="gc-chat-head-actions">
          {contextLink && (
            <button
              type="button"
              className="gc-chat-icon-btn"
              onClick={handleOpenContext}
              title={isOficina ? 'Ver Ordem de Serviço' : 'Ver Pedido'}
            >
              <FaExternalLinkAlt size={13} />
            </button>
          )}
          {isStaffView && conversa && (
            <button
              type="button"
              className="gc-chat-icon-btn"
              onClick={handleToggleClosed}
              disabled={togglingStatus}
              title={isClosed ? 'Reabrir conversa' : 'Encerrar atendimento'}
            >
              {isClosed ? <FaUnlock size={13} /> : <FaLock size={13} />}
            </button>
          )}
          {onClose && !hideCloseButton && (
            <button type="button" className="gc-chat-icon-btn" onClick={onClose} title="Fechar chat">
              <FaTimes size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Faixa de horário / status */}
      <div className="gc-chat-info-bar">
        <span>
          <FaClock size={12} />
          {data?.horarioAtendimento || 'Seg a Sex das 08h às 18h · Sáb das 08h às 13h'}
        </span>
        {!isStaffView && !isClosed && data?.opcoesAtendimento?.length > 0 && (
          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              color: isOficina ? '#fbbf24' : '#fca5a5',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {showOptions ? 'Ocultar opções rápidas' : 'Ver opções rápidas'}
          </button>
        )}
      </div>

      {/* Área de mensagens */}
      <div ref={bodyRef} className={`gc-chat-body ${isOficina ? 'is-oficina' : ''}`}>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="skeleton" style={{ height: 64, width: '75%', borderRadius: 12 }} />
            <div className="skeleton" style={{ height: 52, width: '60%', alignSelf: 'flex-end', borderRadius: 12 }} />
          </div>
        ) : (
          <>
            {(data?.mensagens || []).map((msg) => {
              const isBot = msg.remetenteTipo === 'BOT'
              const isMine = isStaffView
                ? msg.remetenteTipo === 'EQUIPE'
                : msg.remetenteTipo === 'CLIENTE'

              return (
                <div
                  key={msg.id}
                  className={`gc-chat-msg-row ${isMine ? 'is-mine' : 'is-other'} ${isBot ? 'is-bot' : ''} ${
                    isOficina ? 'is-oficina' : ''
                  }`}
                >
                  {isBot ? (
                    <span className="gc-avatar gc-avatar-xs gc-avatar-bot" title={msg.remetenteNome}>
                      <FaRobot size={13} />
                    </span>
                  ) : (
                    <UserAvatar
                      name={msg.remetenteNome}
                      photoUrl={msg.remetenteFotoUrl}
                      size="xs"
                      accent={msg.remetenteTipo === 'EQUIPE' ? (isOficina ? 'amber' : 'red') : 'blue'}
                    />
                  )}

                  <div className="gc-chat-bubble">
                    <div className="gc-chat-bubble-sender">
                      <span>{msg.remetenteNome}</span>
                      {msg.remetenteCargo && (
                        <span className="gc-chat-bubble-role">{msg.remetenteCargo}</span>
                      )}
                    </div>
                    <div>{msg.conteudo}</div>
                    {msg.anexoUrl && (
                      <img
                        src={resolveAvatarUrl(msg.anexoUrl)}
                        alt="Anexo enviado no chat"
                        className="gc-chat-bubble-img"
                        onClick={() => setLightboxImg(resolveAvatarUrl(msg.anexoUrl))}
                      />
                    )}
                    <div className="gc-chat-bubble-foot mono">
                      <span>{formatMsgTime(msg.criadaEm)}</span>
                      {isMine && (msg.lida ? <FaCheckDouble size={11} /> : <FaCheck size={10} />)}
                    </div>
                  </div>
                </div>
              )
            })}

            {/* Opções interativas do Primeiro Atendimento (estilo Mercado Livre) */}
            {!isStaffView && !isClosed && showOptions && data?.autoAtendimentoAtivo && data?.opcoesAtendimento?.length > 0 && (
              <div className="gc-chat-options-box">
                <div className="gc-chat-options-title mono">
                  <FaBolt size={11} style={{ color: isOficina ? '#fbbf24' : '#e0122a' }} />
                  Como podemos ajudar? Toque em uma opção para resposta rápida:
                </div>
                <div className="gc-chat-options-grid">
                  {data.opcoesAtendimento.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`gc-chat-option-chip ${isOficina ? 'is-oficina' : ''}`}
                      disabled={sending}
                      onClick={() => sendPayload({ opcaoId: opt.id })}
                    >
                      <span>{opt.titulo}</span>
                      <FaChevronRight size={10} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Respostas Rápidas da Equipe (1 clique) */}
      {isStaffView && !isClosed && data?.respostasRapidasEquipe?.length > 0 && (
        <div className="gc-chat-quick-bar">
          <span className="gc-chat-quick-label mono">
            <FaBolt size={11} style={{ color: '#fbbf24' }} /> Rápidas:
          </span>
          {data.respostasRapidasEquipe.map((rr) => (
            <button
              key={rr.id}
              type="button"
              className="gc-chat-quick-chip"
              onClick={() => setText(rr.texto)}
              title={rr.texto}
            >
              {rr.titulo}
            </button>
          ))}
        </div>
      )}

      {/* Caixa de digitação + anexo OU faixa de conversa encerrada */}
      {isClosed ? (
        <div className="gc-chat-closed-footer">
          <div className="gc-chat-closed-info">
            <FaLock size={14} style={{ color: '#a1a1aa', flexShrink: 0 }} />
            <div>
              <strong>Atendimento encerrado</strong>
              <span>
                {isStaffView
                  ? 'Esta conversa foi finalizada. Reabra se precisar enviar uma nova mensagem ao cliente.'
                  : 'Este atendimento foi finalizado pela equipe GuinaCar. Precisa de mais ajuda?'}
              </span>
            </div>
          </div>
          <div className="gc-chat-closed-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={togglingStatus}
              onClick={isStaffView ? handleToggleClosed : handleReopenByClient}
            >
              <FaRedo size={11} /> {togglingStatus ? 'Reabrindo...' : 'Reabrir conversa'}
            </button>
            {!isStaffView && onStartNew && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onStartNew}
              >
                Novo atendimento
              </button>
            )}
          </div>
        </div>
      ) : (
        <form className="gc-chat-composer" onSubmit={handleSubmit}>
        {anexoUrl && (
          <div className="gc-chat-attach-preview">
            <img src={resolveAvatarUrl(anexoUrl)} alt="Prévia do anexo" />
            <span style={{ flex: 1 }}>Foto pronta para envio</span>
            <button
              type="button"
              className="gc-chat-icon-btn"
              onClick={() => setAnexoUrl('')}
              title="Remover anexo"
            >
              <FaTimes size={12} />
            </button>
          </div>
        )}

        <div className="gc-chat-composer-row">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            style={{ display: 'none' }}
            onChange={(e) => handleUploadImage(e.target.files?.[0])}
          />
          <button
            type="button"
            className="gc-chat-icon-btn"
            style={{ width: 42, height: 42 }}
            onClick={() => fileRef.current?.click()}
            disabled={uploadingImg || sending}
            title="Enviar uma foto no chat"
          >
            <FaCamera size={15} />
          </button>

          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSubmit(e)
              }
            }}
            placeholder={
              isStaffView
                ? 'Escreva sua resposta...'
                : 'Escreva sua mensagem...'
            }
            disabled={sending}
          />

          <button
            type="submit"
            className={`gc-chat-send-btn ${isOficina ? 'is-oficina' : ''}`}
            disabled={sending || uploadingImg || (!text.trim() && !anexoUrl)}
          >
            <FaPaperPlane size={13} />
            <span>{sending ? '...' : 'Enviar'}</span>
          </button>
        </div>
      </form>
      )}

      {/* Lightbox simples de imagem do chat */}
      {lightboxImg && (
        <div
          className="gc-chat-modal-backdrop"
          style={{ justifyContent: 'center', alignItems: 'center', zIndex: 1400 }}
          onClick={() => setLightboxImg('')}
        >
          <img
            src={lightboxImg}
            alt="Foto ampliada"
            style={{ maxWidth: '92vw', maxHeight: '88vh', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.8)' }}
          />
        </div>
      )}
    </div>
  )
}
