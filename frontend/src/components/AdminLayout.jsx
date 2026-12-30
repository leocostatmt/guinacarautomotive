import { useState, useEffect, useMemo } from 'react'
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { EASE_AUTO, SPRING_SNAPPY } from './MotionPrimitives'
import {
  FaChartLine,
  FaTruck,
  FaCubes,
  FaUsers,
  FaUserTie,
  FaFileInvoiceDollar,
  FaTags,
  FaStore,
  FaSignOutAlt,
  FaShieldAlt,
  FaCashRegister,
  FaClipboardList,
  FaIndustry,
  FaFileInvoice,
  FaChevronDown,
  FaChevronRight,
  FaSearch,
  FaTimes,
  FaPlus,
  FaWrench,
  FaCar,
  FaTools,
  FaClipboardCheck,
  FaCalendarCheck,
  FaComments,
  FaUserCircle,
  FaBars,
} from 'react-icons/fa'
import { useAuth } from '../context/AuthContext'
import LiveClock from './LiveClock'
import UserAvatar from './UserAvatar'
import { API_BASE_URL } from '../services/api'
import '../pages/admin/AdminPages.css'
import '../pages/oficina/OficinaPages.css'

const MENU_SECTIONS = [
  {
    id: 'operacao',
    title: 'Operação & Vendas',
    items: [
      {
        id: 'dashboard',
        to: '/admin',
        label: 'Dashboard',
        icon: FaChartLine,
        roles: ['ADMIN'],
        end: true,
      },
      {
        id: 'pdv',
        to: '/pdv',
        label: 'PDV de Balcão',
        icon: FaCashRegister,
        roles: ['ADMIN', 'FUNCIONARIO'],
        highlight: true,
      },
      {
        id: 'pdv-gestao',
        basePath: '/admin/pdv-auditoria',
        label: 'Resumo & Gestão PDV',
        icon: FaClipboardList,
        roles: ['ADMIN'],
        keywords: 'caixa reducao z turno operador consistencia auditoria cupom',
        children: [
          {
            label: 'Log de Vendas & Consistência',
            to: '/admin/pdv-auditoria?tab=CONSISTENCIA',
            match: { tab: 'CONSISTENCIA' },
            isDefault: true,
            keywords: 'rotina abertura reducao z consistencia turno',
          },
          {
            label: 'Resumo do Dia & Relatórios',
            to: '/admin/pdv-auditoria?tab=RESUMO',
            match: { tab: 'RESUMO' },
            keywords: 'pdv 1 pdv 2 faturamento horario pagamento',
          },
          {
            label: 'Relatório de Operadores',
            to: '/admin/pdv-auditoria?tab=OPERADORES',
            match: { tab: 'OPERADORES' },
            keywords: 'vendedor desempenho comissao',
          },
          {
            label: 'Histórico de Vendas',
            to: '/admin/pdv-auditoria?tab=VENDAS',
            match: { tab: 'VENDAS' },
            keywords: 'balcao cupom reimpressao',
          },
          {
            label: 'Sessões de Caixa',
            to: '/admin/pdv-auditoria?tab=CAIXAS',
            match: { tab: 'CAIXAS' },
            keywords: 'gaveta sangria suprimento diferenca fechamento',
          },
          {
            label: 'Logs de Auditoria',
            to: '/admin/pdv-auditoria?tab=AUDITORIA',
            match: { tab: 'AUDITORIA' },
            keywords: 'eventos seguranca descontos cancelamentos',
          },
        ],
      },
      {
        id: 'pedidos',
        basePath: '/admin/pedidos',
        label: 'Pedidos & Envios',
        icon: FaTruck,
        roles: ['ADMIN', 'FUNCIONARIO'],
        keywords: 'ecommerce entregas correios rastreio devolucao',
        children: [
          {
            label: 'Todos os Pedidos',
            to: '/admin/pedidos?tab=TODOS',
            match: { tab: 'TODOS', status: '' },
            isDefault: true,
            keywords: 'ecommerce lista pedidos',
          },
          {
            label: 'Fila de Envios do Dia',
            to: '/admin/pedidos?tab=ENVIOS',
            match: { tab: 'ENVIOS' },
            keywords: 'despacho etiqueta separacao',
          },
          {
            label: 'Devoluções Solicitadas',
            to: '/admin/pedidos?tab=DEVOLUCOES',
            match: { tab: 'DEVOLUCOES' },
            keywords: 'troca reembolso estorno',
          },
          {
            label: 'Aguardando Pagamento',
            to: '/admin/pedidos?tab=TODOS&status=AGUARDANDO_PAGAMENTO',
            match: { tab: 'TODOS', status: 'AGUARDANDO_PAGAMENTO' },
            keywords: 'pix boleto pendente',
          },
          {
            label: 'Pedidos Cancelados',
            to: '/admin/pedidos?tab=TODOS&status=CANCELADO',
            match: { tab: 'TODOS', status: 'CANCELADO' },
            keywords: 'cancelamento',
          },
        ],
      },
      {
        id: 'atendimento',
        basePath: '/admin/atendimento',
        label: 'Atendimento & Chat',
        icon: FaComments,
        roles: ['ADMIN', 'FUNCIONARIO'],
        badgeKey: 'chat',
        keywords: 'chat mensagens cliente atendimento automatico bot suporte duvidas',
        children: [
          {
            label: 'Mensagens (Inbox)',
            to: '/admin/atendimento?tab=INBOX',
            match: { tab: 'INBOX' },
            isDefault: true,
            keywords: 'conversas clientes responder pedidos oficina',
          },
          {
            label: 'Mensagens Automáticas',
            to: '/admin/atendimento?tab=CONFIG',
            match: { tab: 'CONFIG' },
            roles: ['ADMIN'],
            keywords: 'bot primeiro atendimento opcoes respostas rapidas configurar',
          },
        ],
      },
    ],
  },
  {
    id: 'catalogo',
    title: 'Catálogo & Comercial',
    items: [
      {
        id: 'produtos',
        basePath: '/admin/produtos',
        label: 'Produtos',
        icon: FaCubes,
        roles: ['ADMIN', 'FUNCIONARIO'],
        keywords: 'pecas estoque sku ean xml nfe ia markup',
        children: [
          {
            label: 'Catálogo Completo',
            to: '/admin/produtos?view=TODOS',
            match: { view: 'TODOS' },
            isDefault: true,
            keywords: 'todos pecas lista',
          },
          {
            label: 'Estoque Baixo (≤ 5)',
            to: '/admin/produtos?view=ESTOQUE_BAIXO',
            match: { view: 'ESTOQUE_BAIXO' },
            keywords: 'reposicao alerta zerado',
          },
          {
            label: 'Produtos Inativos',
            to: '/admin/produtos?view=INATIVOS',
            match: { view: 'INATIVOS' },
            keywords: 'desativados pausados',
          },
          {
            label: 'Importar XML NF-e',
            to: '/admin/produtos?acao=IMPORTAR_XML',
            match: { acao: 'IMPORTAR_XML' },
            isAction: true,
            keywords: 'nota entrada caixa unidade distribuidor',
          },
          {
            label: 'Novo Produto',
            to: '/admin/produtos?acao=NOVO',
            match: { acao: 'NOVO' },
            isAction: true,
            keywords: 'cadastrar peca ia',
          },
        ],
      },
      {
        id: 'fornecedores',
        basePath: '/admin/fornecedores',
        label: 'Fornecedores',
        icon: FaIndustry,
        roles: ['ADMIN'],
        keywords: 'distribuidoras cnpj compras representantes',
        children: [
          {
            label: 'Todos os Fornecedores',
            to: '/admin/fornecedores?status=TODOS',
            match: { status: 'TODOS' },
            isDefault: true,
            keywords: 'lista distribuidores',
          },
          {
            label: 'Fornecedores Ativos',
            to: '/admin/fornecedores?status=ATIVOS',
            match: { status: 'ATIVOS' },
            keywords: 'habilitados',
          },
          {
            label: 'Fornecedores Inativos',
            to: '/admin/fornecedores?status=INATIVOS',
            match: { status: 'INATIVOS' },
            keywords: 'bloqueados',
          },
          {
            label: 'Novo Fornecedor',
            to: '/admin/fornecedores?acao=NOVO',
            match: { acao: 'NOVO' },
            isAction: true,
            keywords: 'cadastrar distribuidor',
          },
        ],
      },
      {
        id: 'promocoes',
        basePath: '/admin/promocoes',
        label: 'Promoções & Cupons',
        icon: FaTags,
        roles: ['ADMIN'],
        keywords: 'desconto campanha oferta clube guinacar email',
        children: [
          {
            label: 'Promoções em Produtos',
            to: '/admin/promocoes?tab=PROMOCOES',
            match: { tab: 'PROMOCOES', clube: '' },
            isDefault: true,
            keywords: 'ofertas descontos',
          },
          {
            label: 'Clube GuinaCar',
            to: '/admin/promocoes?tab=PROMOCOES&clube=1',
            match: { tab: 'PROMOCOES', clube: '1' },
            keywords: 'clientes cadastrados email vip exclusivo',
          },
          {
            label: 'Cupons de Desconto',
            to: '/admin/promocoes?tab=CUPONS',
            match: { tab: 'CUPONS' },
            keywords: 'codigo voucher',
          },
          {
            label: 'Nova Promoção',
            to: '/admin/promocoes?tab=PROMOCOES&acao=NOVA_PROMO',
            match: { acao: 'NOVA_PROMO' },
            isAction: true,
            keywords: 'criar campanha',
          },
          {
            label: 'Novo Cupom',
            to: '/admin/promocoes?tab=CUPONS&acao=NOVO_CUPOM',
            match: { acao: 'NOVO_CUPOM' },
            isAction: true,
            keywords: 'criar codigo desconto',
          },
        ],
      },
    ],
  },
  {
    id: 'pessoas',
    title: 'Pessoas & Acesso',
    items: [
      {
        id: 'clientes',
        basePath: '/admin/clientes',
        label: 'Clientes',
        icon: FaUsers,
        roles: ['ADMIN'],
        keywords: 'compradores cpf cadastro clube',
        children: [
          {
            label: 'Todos os Clientes',
            to: '/admin/clientes?status=TODOS',
            match: { status: 'TODOS' },
            isDefault: true,
            keywords: 'base compradores',
          },
          {
            label: 'Clientes Ativos',
            to: '/admin/clientes?status=ATIVOS',
            match: { status: 'ATIVOS' },
          },
          {
            label: 'Clientes Inativos',
            to: '/admin/clientes?status=INATIVOS',
            match: { status: 'INATIVOS' },
          },
          {
            label: 'Novo Cliente',
            to: '/admin/clientes?acao=NOVO',
            match: { acao: 'NOVO' },
            isAction: true,
            keywords: 'cadastrar cliente',
          },
        ],
      },
      {
        id: 'funcionarios',
        basePath: '/admin/funcionarios',
        label: 'Funcionários',
        icon: FaUserTie,
        roles: ['ADMIN'],
        keywords: 'equipe operadores vendedores acessos permissoes',
        children: [
          {
            label: 'Equipe Completa',
            to: '/admin/funcionarios?status=TODOS',
            match: { status: 'TODOS' },
            isDefault: true,
            keywords: 'todos colaboradores',
          },
          {
            label: 'Equipe Ativa',
            to: '/admin/funcionarios?status=ATIVOS',
            match: { status: 'ATIVOS' },
          },
          {
            label: 'Equipe Inativa',
            to: '/admin/funcionarios?status=INATIVOS',
            match: { status: 'INATIVOS' },
          },
          {
            label: 'Novo Funcionário',
            to: '/admin/funcionarios?acao=NOVO',
            match: { acao: 'NOVO' },
            isAction: true,
            keywords: 'cadastrar operador vendedor',
          },
        ],
      },
    ],
  },
  {
    id: 'fiscal',
    title: 'Fiscal & Relatórios',
    items: [
      {
        id: 'notas-fiscais',
        basePath: '/admin/notas-fiscais',
        label: 'Notas Fiscais',
        icon: FaFileInvoice,
        roles: ['ADMIN', 'FUNCIONARIO'],
        keywords: 'nfce nfe sefaz danfe xml cupom fiscal rejeicao inutilizacao monitoramento ncm',
        children: [
          {
            label: 'Monitor em Tempo Real',
            to: '/admin/notas-fiscais?tab=MONITOR',
            match: { tab: 'MONITOR', modelo: '', status: '' },
            isDefault: true,
            keywords: 'todas emissao fiscal tempo real acompanhar',
          },
          {
            label: 'Tratar Rejeições',
            to: '/admin/notas-fiscais?tab=REJEICOES',
            match: { tab: 'REJEICOES' },
            keywords: 'erro rejeitada sefaz reemitir corrigir',
          },
          {
            label: 'Vendas sem Nota',
            to: '/admin/notas-fiscais?tab=PENDENTES',
            match: { tab: 'PENDENTES' },
            keywords: 'fila pendentes emitir balcao ecommerce',
          },
          {
            label: 'Cancelamentos & Inutilizações',
            to: '/admin/notas-fiscais?tab=INUTILIZACOES',
            match: { tab: 'INUTILIZACOES' },
            keywords: 'cancelada inutilizar faixa numeracao',
          },
          {
            label: 'Saúde Fiscal do Catálogo',
            to: '/admin/notas-fiscais?tab=CATALOGO',
            match: { tab: 'CATALOGO' },
            keywords: 'ncm cest cfop csosn auditoria cadastro produtos',
          },
          {
            label: 'NFC-e (PDV Balcão)',
            to: '/admin/notas-fiscais?tab=MONITOR&modelo=NFCE',
            match: { tab: 'MONITOR', modelo: 'NFCE', status: '' },
            keywords: 'modelo 65 balcao consumidor',
          },
          {
            label: 'NF-e (E-commerce)',
            to: '/admin/notas-fiscais?tab=MONITOR&modelo=NFE',
            match: { tab: 'MONITOR', modelo: 'NFE', status: '' },
            keywords: 'modelo 55 site envio',
          },
        ],
      },
      {
        id: 'relatorios',
        basePath: '/admin/relatorios',
        label: 'Relatórios',
        icon: FaFileInvoiceDollar,
        roles: ['ADMIN'],
        keywords: 'receita faturamento excel planilhas xlsx csv exportacao',
        children: [
          {
            label: 'Vendas E-commerce',
            to: '/admin/relatorios?canal=ONLINE',
            match: { canal: 'ONLINE', secao: '' },
            isDefault: true,
            keywords: 'online site faturamento',
          },
          {
            label: 'Vendas Balcão (PDV)',
            to: '/admin/relatorios?canal=BALCAO',
            match: { canal: 'BALCAO', secao: '' },
            keywords: 'loja fisica pdv 1 pdv 2',
          },
          {
            label: 'Consolidado Geral',
            to: '/admin/relatorios?canal=TODOS',
            match: { canal: 'TODOS', secao: '' },
            keywords: 'online balcao total',
          },
          {
            label: 'Exportar Planilhas (.xlsx)',
            to: '/admin/relatorios?secao=EXPORTACAO',
            match: { secao: 'EXPORTACAO' },
            keywords: 'excel google sheets csv backup',
          },
        ],
      },
    ],
  },
]

