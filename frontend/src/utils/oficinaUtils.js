import toast from 'react-hot-toast'
import { formatCurrency } from './formatCurrency'

export const CAR_COLORS = [
  { key: 'PRATA', label: 'Prata', hex: '#cbd5e1', shade: '#64748b' },
  { key: 'BRANCO', label: 'Branco', hex: '#f8fafc', shade: '#cbd5e1' },
  { key: 'PRETO', label: 'Preto', hex: '#27272a', shade: '#09090b' },
  { key: 'CINZA', label: 'Cinza / Grafite', hex: '#71717a', shade: '#3f3f46' },
  { key: 'VERMELHO', label: 'Vermelho', hex: '#dc2626', shade: '#7f1d1d' },
  { key: 'AZUL', label: 'Azul', hex: '#2563eb', shade: '#1e3a8a' },
  { key: 'VERDE', label: 'Verde', hex: '#16a34a', shade: '#14532d' },
  { key: 'AMARELO', label: 'Amarelo', hex: '#eab308', shade: '#854d0e' },
  { key: 'BEGE', label: 'Bege / Champagne', hex: '#d6c3a5', shade: '#8c7758' },
  { key: 'VINHO', label: 'Vinho / Bordô', hex: '#881337', shade: '#4c0519' },
  { key: 'LARANJA', label: 'Laranja', hex: '#ea580c', shade: '#9a3412' },
]

export const CARROCERIAS = [
  { key: 'HATCH', label: 'Hatch' },
  { key: 'SEDAN', label: 'Sedan' },
  { key: 'SUV', label: 'SUV / Crossover' },
  { key: 'PICAPE', label: 'Picape / Caminhonete' },
  { key: 'VAN', label: 'Van / Furgão' },
  { key: 'ESPORTIVO', label: 'Esportivo / Cupê' },
  { key: 'UTILITARIO', label: 'Utilitário' },
]

export const OS_STATUS_META = {
  ORCAMENTO: { label: 'Orçamento', cls: 'admin-badge-gray', color: '#a1a1aa' },
  AGUARDANDO_APROVACAO: { label: 'Aguard. Aprovação', cls: 'admin-badge-amber', color: '#f59e0b' },
  APROVADA: { label: 'Aprovado', cls: 'admin-badge-blue', color: '#3b82f6' },
  EM_EXECUCAO: { label: 'Em Serviço no Box', cls: 'admin-badge-amber', color: '#fb923c' },
  AGUARDANDO_PECA: { label: 'Aguard. Peça', cls: 'admin-badge-red', color: '#f87171' },
  PRONTO_RETIRADA: { label: 'Pronto p/ Retirar', cls: 'admin-badge-green', color: '#4ade80' },
  CONCLUIDA: { label: 'Pago & Entregue', cls: 'admin-badge-green', color: '#22c55e' },
  CANCELADA: { label: 'Cancelada', cls: 'admin-badge-red', color: '#ef4444' },
}

/**
 * Linha do tempo unificada de 5 etapas (visível para Admin, Mecânico e Cliente):
 * 1. Orçamento -> 2. Aprovado -> 3. Em Serviço -> 4. Pronto p/ Retirar (libera pagamento) -> 5. Pago & Entregue
 */
export const SERVICE_TIMELINE_STAGES = [
  {
    rank: 0,
    num: 1,
    statusKey: 'ORCAMENTO',
    label: 'Orçamento',
    hint: 'Diagnóstico e valores',
  },
  {
    rank: 1,
    num: 2,
    statusKey: 'APROVADA',
    label: 'Aprovado',
    hint: 'Peças reservadas',
  },
  {
    rank: 2,
    num: 3,
    statusKey: 'EM_EXECUCAO',
    label: 'Em Serviço',
    hint: 'Mecânico no box',
  },
  {
    rank: 3,
    num: 4,
    statusKey: 'PRONTO_RETIRADA',
    label: 'Pronto p/ Retirar',
    hint: 'Libera o pagamento',
  },
  {
    rank: 4,
    num: 5,
    statusKey: 'CONCLUIDA',
    label: 'Pago & Entregue',
    hint: 'Concluído após pagar',
    lockedManual: true,
  },
]

