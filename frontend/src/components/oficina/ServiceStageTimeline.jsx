import {
  FaCheck,
  FaLock,
  FaArrowRight,
  FaPauseCircle,
  FaPlayCircle,
  FaPaperPlane,
  FaCheckCircle,
  FaClock,
  FaWrench,
} from 'react-icons/fa'
import {
  SERVICE_TIMELINE_STAGES,
  getServiceStageInfo,
  fmtDateTime,
} from '../../utils/oficinaUtils'

/**
 * Linha do Tempo Unificada das 5 Etapas do Serviço Automotivo:
 *  - mode="interactive": usada dentro da OS pelo Admin e pelo Mecânico (troca de etapa em 1 clique + botão de avanço)
 *  - mode="client": usada na página pública /os/:token pelo Cliente no celular (com horários reais e explicação clara)
 *  - mode="compact": barra de progresso de 5 blocos usada nos cartões do Pátio/Kanban e na lista de OS
 */
export default function ServiceStageTimeline({
  status = 'ORCAMENTO',
  statusPagamento = 'PENDENTE',
  mode = 'interactive',
  busy = false,
  disabled = false,
  timestamps = {},
  onChangeStatus,
  onGoToPayment,
}) {
  const info = getServiceStageInfo(status, statusPagamento)

  // ==================== MODO COMPACTO (PÁTIO, KANBAN E TABELA) ====================
  if (mode === 'compact') {
    if (info.isCanceled) {
      return (
        <div className="ofc-stage-compact is-canceled">
          <span className="ofc-stage-compact-label">OS Cancelada</span>
        </div>
      )
    }
    return (
      <div className="ofc-stage-compact" title={info.staffHint}>
        <div className="ofc-stage-compact-bars" aria-hidden="true">
          {SERVICE_TIMELINE_STAGES.map((st) => {
            const isDone = info.rank > st.rank || (info.isPaid && st.rank === 4)
            const isCurrent = info.rank === st.rank && !info.isPaid
            return (
              <span
                key={st.statusKey}
                className={`ofc-stage-compact-seg ${
                  isDone ? 'is-done' : isCurrent ? 'is-current' : ''
                } ${status === 'AGUARDANDO_PECA' && isCurrent ? 'is-paused' : ''}`}
              />
            )
          })}
        </div>
        <span className="ofc-stage-compact-label">{info.badgeLabel}</span>
      </div>
    )
  }

  // ==================== MODO CLIENTE (LINK PÚBLICO NO CELULAR) ====================
  if (mode === 'client') {
    if (info.isCanceled) {
      return (
        <div className="ofc-stage-banner is-canceled">
          <strong>{info.clientTitle}</strong>
          <p>{info.clientHint}</p>
        </div>
      )
    }

    const stageTimes = {
      0: timestamps.criadoEm,
      1: timestamps.aprovadoEm,
      2: timestamps.iniciadoEm,
      3: status === 'PRONTO_RETIRADA' || info.isPaid ? timestamps.atualizadoEm : null,
      4: timestamps.concluidoEm,
    }

    return (
      <div className="ofc-stage-client-wrap">
        <div className="ofc-stage-track-grid" role="list" aria-label="Etapas do serviço do seu veículo">
          {SERVICE_TIMELINE_STAGES.map((st) => {
            const isDone = info.rank > st.rank || (info.isPaid && st.rank === 4)
            const isCurrent = info.rank === st.rank && !info.isPaid
            const isWaitingPart = isCurrent && status === 'AGUARDANDO_PECA'
            const timeVal = stageTimes[st.rank]
            return (
              <div
                key={st.statusKey}
                role="listitem"
                className={`ofc-stage-node is-readonly ${
                  isDone ? 'is-done' : isCurrent ? 'is-current' : ''
                } ${isWaitingPart ? 'is-paused' : ''}`}
              >
                <div className="ofc-stage-node-top">
                  <span className="ofc-stage-dot">
                    {isDone ? <FaCheck size={11} /> : st.num}
                  </span>
                  <span className="ofc-stage-title">
                    {isWaitingPart
                      ? 'Aguard. Peça'
                      : isCurrent && status === 'AGUARDANDO_APROVACAO'
                        ? 'Aguard. Você'
                        : st.label}
                  </span>
                </div>
                <span className="ofc-stage-sub">
                  {timeVal && (isDone || isCurrent) ? fmtDateTime(timeVal) : st.hint}
                </span>
              </div>
            )
          })}
        </div>

        <div
          className={`ofc-stage-banner ${
            info.isPaid || info.isFinishedReady
              ? 'is-ready'
              : status === 'AGUARDANDO_PECA'
                ? 'is-paused'
                : 'is-progress'
          }`}
        >
          <div className="ofc-stage-banner-icon">
            {info.isPaid || info.isFinishedReady ? (
              <FaCheckCircle />
            ) : status === 'AGUARDANDO_PECA' ? (
              <FaClock />
            ) : (
              <FaWrench />
            )}
          </div>
          <div>
            <strong>{info.clientTitle}</strong>
            <p>{info.clientHint}</p>
          </div>
        </div>
      </div>
    )
  }

  // ==================== MODO INTERATIVO (ADMIN & MECÂNICO DENTRO DA OS) ====================
  if (info.isCanceled) {
    return (
      <div className="ofc-stage-panel is-canceled">
        <strong>Situação do Serviço: OS Cancelada</strong>
        <span>{info.staffHint}</span>
      </div>
    )
  }

  const canClickStages = !disabled && !busy && !info.isPaid && typeof onChangeStatus === 'function'

  const handleNodeClick = (st) => {
    if (st.lockedManual) {
      if (typeof onGoToPayment === 'function') {
        onGoToPayment()
      }
      return
    }
    if (!canClickStages) return
    if (status === st.statusKey) return
    onChangeStatus(st.statusKey)
  }

  return (
    <div className={`ofc-stage-panel ${info.isFinishedReady ? 'is-ready' : ''}`}>
      <div className="ofc-stage-panel-head">
        <div>
          <span className="ofc-stage-eyebrow">
            LINHA DO TEMPO DO VEÍCULO · CLIQUE EM UMA ETAPA PARA ATUALIZAR NA HORA
          </span>
          <div className="ofc-stage-current-line">
            <strong>Etapa atual: {info.badgeLabel}</strong>
            <span className="ofc-stage-hint-text">{info.staffHint}</span>
          </div>
        </div>

        {/* Ação principal de avanço em 1 clique */}
        <div className="ofc-stage-quick-actions">
          {!info.isPaid && info.nextAction && canClickStages && (
            <button
              type="button"
              className={`btn btn-sm ${
                info.nextAction.nextStatus === 'PRONTO_RETIRADA' ? 'ofc-btn-stage-ready' : 'ofc-btn-stage-next'
              }`}
              disabled={busy}
              onClick={() => onChangeStatus(info.nextAction.nextStatus)}
            >
              {busy ? 'Atualizando...' : info.nextAction.label} <FaArrowRight size={11} />
            </button>
          )}
          {!info.isPaid && info.isFinishedReady && typeof onGoToPayment === 'function' && (
            <button
              type="button"
              className="btn btn-sm ofc-btn-stage-ready"
              onClick={onGoToPayment}
            >
              <FaCheckCircle /> Pagamento Liberado · Receber / Entregar
            </button>
          )}
        </div>
      </div>

      {/* 5 nós clicáveis da linha do tempo */}
      <div className="ofc-stage-track-grid" role="group" aria-label="Linha do tempo da situação do serviço">
        {SERVICE_TIMELINE_STAGES.map((st) => {
          const isDone = info.rank > st.rank || (info.isPaid && st.rank === 4)
          const isCurrent = info.rank === st.rank && !info.isPaid
          const isWaitingPart = isCurrent && status === 'AGUARDANDO_PECA'
          const isWaitingApproval = isCurrent && status === 'AGUARDANDO_APROVACAO'
          const isInteractive = st.lockedManual ? Boolean(onGoToPayment && !info.isPaid) : canClickStages

          return (
            <button
              key={st.statusKey}
              type="button"
              disabled={!isInteractive}
              onClick={() => handleNodeClick(st)}
              title={
                st.lockedManual
                  ? info.canPay
                    ? 'Clique para ir ao pagamento e concluir a entrega'
                    : 'Concluído automaticamente após o serviço estar Pronto p/ Retirar e ser pago'
                  : `Mudar etapa para: ${st.label}`
              }
              className={`ofc-stage-node ${isDone ? 'is-done' : isCurrent ? 'is-current' : ''} ${
                isWaitingPart ? 'is-paused' : ''
              } ${st.lockedManual && !info.isPaid ? 'is-locked-pay' : ''}`}
            >
              <div className="ofc-stage-node-top">
                <span className="ofc-stage-dot">
                  {isDone ? (
                    <FaCheck size={11} />
                  ) : st.lockedManual && !info.canPay ? (
                    <FaLock size={10} />
                  ) : (
                    st.num
                  )}
                </span>
                <span className="ofc-stage-title">
                  {isWaitingPart
                    ? 'Aguard. Peça'
                    : isWaitingApproval
                      ? 'Aguard. Cliente'
                      : st.label}
                </span>
              </div>
              <span className="ofc-stage-sub">
                {st.lockedManual && !info.isPaid
                  ? info.canPay
                    ? 'Liberado p/ pagar →'
                    : 'Só após Pronto'
                  : st.hint}
              </span>
            </button>
          )
        })}
      </div>

      {/* Sub-ações rápidas contextuais (Aguardando aprovação na etapa 1; Pausar por falta de peça na etapa 3) */}
      {canClickStages && (info.rank === 0 || info.rank === 2) && (
        <div className="ofc-stage-subbar">
          {info.rank === 0 && (
            <button
              type="button"
              className={`admin-icon-btn ${status === 'AGUARDANDO_APROVACAO' ? 'is-sub-active' : ''}`}
              disabled={busy}
              onClick={() =>
                onChangeStatus(status === 'AGUARDANDO_APROVACAO' ? 'ORCAMENTO' : 'AGUARDANDO_APROVACAO')
              }
            >
              <FaPaperPlane size={11} />{' '}
              {status === 'AGUARDANDO_APROVACAO'
                ? 'Aguardando resposta do cliente (voltar p/ rascunho)'
                : 'Marcar como Enviado p/ Aprovação do Cliente'}
            </button>
          )}
          {info.rank === 2 && (
            <button
              type="button"
              className={`admin-icon-btn ${status === 'AGUARDANDO_PECA' ? 'is-sub-paused' : ''}`}
              disabled={busy}
              onClick={() =>
                onChangeStatus(status === 'AGUARDANDO_PECA' ? 'EM_EXECUCAO' : 'AGUARDANDO_PECA')
              }
            >
              {status === 'AGUARDANDO_PECA' ? (
                <>
                  <FaPlayCircle size={12} /> Peça chegou · Retomar Serviço no Box
                </>
              ) : (
                <>
                  <FaPauseCircle size={12} /> Pausar: Aguardando Chegada de Peça
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