const OFICINA_MENU_SECTIONS = [
  {
    id: 'oficina-operacao',
    title: 'No dia a dia',
    items: [
      {
        id: 'oficina-nova-os',
        to: '/admin/oficina/ordens?acao=NOVA',
        label: 'Receber carro (Nova OS)',
        icon: FaPlus,
        roles: ['ADMIN', 'FUNCIONARIO'],
        oficinaCta: true,
        keywords: 'entrada carro cliente novo abrir os orcamento recepcao',
      },
      {
        id: 'oficina-dashboard',
        to: '/admin/oficina',
        label: 'Carros na oficina',
        icon: FaChartLine,
        roles: ['ADMIN', 'FUNCIONARIO'],
        end: true,
        keywords: 'dashboard patio box carros elevador kanban resumo oficina',
      },
      {
        id: 'oficina-agendamentos',
        to: '/admin/oficina?aba=AGENDAMENTOS',
        label: 'Agendamentos Online',
        icon: FaCalendarCheck,
        roles: ['ADMIN', 'FUNCIONARIO'],
        keywords: 'agenda agendamento site cliente horario confirmar converter os',
      },
      {
        id: 'oficina-chat',
        to: '/admin/atendimento?tab=INBOX&tipo=ORDEM_SERVICO',
        label: 'Chat com Clientes',
        icon: FaComments,
        roles: ['ADMIN', 'FUNCIONARIO'],
        badgeKey: 'chatOficina',
        keywords: 'chat mensagens cliente duvidas oficina atendimento',
      },
      {
        id: 'oficina-ordens',
        basePath: '/admin/oficina/ordens',
        label: 'Ordens de Serviço',
        icon: FaClipboardCheck,
        roles: ['ADMIN', 'FUNCIONARIO'],
        keywords: 'os orcamento manutencao servico pecas fotos whatsapp semaforo',
        children: [
          {
            label: 'Todas as OS',
            to: '/admin/oficina/ordens?status=TODOS',
            match: { status: 'TODOS' },
            isDefault: true,
            keywords: 'lista todas ordens',
          },
          {
            label: 'Orçamentos',
            to: '/admin/oficina/ordens?status=ORCAMENTO',
            match: { status: 'ORCAMENTO' },
            keywords: 'cotacao aprovacao cliente',
          },
          {
            label: 'Em Execução',
            to: '/admin/oficina/ordens?status=EM_EXECUCAO',
            match: { status: 'EM_EXECUCAO' },
            keywords: 'box mecanico fazendo',
          },
          {
            label: 'Prontas p/ Entrega',
            to: '/admin/oficina/ordens?status=PRONTO_RETIRADA',
            match: { status: 'PRONTO_RETIRADA' },
            keywords: 'entrega pdv pagamento',
          },
          {
            label: 'OS Concluídas',
            to: '/admin/oficina/ordens?status=CONCLUIDA',
            match: { status: 'CONCLUIDA' },
            keywords: 'finalizadas historico pagas',
          },
        ],
      },
      {
        id: 'oficina-revisoes',
        to: '/admin/oficina?aba=REVISOES',
        label: 'Chamar clientes de volta',
        icon: FaCalendarCheck,
        roles: ['ADMIN', 'FUNCIONARIO'],
        keywords: 'revisao preventiva retorno crm whatsapp lembrete oleo',
      },
      {
        id: 'oficina-pdv',
        to: '/pdv',
        label: 'Caixa (receber pagamento)',
        icon: FaCashRegister,
        roles: ['ADMIN', 'FUNCIONARIO'],
        highlight: true,
        keywords: 'caixa receber pagamento balcao',
      },
    ],
  },
  {
    id: 'oficina-cadastros',
    title: 'Cadastros',
    items: [
      {
        id: 'oficina-veiculos',
        basePath: '/admin/oficina/veiculos',
        label: 'Carros cadastrados',
        icon: FaCar,
        roles: ['ADMIN', 'FUNCIONARIO'],
        keywords: 'carros placas mercosul clientes km historico',
        children: [
          {
            label: 'Ver todos os carros',
            to: '/admin/oficina/veiculos?view=TODOS',
            match: { view: 'TODOS' },
            isDefault: true,
            keywords: 'lista garagem carros',
          },
          {
            label: 'Cadastrar carro',
            to: '/admin/oficina/veiculos?acao=NOVO',
            match: { acao: 'NOVO' },
            isAction: true,
            keywords: 'novo carro placa',
          },
        ],
      },
      {
        id: 'oficina-servicos',
        basePath: '/admin/oficina/servicos',
        label: 'Tabela de serviços',
        icon: FaTools,
        roles: ['ADMIN', 'FUNCIONARIO'],
        keywords: 'mao de obra tabela precos revisao alinhamento freio',
        children: [
          {
            label: 'Ver todos os serviços',
            to: '/admin/oficina/servicos?view=TODOS',
            match: { view: 'TODOS' },
            isDefault: true,
            keywords: 'servicos padrao',
          },
          {
            label: 'Novo Serviço',
            to: '/admin/oficina/servicos?acao=NOVO',
            match: { acao: 'NOVO' },
            roles: ['ADMIN'],
            isAction: true,
            keywords: 'cadastrar mao de obra',
          },
        ],
      },
      {
        id: 'oficina-mecanicos',
        to: '/admin/funcionarios',
        label: 'Mecânicos',
        icon: FaUserTie,
        roles: ['ADMIN'],
        keywords: 'mecanicos comissao funcionarios equipe',
      },
      {
        id: 'oficina-clientes',
        to: '/admin/clientes',
        label: 'Clientes',
        icon: FaUsers,
        roles: ['ADMIN'],
        keywords: 'proprietarios donos carros',
      },
    ],
  },
  {
    id: 'oficina-gestao',
    title: 'Resultados',
    items: [
      {
        id: 'oficina-relatorios',
        basePath: '/admin/oficina/relatorios',
        label: 'Relatórios',
        icon: FaFileInvoiceDollar,
        roles: ['ADMIN'],
        keywords: 'faturamento pecas mao de obra comissao mecanico excel',
        children: [
          {
            label: 'Faturamento',
            to: '/admin/oficina/relatorios?tab=RESUMO',
            match: { tab: 'RESUMO' },
            isDefault: true,
            keywords: 'receita pecas servicos conversao',
          },
          {
            label: 'Mecânicos e comissões',
            to: '/admin/oficina/relatorios?tab=MECANICOS',
            match: { tab: 'MECANICOS' },
            keywords: 'ranking mecanicos comissao',
          },
          {
            label: 'Lista de OS',
            to: '/admin/oficina/relatorios?tab=ORDENS',
            match: { tab: 'ORDENS' },
            keywords: 'excel csv planilha',
          },
        ],
      },
    ],
  },
]