export function getServiceStageInfo(status = 'ORCAMENTO', statusPagamento = 'PENDENTE') {
  const isPaid = statusPagamento === 'PAGO' || status === 'CONCLUIDA'
  if (status === 'CANCELADA') {
    return {
      rank: -1,
      stageNum: 0,
      totalStages: 5,
      canPay: false,
      isFinishedReady: false,
      isPaid: false,
      isCanceled: true,
      badgeLabel: 'Cancelada',
      staffHint: 'Esta Ordem de Serviço foi cancelada e eventuais peças já voltaram ao estoque.',
      clientTitle: 'Ordem de Serviço cancelada',
      clientHint: 'Esta Ordem de Serviço foi encerrada sem execução. Em caso de dúvidas, fale com nossa oficina.',
      nextAction: null,
    }
  }

  if (isPaid) {
    return {
      rank: 4,
      stageNum: 5,
      totalStages: 5,
      canPay: false,
      isFinishedReady: true,
      isPaid: true,
      isCanceled: false,
      badgeLabel: 'Pago & Entregue',
      staffHint: 'Serviço finalizado, pagamento registrado e veículo entregue ao cliente.',
      clientTitle: 'Veículo entregue e serviço concluído!',
      clientHint: 'Seu pagamento foi confirmado e o serviço está dentro do prazo de garantia GuinaCar.',
      nextAction: null,
    }
  }

  switch (status) {
    case 'ORCAMENTO':
      return {
        rank: 0,
        stageNum: 1,
        totalStages: 5,
        canPay: false,
        isFinishedReady: false,
        isPaid: false,
        isCanceled: false,
        badgeLabel: '1/5 · Orçamento',
        staffHint: 'Monte o diagnóstico, peças e serviços. Ainda não baixa peças do estoque nem libera pagamento.',
        clientTitle: 'Seu veículo está em fase de orçamento',
        clientHint: 'Confira abaixo os itens e valores levantados pela oficina. Você pode aprovar pelo celular em 1 clique!',
        nextAction: { nextStatus: 'APROVADA', label: 'Aprovar Orçamento', shortLabel: 'Aprovar' },
      }
    case 'AGUARDANDO_APROVACAO':
      return {
        rank: 0,
        stageNum: 1,
        totalStages: 5,
        canPay: false,
        isFinishedReady: false,
        isPaid: false,
        isCanceled: false,
        badgeLabel: '1/5 · Aguard. Aprovação',
        staffHint: 'Orçamento enviado ao cliente. Assim que ele autorizar, avance para Aprovado.',
        clientTitle: 'Aguardando a sua aprovação para iniciar o serviço',
        clientHint: 'Revise o laudo, as fotos e o valor total abaixo e toque no botão verde para autorizar o serviço.',
        nextAction: { nextStatus: 'APROVADA', label: 'Marcar como Aprovado', shortLabel: 'Aprovar' },
      }
    case 'APROVADA':
      return {
        rank: 1,
        stageNum: 2,
        totalStages: 5,
        canPay: false,
        isFinishedReady: false,
        isPaid: false,
        isCanceled: false,
        badgeLabel: '2/5 · Aprovado',
        staffHint: 'Orçamento autorizado e peças reservadas! Quando o mecânico começar a mexer no carro, avance para Em Serviço.',
        clientTitle: 'Orçamento aprovado! Preparando início no box',
        clientHint: 'Suas peças já estão separadas e nosso mecânico iniciará o serviço em seguida.',
        nextAction: { nextStatus: 'EM_EXECUCAO', label: 'Iniciar Serviço no Box', shortLabel: 'Iniciar no Box' },
      }
    case 'AGUARDANDO_PECA':
      return {
        rank: 2,
        stageNum: 3,
        totalStages: 5,
        canPay: false,
        isFinishedReady: false,
        isPaid: false,
        isCanceled: false,
        badgeLabel: '3/5 · Aguard. Peça',
        staffHint: 'Carro em atendimento aguardando chegada de peça. O pagamento permanece bloqueado até o término do serviço.',
        clientTitle: 'Em atendimento — aguardando chegada de peça',
        clientHint: 'Seu veículo está sob nossos cuidados aguardando a entrega de componente específico para concluir a montagem.',
        nextAction: { nextStatus: 'PRONTO_RETIRADA', label: 'Serviço Terminado (Pronto p/ Retirar)', shortLabel: 'Marcar Pronto' },
      }
    case 'EM_EXECUCAO':
      return {
        rank: 2,
        stageNum: 3,
        totalStages: 5,
        canPay: false,
        isFinishedReady: false,
        isPaid: false,
        isCanceled: false,
        badgeLabel: '3/5 · Em Serviço no Box',
        staffHint: 'Mecânico executando o serviço. Assim que terminar e revisar o carro, clique em Pronto p/ Retirar para liberar o pagamento.',
        clientTitle: 'Nosso mecânico está trabalhando no seu veículo',
        clientHint: 'O serviço está em execução no box neste momento. Avisaremos assim que estiver pronto para retirada!',
        nextAction: { nextStatus: 'PRONTO_RETIRADA', label: 'Serviço Terminado (Pronto p/ Retirar)', shortLabel: 'Marcar Pronto' },
      }
    case 'PRONTO_RETIRADA':
    default:
      return {
        rank: 3,
        stageNum: 4,
        totalStages: 5,
        canPay: true,
        isFinishedReady: true,
        isPaid: false,
        isCanceled: false,
        badgeLabel: statusPagamento === 'ENVIADO_PDV' ? '4/5 · Pronto (No Caixa)' : '4/5 · Pronto p/ Retirar',
        staffHint:
          statusPagamento === 'ENVIADO_PDV'
            ? 'Serviço finalizado! Esta OS já foi enviada para a fila do Caixa PDV aguardando o pagamento do cliente.'
            : 'Serviço terminado! O pagamento já está liberado (aqui na Oficina ou no Caixa PDV).',
        clientTitle: 'Tudo pronto! Seu veículo já pode ser retirado',
        clientHint: 'O serviço foi finalizado e revisado pela equipe GuinaCar. Você já pode vir buscar o veículo e realizar o pagamento na loja.',
        nextAction: null,
      }
  }
}

export const PAGAMENTO_OS_META = {
  PENDENTE: { label: 'Pagamento Pendente', cls: 'admin-badge-amber' },
  ENVIADO_PDV: { label: 'Aguardando no PDV', cls: 'admin-badge-blue' },
  PAGO: { label: 'Pago', cls: 'admin-badge-green' },
}

export const SERVICO_CATEGORIAS = [
  { key: 'REVISAO', label: 'Revisão & Óleo' },
  { key: 'FREIOS', label: 'Freios' },
  { key: 'SUSPENSAO', label: 'Suspensão' },
  { key: 'MOTOR', label: 'Motor & Injeção' },
  { key: 'ALINHAMENTO', label: 'Alinhamento & Pneus' },
  { key: 'ELETRICA', label: 'Elétrica & Ignição' },
  { key: 'DIAGNOSTICO', label: 'Diagnóstico / Scanner' },
  { key: 'TRANSMISSAO', label: 'Câmbio & Embreagem' },
  { key: 'AR_CONDICIONADO', label: 'Ar-Condicionado' },
  { key: 'OUTROS', label: 'Outros Serviços' },
]

export const ETAPAS_FOTO = [
  { key: 'ENTRADA', label: 'Entrada / Checklist' },
  { key: 'DIAGNOSTICO', label: 'Diagnóstico / Avaria' },
  { key: 'EXECUCAO', label: 'Durante o Serviço' },
  { key: 'ENTREGA', label: 'Finalizado / Entrega' },
]

export const NIVEIS_COMBUSTIVEL = ['RESERVA', '1/4', '1/2', '3/4', 'CHEIO']

export const BOXES_OFICINA = [
  'Box 1',
  'Box 2',
  'Box 3',
  'Elevador 1',
  'Elevador 2',
  'Alinhamento / Rampas',
  'Diagnóstico / Scanner',
  'Pátio Externo',
]

export const PERTENCES_ENTRADA = [
  { key: 'CHAVE_RESERVA', label: 'Chave Reserva' },
  { key: 'DOCUMENTO', label: 'Documento (CRLV)' },
  { key: 'ESTEPE', label: 'Estepe' },
  { key: 'MACACO', label: 'Macaco / Chave de Roda' },
  { key: 'TAPETES', label: 'Tapetes' },
  { key: 'MULTIMIDIA', label: 'Som / Multimídia' },
  { key: 'MANUAL', label: 'Manual do Veículo' },
  { key: 'SEM_AVARIAS', label: 'Sem Avarias Visíveis' },
]

/**
 * Inspeção Multipontos "Semáforo" (inspirada em High Torque / Kaizen / Frison):
 * OK (Verde) | ATENCAO (Amarelo) | CRITICO (Vermelho)
 */
export const SEMAFORO_ITENS = [
  { key: 'freios_diant', grupo: 'Freios & Pneus', label: 'Pastilhas e Discos Dianteiros' },
  { key: 'freios_tras', grupo: 'Freios & Pneus', label: 'Freios Traseiros / Lonas' },
  { key: 'fluido_freio', grupo: 'Freios & Pneus', label: 'Fluido de Freio (Umidade/Nível)' },
  { key: 'pneus_rodas', grupo: 'Freios & Pneus', label: 'Pneus, Desgaste e Calibragem' },
  { key: 'oleo_motor', grupo: 'Motor & Fluidos', label: 'Óleo do Motor e Filtro' },
  { key: 'arrefecimento', grupo: 'Motor & Fluidos', label: 'Sistema de Arrefecimento / Aditivo' },
  { key: 'correias', grupo: 'Motor & Fluidos', label: 'Correias (Dentada / Acessórios)' },
  { key: 'vazamentos', grupo: 'Motor & Fluidos', label: 'Vazamentos (Motor / Câmbio)' },
  { key: 'amortecedores', grupo: 'Suspensão & Direção', label: 'Amortecedores e Molas' },
  { key: 'buchas_pivos', grupo: 'Suspensão & Direção', label: 'Buchas, Pivôs e Terminais' },
  { key: 'direcao', grupo: 'Suspensão & Direção', label: 'Direção e Alinhamento' },
  { key: 'embreagem_cambio', grupo: 'Suspensão & Direção', label: 'Câmbio e Embreagem' },
  { key: 'bateria_alternador', grupo: 'Elétrica & Segurança', label: 'Bateria e Alternador' },
  { key: 'iluminacao', grupo: 'Elétrica & Segurança', label: 'Faróis, Setas e Lanternas' },
  { key: 'palhetas_vidros', grupo: 'Elétrica & Segurança', label: 'Palhetas e Limpadores' },
  { key: 'ar_condicionado', grupo: 'Elétrica & Segurança', label: 'Ar-Condicionado e Filtro Cabine' },
]