function normalizeText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function isChildActive(item, child, pathname, searchParams) {
  if (pathname !== item.basePath) return false
  if (child.isAction) {
    const entries = Object.entries(child.match || {})
    return entries.length > 0 && entries.every(([k, v]) => (searchParams.get(k) || '').toUpperCase() === String(v).toUpperCase())
  }
  const hasAnyRelevantParam = Array.from(searchParams.keys()).some((k) => k !== 'terminal')
  if (!hasAnyRelevantParam) {
    return Boolean(child.isDefault)
  }
  const matchEntries = Object.entries(child.match || {})
  if (matchEntries.length === 0) return false
  return matchEntries.every(([k, expected]) => {
    const actual = (searchParams.get(k) || '').toUpperCase()
    const exp = String(expected || '').toUpperCase()
    return actual === exp
  })
}

export default function AdminLayout({ eyebrow = 'Central do Vendedor', title, subtitle, actions, children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search])

  const isOficinaEnv = location.pathname.startsWith('/admin/oficina')
  const activeSections = isOficinaEnv ? OFICINA_MENU_SECTIONS : MENU_SECTIONS

  const [menuQuery, setMenuQuery] = useState('')
  const [chatBadges, setChatBadges] = useState({ total: 0, oficina: 0 })
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    let active = true
    const loadChatCounts = async () => {
      const token = localStorage.getItem('token')
      if (!token) return
      try {
        const res = await fetch(`${API_BASE_URL}/api/chat/nao-lidas`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok && active) {
          const data = await res.json()
          setChatBadges({
            total: Number(data?.totalNaoLidas || 0),
            oficina: Number(data?.naoLidasOficina || 0),
          })
        }
      } catch {
        // silent
      }
    }
    loadChatCounts()
    const timer = setInterval(loadChatCounts, 20000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [location.pathname])
  const [expandedGroups, setExpandedGroups] = useState(() => {
    const initial = {}
    ;[...MENU_SECTIONS, ...OFICINA_MENU_SECTIONS].forEach((sec) => {
      sec.items.forEach((it) => {
        if (it.children && it.basePath === location.pathname) {
          initial[it.id] = true
        }
      })
    })
    return initial
  })

  // Auto-expande o módulo correspondente à rota atual sempre que navegar
  useEffect(() => {
    activeSections.forEach((sec) => {
      sec.items.forEach((it) => {
        if (it.children && it.basePath === location.pathname) {
          setExpandedGroups((prev) => (prev[it.id] ? prev : { ...prev, [it.id]: true }))
        }
      })
    })
  }, [location.pathname, activeSections])

  const handleSwitchEnvironment = (targetEnv) => {
    setMenuQuery('')
    if (targetEnv === 'OFICINA') {
      if (!isOficinaEnv) navigate('/admin/oficina')
    } else {
      if (isOficinaEnv) navigate(user?.role === 'ADMIN' ? '/admin' : '/admin/pedidos')
    }
  }

  const handleLogout = () => {
    logout()
    toast.success('Sessão encerrada.')
    navigate('/')
  }

  const toggleGroup = (id) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const normalizedQuery = normalizeText(menuQuery.trim())

  const filteredSections = useMemo(() => {
    const role = user?.role
    return activeSections.map((sec) => {
      const items = sec.items
        .filter((it) => it.roles.includes(role))
        .map((it) => {
          const visibleChildren = it.children
            ? it.children.filter((ch) => !ch.roles || ch.roles.includes(role))
            : null
          if (!normalizedQuery) return visibleChildren ? { ...it, children: visibleChildren } : it
          const parentMatch =
            normalizeText(it.label).includes(normalizedQuery) ||
            normalizeText(it.keywords).includes(normalizedQuery)
          if (!visibleChildren) {
            return parentMatch ? it : null
          }
          const matchingChildren = visibleChildren.filter(
            (ch) =>
              normalizeText(ch.label).includes(normalizedQuery) ||
              normalizeText(ch.keywords).includes(normalizedQuery)
          )
          if (parentMatch) return { ...it, children: visibleChildren }
          if (matchingChildren.length > 0) {
            return { ...it, children: matchingChildren }
          }
          return null
        })
        .filter(Boolean)

      return { ...sec, items }
    }).filter((sec) => sec.items.length > 0)
  }, [user?.role, normalizedQuery, activeSections])

  // Breadcrumb automático baseado na rota e subaba atual
  const breadcrumb = useMemo(() => {
    for (const sec of activeSections) {
      for (const it of sec.items) {
        if (it.to === location.pathname) {
          return { moduleLabel: it.label, moduleTo: it.to, subLabel: null }
        }
        if (it.basePath === location.pathname && it.children) {
          const activeChild = it.children.find((ch) => isChildActive(it, ch, location.pathname, searchParams))
          return {
            moduleLabel: it.label,
            moduleTo: it.children[0]?.to || it.basePath,
            subLabel: activeChild?.label || null,
          }
        }
      }
    }
    return null
  }, [location.pathname, searchParams, activeSections])

  return (
    <div className="page admin-page">
      <div className="admin-shell">
        <aside className={`admin-sidebar panel ${isOficinaEnv ? 'is-oficina-mode' : ''} ${mobileMenuOpen ? 'is-mobile-open' : ''}`}>
          <div className="admin-brand-box">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Link to="/minha-conta" title="Editar minha conta e foto de perfil">
                <UserAvatar
                  name={user?.nome || 'Gestor GuinaCar'}
                  photoUrl={user?.fotoPerfilUrl}
                  size="md"
                  accent={user?.mecanico ? 'amber' : 'red'}
                />
              </Link>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="admin-brand-badge">
                  <FaShieldAlt />
                  <span className="mono">
                    {user?.role === 'ADMIN'
                      ? 'ADMIN · DONO'
                      : user?.mecanico
                      ? 'MECÂNICO'
                      : 'FUNCIONÁRIO'}
                  </span>
                </div>
                <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user?.nome || 'Gestor GuinaCar'}
                </strong>
                <small style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user?.email}
                </small>
              </div>
              <button
                type="button"
                className="admin-mobile-menu-toggle"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-expanded={mobileMenuOpen}
                aria-label="Alternar menu lateral do painel"
              >
                {mobileMenuOpen ? <FaTimes /> : <FaBars />}
                <span>Menu</span>
                {(isOficinaEnv ? chatBadges.oficina : chatBadges.total) > 0 && (
                  <em className="admin-nav-unread mono">
                    {isOficinaEnv ? chatBadges.oficina : chatBadges.total}
                  </em>
                )}
              </button>
            </div>
          </div>

          {/* Switch de Ambiente: Autopeças ⇄ Centro Automotivo (Oficina) com pílula deslizante spring */}
          <div className="admin-env-switch" role="tablist" aria-label="Alternar ambiente do sistema">
            <button
              type="button"
              role="tab"
              aria-selected={!isOficinaEnv}
              className={`admin-env-btn is-autopecas ${!isOficinaEnv ? 'is-active' : ''}`}
              onClick={() => handleSwitchEnvironment('AUTOPECAS')}
              title="Acessar gestão de Autopeças, Loja Online e PDV"
            >
              {!isOficinaEnv && (
                <motion.span
                  layoutId="admin-env-active-pill"
                  className="admin-env-pill is-autopecas"
                  transition={SPRING_SNAPPY}
                />
              )}
              <span className="admin-env-btn-content">
                <FaCubes /> Autopeças
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isOficinaEnv}
              className={`admin-env-btn is-oficina ${isOficinaEnv ? 'is-active' : ''}`}
              onClick={() => handleSwitchEnvironment('OFICINA')}
              title="Acessar Centro Automotivo / Oficina Mecânica"
            >
              {isOficinaEnv && (
                <motion.span
                  layoutId="admin-env-active-pill"
                  className="admin-env-pill is-oficina"
                  transition={SPRING_SNAPPY}
                />
              )}
              <span className="admin-env-btn-content">
                <FaWrench /> Oficina
              </span>
            </button>
          </div>

          <div className="admin-sidebar-collapsible">
          {/* Busca rápida no menu ERP */}
          <div className="admin-menu-search">
            <FaSearch className="admin-menu-search-icon" />
            <input
              type="text"
              placeholder="Buscar tela ou função..."
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              aria-label="Buscar módulo ou tela no menu lateral"
            />
            {menuQuery && (
              <button
                type="button"
                className="admin-menu-search-clear"
                onClick={() => setMenuQuery('')}
                title="Limpar busca do menu"
              >
                <FaTimes />
              </button>
            )}
          </div>

          <nav className="admin-nav" aria-label="Menu ERP da Central do Administrador">
            {filteredSections.length === 0 ? (
              <div className="admin-menu-empty mono">Nenhuma tela encontrada para "{menuQuery}".</div>
            ) : (
              filteredSections.map((sec) => (
                <div key={sec.id} className="admin-nav-section">
                  <div className="admin-nav-section-title mono">{sec.title}</div>
                  {sec.items.map((item) => {
                    const Icon = item.icon
                    const badgeCount =
                      item.badgeKey === 'chat'
                        ? chatBadges.total
                        : item.badgeKey === 'chatOficina'
                        ? chatBadges.oficina
                        : 0
                    if (!item.children) {
                      return (
                        <NavLink
                          key={item.id}
                          to={item.to}
                          end={item.end}
                          className={({ isActive }) =>
                            `admin-nav-link ${isActive ? 'is-active' : ''} ${item.highlight ? 'is-pdv-shortcut' : ''} ${
                              item.oficinaCta ? 'is-oficina-cta' : ''
                            }`
                          }
                        >
                          <Icon className="admin-nav-ico" />
                          <span className="admin-nav-text">{item.label}</span>
                          {badgeCount > 0 && (
                            <span className="admin-nav-unread mono">{badgeCount > 99 ? '99+' : badgeCount}</span>
                          )}
                        </NavLink>
                      )
                    }

                    const isRouteInGroup = location.pathname === item.basePath
                    const isOpen = Boolean(normalizedQuery) || Boolean(expandedGroups[item.id])

                    return (
                      <div key={item.id} className={`admin-nav-group ${isOpen ? 'is-open' : ''}`}>
                        <button
                          type="button"
                          className={`admin-nav-link admin-nav-parent ${isRouteInGroup ? 'is-active' : ''}`}
                          onClick={() => toggleGroup(item.id)}
                          aria-expanded={isOpen}
                        >
                          <Icon className="admin-nav-ico" />
                          <span className="admin-nav-text">{item.label}</span>
                          {badgeCount > 0 && (
                            <span className="admin-nav-unread mono">{badgeCount > 99 ? '99+' : badgeCount}</span>
                          )}
                          <span className="admin-nav-chevron">
                            {isOpen ? <FaChevronDown /> : <FaChevronRight />}
                          </span>
                        </button>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              className="admin-nav-submenu"
                              role="group"
                              aria-label={`Submenu de ${item.label}`}
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.2, ease: EASE_AUTO }}
                              style={{ overflow: 'hidden' }}
                            >
                              {item.children.map((child) => {
                                const active = isChildActive(item, child, location.pathname, searchParams)
                                return (
                                  <Link
                                    key={child.to}
                                    to={child.to}
                                    className={`admin-nav-sublink ${active ? 'is-active' : ''} ${
                                      child.isAction ? 'is-action' : ''
                                    }`}
                                  >
                                    <span className="admin-nav-subdot">
                                      {child.isAction ? <FaPlus /> : null}
                                    </span>
                                    <span>{child.label}</span>
                                  </Link>
                                )
                              })}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )
                  })}
                </div>
              ))
            )}
          </nav>

          <div className="admin-sidebar-footer">
            <Link to="/minha-conta" className="admin-nav-link">
              <FaUserCircle className="admin-nav-ico" />
              <span className="admin-nav-text">Minha Conta &amp; Foto</span>
            </Link>
            <Link to="/" className="admin-nav-link">
              <FaStore className="admin-nav-ico" />
              <span className="admin-nav-text">Voltar à Loja</span>
            </Link>
            <button type="button" onClick={handleLogout} className="admin-nav-link admin-logout-btn">
              <FaSignOutAlt className="admin-nav-ico" />
              <span className="admin-nav-text">Sair</span>
            </button>
          </div>
          </div>
        </aside>

        <section className="admin-main">
          <header className="admin-topbar">
            <div>
              {breadcrumb && (
                <nav className="admin-breadcrumb mono" aria-label="Localização atual">
                  <Link to={isOficinaEnv ? '/admin/oficina' : user?.role === 'ADMIN' ? '/admin' : '/admin/pedidos'}>
                    {isOficinaEnv ? 'Centro Automotivo (Oficina)' : 'Central Admin'}
                  </Link>
                  <span className="admin-breadcrumb-sep">›</span>
                  <Link to={breadcrumb.moduleTo}>{breadcrumb.moduleLabel}</Link>
                  {breadcrumb.subLabel && (
                    <>
                      <span className="admin-breadcrumb-sep">›</span>
                      <span className="admin-breadcrumb-current">{breadcrumb.subLabel}</span>
                    </>
                  )}
                </nav>
              )}
              <span className="eyebrow">{eyebrow}</span>
              <h1 className="section-heading">{title}</h1>
              {subtitle && <p className="admin-subtitle">{subtitle}</p>}
            </div>
            <div className="admin-topbar-actions">
              <LiveClock compact />
              {actions}
            </div>
          </header>

          <motion.div
            key={location.pathname}
            className="admin-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_AUTO }}
          >
            {children}
          </motion.div>
        </section>
      </div>
    </div>
  )
}