export const COMBOS_REVISAO_RAPIDOS = [
  {
    id: 'oleo',
    label: 'Troca de Óleo & Filtros',
    servicos: [{ descricao: 'Mão de Obra — Troca de Óleo do Motor + Filtros', valorUnitario: 90 }],
  },
  {
    id: 'freios',
    label: 'Revisão de Freios',
    servicos: [
      { descricao: 'Troca de Pastilhas de Freio + Limpeza de Pinças', valorUnitario: 160 },
      { descricao: 'Sangria e Troca de Fluido de Freio DOT4', valorUnitario: 95 },
    ],
  },
  {
    id: 'revisao_completa',
    label: 'Revisão Preventiva Completa',
    servicos: [
      { descricao: 'Revisão Preventiva Multipontos (Óleo, Filtros, Freios e Suspensão)', valorUnitario: 280 },
      { descricao: 'Diagnóstico Eletrônico via Scanner OBD-II', valorUnitario: 110 },
    ],
  },
  {
    id: 'alinhamento',
    label: 'Alinhamento + Balanceamento',
    servicos: [{ descricao: 'Alinhamento de Direção + Balanceamento das 4 Rodas', valorUnitario: 140 }],
  },
  {
    id: 'scanner',
    label: 'Diagnóstico Scanner',
    servicos: [{ descricao: 'Diagnóstico Eletrônico Computadorizado (Scanner OBD-II)', valorUnitario: 120 }],
  },
]

export function createEmptyChecklist() {
  return {
    pertences: [],
    avariasEntrada: '',
    semaforo: {}, // { [key]: { status: 'OK'|'ATENCAO'|'CRITICO', nota: '' } }
  }
}

export function parseChecklistJson(raw) {
  if (!raw) return createEmptyChecklist()
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return {
      pertences: Array.isArray(parsed?.pertences) ? parsed.pertences : [],
      avariasEntrada: typeof parsed?.avariasEntrada === 'string' ? parsed.avariasEntrada : '',
      semaforo: parsed?.semaforo && typeof parsed.semaforo === 'object' ? parsed.semaforo : {},
    }
  } catch {
    return createEmptyChecklist()
  }
}

export function countSemaforo(rawOrObj) {
  const ck = typeof rawOrObj === 'string' || !rawOrObj ? parseChecklistJson(rawOrObj) : rawOrObj
  let ok = 0
  let atencao = 0
  let critico = 0
  Object.values(ck?.semaforo || {}).forEach((v) => {
    const st = typeof v === 'string' ? v : v?.status
    if (st === 'OK') ok++
    else if (st === 'ATENCAO') atencao++
    else if (st === 'CRITICO') critico++
  })
  return { ok, atencao, critico, total: ok + atencao + critico }
}

export function buildPublicOsUrl(tokenPublico) {
  if (!tokenPublico) return ''
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://guinacarautomotive.vercel.app'
  return `${origin}/os/${tokenPublico}`
}

export function fmtDateOnly(iso) {
  if (!iso) return '—'
  const str = String(iso).slice(0, 10)
  const parts = str.split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  return str
}

export function buildRecallWhatsAppUrl(rev) {
  if (!rev) return '#'
  const digits = String(rev.clienteTelefone || '').replace(/\D/g, '')
  const phone = digits.length >= 10 ? (digits.startsWith('55') ? digits : `55${digits}`) : ''
  const firstName = String(rev.clienteNome || 'Cliente').split(' ')[0]
  const placa = formatPlaca(rev.placa || '')
  const kmText = rev.proximaRevisaoKm ? ` (ou ${Number(rev.proximaRevisaoKm).toLocaleString('pt-BR')} km)` : ''
  const msg = [
    `Olá, *${firstName}*! Tudo bem? Aqui é da *GuinaCar Centro Automotivo* 🚗🔧`,
    '',
    `Estamos passando para lembrar da *revisão preventiva* do seu *${rev.montadora} ${rev.modelo}* (Placa *${placa}*), prevista para *${fmtDateOnly(rev.proximaRevisaoData)}*${kmText}.`,
    '',
    'Manter óleo, filtros e freios em dia evita gastos inesperados e garante sua segurança na estrada.',
    'Quer que a gente reserve um horário no box pra você esta semana?',
  ].join('\n')
  const encoded = encodeURIComponent(msg)
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}

export function getCarColor(corKey = 'PRATA') {
  const norm = String(corKey || 'PRATA').trim().toUpperCase()
  return CAR_COLORS.find((c) => c.key === norm) || CAR_COLORS[0]
}

export function formatPlaca(placa = '') {
  const clean = String(placa).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 7)
  if (clean.length === 7) return `${clean.slice(0, 3)}-${clean.slice(3)}`
  return clean
}

export function formatDocCliente(cpf, cnpj) {
  const rawCnpj = String(cnpj || '').replace(/\D/g, '')
  if (rawCnpj.length === 14) {
    return rawCnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
  }
  const rawCpf = String(cpf || '').replace(/\D/g, '')
  if (rawCpf.length === 14) {
    return rawCpf.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
  }
  if (rawCpf.length === 11) {
    return rawCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  }
  return cnpj || cpf || ''
}

export function maskDocInput(val = '', tipoPessoa = 'PF') {
  const max = tipoPessoa === 'PJ' ? 14 : 11
  const d = String(val || '').replace(/\D/g, '').slice(0, max)
  if (tipoPessoa === 'PJ') {
    if (d.length <= 2) return d
    if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`
    if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`
    if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
  }
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

export function inferirCarroceria(modelo = '') {
  const m = String(modelo || '').toLowerCase()
  if (!m) return 'HATCH'
  if (/hilux|strada|toro|s10|ranger|amarok|saveiro|montana|oroch|frontier|l200|ram|maverick|courier/.test(m)) return 'PICAPE'
  if (/fiorino|doblo|ducato|master|kangoo|sprinter|boxer|expert|partner|berlingo|jumper|jumpy|transit|kombi|bongo/.test(m)) return 'VAN'
  if (/camaro|911|boxster|cayman|\btt\b|z4|\bm3\b|rs3/.test(m)) return 'ESPORTIVO'
  if (/tracker|compass|renegade|commander|creta|t-cross|nivus|taos|tiguan|hr-v|cr-v|wr-v|zr-v|kicks|duster|captur|kardian|pulse|fastback|ecosport|territory|bronco|corolla cross|sw4|rav4|tucson|ix35|santa fe|2008|3008|aircross|cactus|basalt|pajero|outlander|asx|eclipse|sportage|sorento|seltos|x1|x2|x3|x4|x5|x6|gla|glb|glc|gle|q3|q5|q7|q8|cayenne|macan|tiggo|song|yuan|xc40|xc60|xc90|ex30|evoque|discovery|defender|velar|jimny|vitara|s-cross|trailblazer|equinox|spin|wrangler|cherokee/.test(m)) return 'SUV'
  if (/civic|corolla|city|accord|prisma|onix plus|cobalt|cruze|vectra|virtus|voyage|jetta|passat|santana|siena|cronos|linea|sedan|fusion|hb20s|elantra|azera|logan|fluence|versa|sentra|408|lounge|pallas|lancer|cerato|série 3|série 5|classe c|classe e|cla|\ba4\b|\ba6\b|panamera|taycan|arrizo|seal|king|s60|camry|prius|classic/.test(m)) return 'SEDAN'
  return 'HATCH'
}

export function fmtDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function openPrintPopup(html, width = 880, height = 760) {
  const win = window.open('', '_blank', `width=${width},height=${height}`)
  if (!win) {
    toast.error('Permita pop-ups no navegador para imprimir a Ordem de Serviço.')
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

export function printOrdemServicoA4(os) {
  if (!os) return
  const pecas = (os.itens || []).filter((i) => i.tipo !== 'SERVICO')
  const servicos = (os.itens || []).filter((i) => i.tipo === 'SERVICO')
  const isOrcamento = os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO'
  const docTitle = isOrcamento ? 'ORÇAMENTO DE SERVIÇOS AUTOMOTIVOS' : 'ORDEM DE SERVIÇO — CENTRO AUTOMOTIVO'

  const renderRows = (list) =>
    list.length === 0
      ? '<tr><td colspan="5" style="text-align:center;color:#666;padding:10px;">Nenhum item lançado nesta seção.</td></tr>'
      : list
          .map(
            (it, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <strong>${escapeHtml(it.descricao)}</strong>
          ${it.codigoReferencia ? `<div class="muted">Ref.: ${escapeHtml(it.codigoReferencia)}</div>` : ''}
          ${it.observacao ? `<div class="muted">${escapeHtml(it.observacao)}</div>` : ''}
        </td>
        <td class="right">${Number(it.quantidade || 1)}</td>
        <td class="right">${formatCurrency(Number(it.valorUnitario || 0))}</td>
        <td class="right bold">${formatCurrency(Number(it.valorTotal || 0))}</td>
      </tr>`
          )
          .join('')

  const checklist = parseChecklistJson(os.checklistJson)
  const semaforoEntries = SEMAFORO_ITENS
    .map((item) => {
      const val = checklist.semaforo?.[item.key]
      const status = typeof val === 'string' ? val : val?.status
      const nota = typeof val === 'object' ? val?.nota : ''
      return status ? { ...item, status, nota } : null
    })
    .filter(Boolean)

  const semaforoHtml =
    semaforoEntries.length > 0
      ? `<div class="section">
          <h3>LAUDO DE INSPEÇÃO MULTIPONTOS — SEMÁFORO (${semaforoEntries.length} itens)</h3>
          <table>
            <thead><tr><th>Item Inspecionado</th><th>Grupo</th><th style="width:120px">Avaliação</th><th>Observação Técnica</th></tr></thead>
            <tbody>
              ${semaforoEntries
                .map((s) => {
                  const badgeStyle =
                    s.status === 'CRITICO'
                      ? 'background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;'
                      : s.status === 'ATENCAO'
                        ? 'background:#fef3c7;color:#92400e;border:1px solid #fcd34d;'
                        : 'background:#dcfce7;color:#166534;border:1px solid #86efac;'
                  const statusLabel = s.status === 'CRITICO' ? 'CRÍTICO' : s.status === 'ATENCAO' ? 'ATENÇÃO' : 'OK'
                  return `<tr>
                    <td><strong>${escapeHtml(s.label)}</strong></td>
                    <td class="muted">${escapeHtml(s.grupo)}</td>
                    <td><span style="display:inline-block;padding:2px 8px;border-radius:4px;font-weight:700;font-size:10px;${badgeStyle}">${statusLabel}</span></td>
                    <td>${escapeHtml(s.nota || '—')}</td>
                  </tr>`
                })
                .join('')}
            </tbody>
          </table>
        </div>`
      : ''

  const pertencesLabels = PERTENCES_ENTRADA
    .filter((p) => checklist.pertences.includes(p.key))
    .map((p) => p.label)
  const checklistEntradaHtml =
    pertencesLabels.length > 0 || checklist.avariasEntrada
      ? `<div class="box" style="margin-bottom:14px;">
          <h3>Checklist de Entrada (Pertences &amp; Avarias)</h3>
          ${pertencesLabels.length > 0 ? `<div class="row-kv"><strong>Conferido na entrada:</strong> ${escapeHtml(pertencesLabels.join(' · '))}</div>` : ''}
          ${checklist.avariasEntrada ? `<div class="row-kv"><strong>Avarias / Observações na recepção:</strong> ${escapeHtml(checklist.avariasEntrada)}</div>` : ''}
        </div>`
      : ''

  const fotosHtml =
    (os.fotos || []).length > 0
      ? `<div class="section">
          <h3>REGISTRO FOTOGRÁFICO (${os.fotos.length})</h3>
          <div class="photo-grid">
            ${os.fotos
              .slice(0, 6)
              .map(
                (f) => `<div class="photo-card">
                  <img src="${escapeHtml(f.url)}" alt="Foto OS" />
                  <div class="photo-cap"><strong>${escapeHtml(f.etapa)}</strong>${f.legenda ? ` · ${escapeHtml(f.legenda)}` : ''}</div>
                </div>`
              )
              .join('')}
          </div>
        </div>`
      : ''

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(os.numeroOs)} — GuinaCar Centro Automotivo</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 12px; line-height: 1.45; margin: 0; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #e0122a; padding-bottom: 12px; margin-bottom: 14px; }
    .brand h1 { margin: 0; font-size: 20px; letter-spacing: 0.6px; }
    .brand .sub { color: #555; font-size: 11px; }
    .doc-box { text-align: right; }
    .doc-box .num { font-size: 18px; font-weight: 700; color: #e0122a; }
    .doc-box .tag { display: inline-block; background: #111; color: #fff; padding: 3px 8px; font-size: 10px; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 4px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
    .box { border: 1px solid #d4d4d8; border-radius: 6px; padding: 10px 12px; background: #fafafa; }
    .box h3 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #e0122a; border-bottom: 1px solid #e4e4e7; padding-bottom: 4px; }
    .row-kv { margin: 2px 0; }
    .section { margin-bottom: 14px; }
    .section h3 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.6px; color: #111; background: #f4f4f5; padding: 6px 10px; border-left: 4px solid #e0122a; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    th, td { border-bottom: 1px solid #e4e4e7; padding: 7px 8px; text-align: left; vertical-align: top; }
    th { background: #18181b; color: #fff; font-size: 10.5px; text-transform: uppercase; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .muted { font-size: 10px; color: #666; }
    .totals { width: 320px; margin-left: auto; border: 1px solid #d4d4d8; border-radius: 6px; overflow: hidden; }
    .totals td { padding: 6px 10px; }
    .totals .grand { background: #18181b; color: #fff; font-size: 14px; font-weight: 700; }
    .photo-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .photo-card { border: 1px solid #d4d4d8; border-radius: 4px; overflow: hidden; }
    .photo-card img { width: 100%; height: 110px; object-fit: cover; display: block; }
    .photo-cap { padding: 4px 6px; font-size: 10px; background: #fafafa; }
    .signs { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 34px; text-align: center; }
    .sign-line { border-top: 1px solid #333; padding-top: 6px; font-size: 11px; }
    .foot { margin-top: 18px; padding-top: 8px; border-top: 1px dashed #ccc; font-size: 10px; color: #555; text-align: center; }
  </style>
</head>
<body>
  <div class="head">
    <div class="brand">
      <h1>GUINACAR CENTRO AUTOMOTIVO</h1>
      <div class="sub">Autopeças &amp; Oficina Mecânica Especializada</div>
      <div class="sub">CNPJ: 24.642.205/0001-39 · Rua Iguape, 7 - Jd. Maria Helena - Barueri/SP</div>
      <div class="sub">WhatsApp: (11) 99815-8461</div>
    </div>
    <div class="doc-box">
      <div class="tag">${escapeHtml(docTitle)}</div>
      <div class="num">${escapeHtml(os.numeroOs)}</div>
      <div class="muted">Abertura: ${escapeHtml(fmtDateTime(os.criadoEm))}</div>
      <div class="muted">Status: <strong>${escapeHtml(OS_STATUS_META[os.status]?.label || os.status)}</strong></div>
    </div>
  </div>

  <div class="grid2">
    <div class="box">
      <h3>Dados do Cliente</h3>
      <div class="row-kv"><strong>Nome:</strong> ${escapeHtml(os.clienteNome || '—')}</div>
      ${os.clienteRazaoSocial ? `<div class="row-kv"><strong>Razão Social:</strong> ${escapeHtml(os.clienteRazaoSocial)}</div>` : ''}
      <div class="row-kv"><strong>Telefone:</strong> ${escapeHtml(os.clienteTelefone || '—')}</div>
      ${os.clienteCnpj ? `<div class="row-kv"><strong>CNPJ:</strong> ${escapeHtml(formatDocCliente(null, os.clienteCnpj))}</div>` : os.clienteCpf ? `<div class="row-kv"><strong>CPF:</strong> ${escapeHtml(formatDocCliente(os.clienteCpf, null))}</div>` : ''}
      ${os.mecanicoNome ? `<div class="row-kv"><strong>Mecânico Responsável:</strong> ${escapeHtml(os.mecanicoNome)}</div>` : ''}
    </div>
    <div class="box">
      <h3>Dados do Veículo</h3>
      <div class="row-kv"><strong>Veículo:</strong> ${escapeHtml(os.veiculo?.montadora || '')} ${escapeHtml(os.veiculo?.modelo || '')} ${os.veiculo?.anoModelo ? `(${escapeHtml(os.veiculo.anoModelo)})` : ''}</div>
      <div class="row-kv"><strong>Placa:</strong> ${escapeHtml(formatPlaca(os.veiculo?.placa || ''))} · <strong>Cor:</strong> ${escapeHtml(os.veiculo?.cor || '—')}</div>
      <div class="row-kv"><strong>KM Entrada:</strong> ${Number(os.kmEntrada || 0).toLocaleString('pt-BR')} km · <strong>Combustível:</strong> ${escapeHtml(os.nivelCombustivel || '—')}</div>
      ${os.boxElevador ? `<div class="row-kv"><strong>Box / Elevador:</strong> ${escapeHtml(os.boxElevador)}</div>` : ''}
      ${os.veiculo?.motorizacao ? `<div class="row-kv"><strong>Motor:</strong> ${escapeHtml(os.veiculo.motorizacao)}</div>` : ''}
    </div>
  </div>

  ${checklistEntradaHtml}

  ${
    os.queixaCliente || os.diagnosticoTecnico
      ? `<div class="box" style="margin-bottom:14px;">
          <h3>Relato do Cliente &amp; Diagnóstico Técnico</h3>
          ${os.queixaCliente ? `<div class="row-kv"><strong>Queixa / Solicitação:</strong> ${escapeHtml(os.queixaCliente)}</div>` : ''}
          ${os.diagnosticoTecnico ? `<div class="row-kv"><strong>Diagnóstico / Parecer Técnico:</strong> ${escapeHtml(os.diagnosticoTecnico)}</div>` : ''}
        </div>`
      : ''
  }

  <div class="section">
    <h3>PEÇAS &amp; COMPONENTES (${pecas.length})</h3>
    <table>
      <thead><tr><th style="width:36px">#</th><th>Descrição da Peça</th><th class="right" style="width:60px">Qtd</th><th class="right" style="width:105px">Unitário</th><th class="right" style="width:110px">Total</th></tr></thead>
      <tbody>${renderRows(pecas)}</tbody>
    </table>
  </div>

  <div class="section">
    <h3>SERVIÇOS &amp; MÃO DE OBRA (${servicos.length})</h3>
    <table>
      <thead><tr><th style="width:36px">#</th><th>Serviço Realizado</th><th class="right" style="width:60px">Qtd</th><th class="right" style="width:105px">Unitário</th><th class="right" style="width:110px">Total</th></tr></thead>
      <tbody>${renderRows(servicos)}</tbody>
    </table>
  </div>

  <table class="totals">
    <tr><td>Subtotal Peças</td><td class="right">${formatCurrency(Number(os.subtotalPecas || 0))}</td></tr>
    <tr><td>Subtotal Mão de Obra</td><td class="right">${formatCurrency(Number(os.subtotalServicos || 0))}</td></tr>
    ${Number(os.desconto || 0) > 0 ? `<tr><td>Desconto</td><td class="right">- ${formatCurrency(Number(os.desconto))}</td></tr>` : ''}
    <tr class="grand"><td>TOTAL GERAL</td><td class="right">${formatCurrency(Number(os.total || 0))}</td></tr>
  </table>

  ${
    os.statusPagamento === 'PAGO'
      ? `<div style="margin-top:8px;text-align:right;font-size:11px;color:#15803d;"><strong>PAGO EM ${escapeHtml(fmtDateTime(os.pagoEm))}</strong> · ${escapeHtml(os.detalhesPagamento || os.formaPagamento || '')}</div>`
      : ''
  }

  ${
    os.aprovadoOnlinePor
      ? `<div style="margin-top:6px;text-align:right;font-size:11px;color:#1d4ed8;"><strong>APROVADO DIGITALMENTE POR ${escapeHtml(os.aprovadoOnlinePor)}</strong>${os.aprovadoEm ? ` em ${escapeHtml(fmtDateTime(os.aprovadoEm))}` : ''}</div>`
      : ''
  }

  ${
    os.proximaRevisaoData || os.proximaRevisaoKm
      ? `<div class="box" style="margin-top:14px;background:#fefce8;border-color:#fde047;">
          <h3 style="color:#92400e;">Próxima Revisão Preventiva Recomendada</h3>
          <div class="row-kv">
            ${os.proximaRevisaoData ? `<strong>Data prevista:</strong> ${escapeHtml(fmtDateOnly(os.proximaRevisaoData))}` : ''}
            ${os.proximaRevisaoData && os.proximaRevisaoKm ? ' · ' : ''}
            ${os.proximaRevisaoKm ? `<strong>Quilometragem:</strong> ${Number(os.proximaRevisaoKm).toLocaleString('pt-BR')} km` : ''}
          </div>
        </div>`
      : ''
  }

  ${semaforoHtml}

  ${fotosHtml}

  <div class="signs">
    <div class="sign-line"><strong>${escapeHtml(os.clienteNome || 'Cliente')}</strong><br/>De acordo com o orçamento / retirada do veículo</div>
    <div class="sign-line"><strong>GuinaCar Centro Automotivo</strong><br/>Responsável Técnico: ${escapeHtml(os.mecanicoNome || 'Oficina')}</div>
  </div>

  <div class="foot">
    Garantia de <strong>${Number(os.garantiaDias || 90)} dias</strong> sobre serviços executados e peças fornecidas pela GuinaCar, conforme Código de Defesa do Consumidor.
    ${isOrcamento ? ' Orçamento sujeito à disponibilidade de estoque.' : ''}
  </div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`

  openPrintPopup(html, 900, 780)
}

export function buildOsWhatsAppUrl(os) {
  if (!os) return '#'
  const digits = String(os.clienteTelefone || '').replace(/\D/g, '')
  const phone = digits.length >= 10 ? (digits.startsWith('55') ? digits : `55${digits}`) : ''
  const pecas = (os.itens || []).filter((i) => i.tipo !== 'SERVICO')
  const servicos = (os.itens || []).filter((i) => i.tipo === 'SERVICO')
  const titulo =
    os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO'
      ? `*GUINACAR CENTRO AUTOMOTIVO — Orçamento ${os.numeroOs}*`
      : `*GUINACAR CENTRO AUTOMOTIVO — Ordem de Serviço ${os.numeroOs}*`

  const semCount = countSemaforo(os.checklistJson)
  const publicLink = buildPublicOsUrl(os.tokenPublico)

  const lines = [
    titulo,
    `Cliente: ${os.clienteNome || 'Cliente'}`,
    `Veículo: ${os.veiculo?.montadora || os.montadora || ''} ${os.veiculo?.modelo || os.modelo || ''} · Placa *${formatPlaca(os.veiculo?.placa || os.placa || '')}*`,
    os.kmEntrada ? `KM: ${Number(os.kmEntrada).toLocaleString('pt-BR')} km` : '',
    os.mecanicoNome ? `Mecânico: ${os.mecanicoNome}` : '',
    semCount.total > 0
      ? `Inspeção Semáforo: 🟢 ${semCount.ok} OK · 🟡 ${semCount.atencao} Atenção · 🔴 ${semCount.critico} Crítico(s)`
      : '',
    '',
    ...(pecas.length > 0
      ? ['*Peças:*', ...pecas.map((p) => `• ${Number(p.quantidade)}x ${p.descricao} — ${formatCurrency(Number(p.valorTotal))}`), '']
      : []),
    ...(servicos.length > 0
      ? ['*Serviços / Mão de Obra:*', ...servicos.map((s) => `• ${s.descricao} — ${formatCurrency(Number(s.valorTotal))}`), '']
      : []),
    Number(os.desconto || 0) > 0 ? `Desconto: - ${formatCurrency(Number(os.desconto))}` : '',
    `*TOTAL: ${formatCurrency(Number(os.total || 0))}*`,
    `Garantia: ${Number(os.garantiaDias || 90)} dias`,
    '',
    publicLink
      ? (os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO'
          ? `📲 *Veja o laudo completo, fotos e aprove seu orçamento online em 1 clique:*\n${publicLink}`
          : `📲 *Acompanhe o serviço do seu carro, laudo e fotos ao vivo:*\n${publicLink}`)
      : (os.status === 'ORCAMENTO' || os.status === 'AGUARDANDO_APROVACAO'
          ? 'Podemos aprovar e iniciar o serviço no seu veículo?'
          : `Status atual: *${OS_STATUS_META[os.status]?.label || os.status}*`),
  ].filter((l) => l !== '')

  const text = encodeURIComponent(lines.join('\n'))
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`
}
