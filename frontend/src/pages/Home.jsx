import { useEffect, useState, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useReducedMotion,
} from 'framer-motion'
import {
  FaShippingFast,
  FaCertificate,
  FaShieldAlt,
  FaHeadset,
  FaChevronLeft,
  FaChevronRight,
  FaPause,
  FaPlay,
  FaArrowRight,
  FaSearch,
  FaWhatsapp,
  FaBolt,
  FaHistory,
} from 'react-icons/fa'
import ProductCard from '../components/ProductCard'
import ProductCardSkeleton from '../components/ProductCardSkeleton'
import {
  EDITORIAL_EASE,
  REVEAL_VIEWPORT_MARGIN,
  ScrollProgressBar,
  Reveal,
  RevealAccentLine,
  ParallaxImage,
  AnimatedCounter,
} from '../components/ScrollMotion'
import { fetchCatalogProducts } from '../services/productsApi'
import { fetchRecommendations, trackSearchQuery } from '../services/userActivityApi'
import { useAuth } from '../context/AuthContext'
import { categories } from '../data/categories'
import { brands } from '../data/brands'
import './Home.css'

const SLIDE_DURATION_MS = 8000

const HERO_SLIDES = [
  {
    id: '01',
    shortLabel: 'Qualidade OEM',
    eyebrow: 'GuinaCar Autopeças · Performance & Precisão',
    title: 'Encontre as melhores peças automotivas com qualidade garantida.',
    subtitle:
      'Componentes originais e homologados pelas grandes montadoras, selecionados por quem respira automobilismo todos os dias.',
    primaryCta: { label: 'Ver Catálogo', to: '/catalogo' },
    secondaryCta: { label: 'Explorar Marcas', to: '/marcas' },
    image: '/images/hero/hero-gt3-red-studio.jpg',
    imageAlt: 'Porsche 911 GT3 RS em estúdio com iluminação vermelha cinematográfica',
    badge: 'HOMOLOGAÇÃO OEM',
  },
  {
    id: '02',
    shortLabel: 'Freios & Pista',
    eyebrow: 'Sistemas de Freio & Suspensão',
    title: 'Precisão milimétrica em cada curva e frenagem.',
    subtitle:
      'Pastilhas cerâmicas, discos ventilados e amortecedores de alta resposta para segurança absoluta na rua ou na estrada.',
    primaryCta: { label: 'Ver Freios', to: '/categorias/freios' },
    secondaryCta: { label: 'Ver Suspensão', to: '/categorias/suspensao' },
    image: '/images/hero/hero-gt3-side-profile.jpg',
    imageAlt: 'Perfil lateral Porsche 911 GT3 RS branco com rodas forjadas vermelhas',
    badge: 'ALTA PERFORMANCE',
  },
  {
    id: '03',
    shortLabel: 'Paixão Mecânica',
    eyebrow: 'DNA de Corrida · Engenharia de Alto Nível',
    title: 'Feito por quem entende e ama cada detalhe do seu motor.',
    subtitle:
      'Peças de alta durabilidade, garantia de fábrica e compatibilidade validada para extrair o máximo desempenho do seu carro.',
    primaryCta: { label: 'Peças de Motor', to: '/categorias/motor' },
    secondaryCta: { label: 'Ver Categorias', to: '/categorias' },
    image: '/images/hero/hero-gt3-rear-glow.jpg',
    imageAlt: 'Traseira Porsche 911 GT3 RS com lanterna LED vermelha em estúdio escuro',
    badge: 'ENGENHARIA OEM',
  },
  {
    id: '04',
    shortLabel: 'Envio Full',
    eyebrow: 'Logística Expressa · Ritmo de Pit-Stop',
    title: 'Envio rápido para todo o Brasil com rastreio em tempo real.',
    subtitle:
      'Seu carro não pode ficar parado. Despacho ágil, embalagem reforçada e frete grátis nas compras acima de R$ 300.',
    primaryCta: { label: 'Comprar Agora', to: '/catalogo' },
    secondaryCta: { label: 'Explorar Marcas', to: '/marcas' },
    image: '/images/hero/hero-envio-full.jpg',
    imageAlt: 'Van de entrega expressa GuinaCar com turbina em alta velocidade na rodovia',
    badge: 'DESPACHO ÁGIL',
  },
  {
    id: '05',
    shortLabel: 'Especialistas',
    eyebrow: 'Oficina & Atendimento Técnico Dedicado',
    title: 'Centro Automotivo completo: agende online e acompanhe ao vivo.',
    subtitle:
      'Consulte nossa tabela transparente de serviços, agende seu horário sem fila e acompanhe seu carro etapa por etapa com fotos e laudo técnico.',
    primaryCta: { label: 'Agendar Serviço na Oficina', to: '/centro-automotivo?aba=AGENDAR' },
    secondaryCta: { label: 'Ver Tabela de Preços', to: '/centro-automotivo' },
    image: '/images/hero/hero-gt3-garage.jpg',
    imageAlt: 'Porsche 911 GT3 RS em garagem esportiva profissional',
    badge: 'CONSULTORIA TÉCNICA',
  },
  {
    id: '06',
    shortLabel: 'Linha Honda & JDM',
    eyebrow: 'Performance de Rua · Linha Honda & Multimarcas',
    title: 'Peças selecionadas para quem exige resposta e confiabilidade.',
    subtitle:
      'Componentes de motor, suspensão e freios com aplicação exata para o seu veículo, prontos para entrega ou instalação na oficina.',
    primaryCta: { label: 'Peças Honda', to: '/marcas/honda' },
    secondaryCta: { label: 'Explorar Catálogo', to: '/catalogo' },
    image: '/images/hero/hero-civic-si-rolling.jpg',
    imageAlt: 'Honda Civic Si prata i-VTEC em movimento na rodovia',
    badge: 'RUA & PISTA',
  },
]

const SHOWCASE_TILES = [
  {
    eyebrow: 'Frenagem de Precisão',
    title: 'Freios & Discos',
    desc: 'Pastilhas cerâmicas e discos ventilados para máxima resposta.',
    to: '/categorias/freios',
    image: '/images/hero/hero-brakes-wheel.jpg',
  },
  {
    eyebrow: 'Engenharia de Motor',
    title: 'Motor & Filtros',
    desc: 'Kits de correia, lubrificantes e peças com padrão original.',
    to: '/categorias/motor',
    image: '/images/hero/hero-engine-craft.jpg',
  },
  {
    eyebrow: 'Controle & Estabilidade',
    title: 'Suspensão & Direção',
    desc: 'Amortecedores pressurizados e componentes de alta carga.',
    to: '/categorias/suspensao',
    image: '/images/hero/hero-suspension-sistem.jpg',
  },
]

const PILLARS = [
  {
    num: '01',
    icon: <FaShippingFast />,
    title: 'Entrega Expressa',
    text: 'Envio para todo o Brasil com rastreio em tempo real e frete grátis acima de R$ 300.',
  },
  {
    num: '02',
    icon: <FaCertificate />,
    title: 'Peças Homologadas',
    text: 'Catálogo selecionado com fabricantes de primeira linha e especificações OEM.',
  },
  {
    num: '03',
    icon: <FaShieldAlt />,
    title: 'Garantia de Fábrica',
    text: 'Compra protegida com garantia real e política de troca descomplicada.',
  },
  {
    num: '04',
    icon: <FaHeadset />,
    title: 'Consultoria Técnica',
    text: 'Especialistas prontos no WhatsApp para confirmar a aplicação exata do seu carro.',
  },
]

const MANIFESTO_STATS = [
  {
    to: 15,
    suffix: '+',
    tag: 'OEM',
    label: 'Montadoras atendidas',
    gauge: 0.9,
    duration: 1.5,
  },
  {
    to: 100,
    suffix: '%',
    tag: 'GARANTIA',
    label: 'Peças com garantia',
    gauge: 1,
    duration: 1.85,
  },
  {
    to: 24,
    suffix: 'H',
    tag: 'FULL',
    label: 'Despacho agilizado',
    gauge: 0.88,
    duration: 1.65,
  },
  {
    to: 27,
    suffix: ' UF',
    tag: 'BRASIL',
    label: 'Entrega nacional (BR)',
    gauge: 1,
    duration: 1.75,
  },
]

export default function Home() {
  const navigate = useNavigate()
  const heroRef = useRef(null)
  const prefersReduced = useReducedMotion()
  const { isLoggedIn } = useAuth()

  const [loading, setLoading] = useState(true)
  const [featured, setFeatured] = useState([])
  const [recommended, setRecommended] = useState([])
  const [activeSlide, setActiveSlide] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  // Quick Finder (estilo "Encontre seu Porsche")
  const [finderBrand, setFinderBrand] = useState('')
  const [finderCategory, setFinderCategory] = useState('')
  const [finderTerm, setFinderTerm] = useState('')

  // Parallax cinematográfico de saída do Hero (GPU-only, zero re-renders)
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroStageY = useTransform(heroScroll, [0, 1], [0, 48])
  const heroStageOpacity = useTransform(heroScroll, [0, 0.85], [1, 0.35])
  const heroMediaY = useTransform(heroScroll, [0, 1], ['0%', '6%'])

  useEffect(() => {
    let active = true
    fetchCatalogProducts()
      .then((list) => {
        if (active) setFeatured(list.slice(0, 8))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isLoggedIn) {
      setRecommended([])
      return
    }
    let active = true
    fetchRecommendations(4)
      .then((list) => {
        if (active) {
          // Exibe a vitrine personalizada quando houver sinais reais de interesse do usuário
          const personalized = list.filter((r) => r.origem && r.origem !== 'DESTAQUE')
          setRecommended(personalized.length > 0 ? list : [])
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [isLoggedIn])

  useEffect(() => {
    HERO_SLIDES.forEach((slide) => {
      const img = new Image()
      img.src = slide.image
    })
  }, [])

  const goNext = useCallback(() => {
    setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
  }, [])

  const goPrev = useCallback(() => {
    setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
  }, [])

  useEffect(() => {
    if (isPaused) return
    const timer = setInterval(goNext, SLIDE_DURATION_MS)
    return () => clearInterval(timer)
  }, [isPaused, activeSlide, goNext])

  const handleFinderSubmit = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (finderTerm.trim()) {
      params.set('busca', finderTerm.trim())
      trackSearchQuery({
        termo: finderTerm.trim(),
        categoriaSlug: finderCategory || null,
        montadoraSlug: finderBrand || null,
      })
    }
    if (finderBrand) params.set('marca', finderBrand)
    if (finderCategory) params.set('categoria', finderCategory)
    const qs = params.toString()
    navigate(qs ? `/catalogo?${qs}` : '/catalogo')
  }

  const current = HERO_SLIDES[activeSlide]

  return (
    <div className="page home">
      {/* Linha de progresso de rolagem fixa sob a Navbar */}
      <ScrollProgressBar />

      {/* 1. HERO CARROSSEL CINEMATOGRÁFICO (8s) */}
      <section
        ref={heroRef}
        className="hero-carousel"
        aria-label="Destaques GuinaCar Autopeças"
      >
        <motion.div
          className="hero-media-clip"
          style={prefersReduced ? undefined : { y: heroMediaY }}
          aria-hidden="true"
        >
          <AnimatePresence mode="sync">
            <motion.div
              key={current.id}
              className="hero-slide-bg"
              initial={{ opacity: 0, scale: prefersReduced ? 1 : 1.07 }}
              animate={{ opacity: 1, scale: 1.01 }}
              exit={{ opacity: 0 }}
              transition={{
                opacity: { duration: 0.9, ease: 'easeInOut' },
                scale: { duration: SLIDE_DURATION_MS / 1000, ease: 'easeOut' },
              }}
            >
              <img src={current.image} alt={current.imageAlt} />
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <div className="hero-vignette" aria-hidden="true" />

        <motion.div
          className="container hero-stage"
          style={prefersReduced ? undefined : { y: heroStageY, opacity: heroStageOpacity }}
        >
          <div className="hero-inner">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
              >
                <div className="hero-eyebrow-row">
                  <span className="hero-eyebrow-bar" aria-hidden="true" />
                  <span className="eyebrow">{current.eyebrow}</span>
                </div>

                <h1 className="hero-title">{current.title}</h1>
                <p className="hero-subtitle">{current.subtitle}</p>

                <div className="hero-actions">
                  <Link to={current.primaryCta.to} className="btn btn-primary hero-cta">
                    {current.primaryCta.label}
                  </Link>
                  <Link to={current.secondaryCta.to} className="btn btn-outline hero-cta-secondary">
                    {current.secondaryCta.label}
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="hero-bottom-bar">
            <div className="hero-progress-nav" role="tablist" aria-label="Selecionar destaque">
              {HERO_SLIDES.map((slide, index) => {
                const isActive = index === activeSlide
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`hero-progress-item ${isActive ? 'is-active' : ''}`}
                    onClick={() => setActiveSlide(index)}
                  >
                    <div className="hero-progress-meta">
                      <span className="mono">{slide.id}</span>
                      <strong>{slide.shortLabel}</strong>
                    </div>
                    <div className="hero-progress-track">
                      {isActive && (
                        <span
                          key={`${slide.id}-${isPaused ? 'paused' : 'run'}`}
                          className={`hero-progress-fill ${isPaused ? 'is-paused' : ''}`}
                          style={{ animationDuration: `${SLIDE_DURATION_MS}ms` }}
                        />
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="hero-controls">
              <span className="hero-telemetry mono">
                {current.id} / 0{HERO_SLIDES.length} · {current.badge}
              </span>
              <div className="hero-control-btns">
                <button
                  type="button"
                  className="hero-ctrl-btn"
                  onClick={() => setIsPaused((p) => !p)}
                  aria-label={isPaused ? 'Retomar carrossel' : 'Pausar carrossel'}
                  title={isPaused ? 'Retomar' : 'Pausar'}
                >
                  {isPaused ? <FaPlay size={11} /> : <FaPause size={11} />}
                </button>
                <button
                  type="button"
                  className="hero-ctrl-btn"
                  onClick={goPrev}
                  aria-label="Slide anterior"
                  title="Anterior"
                >
                  <FaChevronLeft size={12} />
                </button>
                <button
                  type="button"
                  className="hero-ctrl-btn"
                  onClick={goNext}
                  aria-label="Próximo slide"
                  title="Próximo"
                >
                  <FaChevronRight size={12} />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 2. DESTAQUES VISUAIS EM 3 COLUNAS (ESTILO TEASERS PORSCHE / BMW) */}
      <section className="landing-section">
        <div className="container">
          <div className="landing-tiles-grid">
            {SHOWCASE_TILES.map((tile, i) => (
              <Reveal
                key={tile.title}
                y={46}
                scale={0.97}
                delay={i * 0.1}
                duration={0.78}
              >
                <Link to={tile.to} className="landing-tile">
                  <img src={tile.image} alt={tile.title} loading="lazy" decoding="async" />
                  <div className="landing-tile-overlay" aria-hidden="true" />
                  <div className="landing-tile-body">
                    <span className="eyebrow">{tile.eyebrow}</span>
                    <h3>{tile.title}</h3>
                    <p>{tile.desc}</p>
                    <span className="landing-tile-link mono">
                      Explorar <FaArrowRight />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ENCONTRE A PEÇA PARA O SEU VEÍCULO (BLOCO SPLIT EDITORIAL COM PARALLAX) */}
      <section className="landing-section">
        <div className="container">
          <Reveal y={44} scale={0.985} duration={0.8}>
            <div className="finder-block panel">
              <div className="finder-content">
                <div className="section-eyebrow-line">
                  <RevealAccentLine />
                  <span className="eyebrow">Busca Inteligente · Compatibilidade</span>
                </div>
                <h2 className="finder-title">Encontre a peça exata para o seu carro.</h2>
                <p className="finder-desc">
                  Filtre por montadora, sistema do veículo ou nome da peça e veja imediatamente os
                  componentes compatíveis em estoque.
                </p>

                <form className="finder-form" onSubmit={handleFinderSubmit}>
                  <div className="form-field">
                    <label htmlFor="finder-term">Peça ou fabricante</label>
                    <input
                      id="finder-term"
                      type="text"
                      placeholder="Ex: Pastilha de freio, Farol, Bosch..."
                      value={finderTerm}
                      onChange={(e) => setFinderTerm(e.target.value)}
                    />
                  </div>

                  <div className="finder-row">
                    <div className="form-field">
                      <label htmlFor="finder-brand">Montadora</label>
                      <select
                        id="finder-brand"
                        value={finderBrand}
                        onChange={(e) => setFinderBrand(e.target.value)}
                      >
                        <option value="">Todas as marcas</option>
                        {brands.map((b) => (
                          <option key={b.slug} value={b.slug}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label htmlFor="finder-cat">Categoria</label>
                      <select
                        id="finder-cat"
                        value={finderCategory}
                        onChange={(e) => setFinderCategory(e.target.value)}
                      >
                        <option value="">Todas as categorias</option>
                        {categories.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button type="submit" className="btn btn-primary finder-submit">
                    <FaSearch /> Buscar Peças Compatíveis
                  </button>
                </form>
              </div>

              <ParallaxImage
                src="/images/hero/hero-v12-ferrari.jpeg"
                alt="Motor V12 Ferrari de alta performance"
                wrapperClassName="finder-media"
                yRange={['-8%', '8%']}
                scaleRange={[1.12, 1.03]}
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* 3.5 RECOMENDADOS COM BASE NO HISTÓRICO DO USUÁRIO (ESTILO MERCADO LIVRE) */}
      {isLoggedIn && recommended.length > 0 && (
        <section className="landing-section">
          <div className="container">
            <Reveal y={32} duration={0.7}>
              <div className="landing-section-head">
                <div>
                  <div className="section-eyebrow-line">
                    <RevealAccentLine />
                    <span className="eyebrow">Inspirado nas suas últimas visitas e buscas</span>
                  </div>
                  <h2 className="section-heading">Ofertas escolhidas para você</h2>
                  <p className="section-sub" style={{ marginBottom: 0 }}>
                    Peças similares e compatíveis com o que você pesquisou recentemente na GuinaCar.
                  </p>
                </div>
                <Link to="/meu-historico" className="btn btn-outline">
                  <FaHistory /> Ver meu histórico
                </Link>
              </div>
            </Reveal>

            <div className="grid-auto">
              {recommended.map((rec, i) => (
                <Reveal
                  key={rec.produto.id}
                  className="product-reveal-item"
                  y={36}
                  delay={Math.min(i * 0.055, 0.3)}
                  duration={0.65}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%' }}>
                    <div
                      className="mono"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 10px',
                        borderRadius: 4,
                        background: 'rgba(224, 18, 42, 0.12)',
                        border: '1px solid rgba(224, 18, 42, 0.35)',
                        color: '#fca5a5',
                        fontSize: '0.7rem',
                        lineHeight: 1.3,
                      }}
                    >
                      <FaBolt size={10} /> {rec.motivo}
                    </div>
                    <ProductCard product={rec.produto} />
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. PRODUTOS EM DESTAQUE (CATÁLOGO AO VIVO) */}
      <section className="landing-section">
        <div className="container">
          <Reveal y={32} duration={0.7}>
            <div className="landing-section-head">
              <div>
                <div className="section-eyebrow-line">
                  <RevealAccentLine />
                  <span className="eyebrow">Selecionados para você</span>
                </div>
                <h2 className="section-heading">Produtos em destaque</h2>
                <p className="section-sub" style={{ marginBottom: 0 }}>
                  Os itens mais procurados da nossa loja, prontos para envio imediato.
                </p>
              </div>
              <Link to="/catalogo" className="btn btn-outline">
                Ver catálogo completo <FaArrowRight />
              </Link>
            </div>
          </Reveal>

          <div className="grid-auto">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
              : featured.map((product, i) => (
                <Reveal
                  key={product.id}
                  className="product-reveal-item"
                  y={36}
                  delay={Math.min(i * 0.055, 0.35)}
                  duration={0.65}
                >
                  <ProductCard product={product} />
                </Reveal>
              ))}
          </div>
        </div>
      </section>

      {/* 5. DESCUBRA A EXPERIÊNCIA GUINACAR (PILARES NUMERADOS) */}
      <section className="landing-section landing-pillars-section">
        <div className="container">
          <Reveal y={32} duration={0.7}>
            <div className="landing-section-head">
              <div>
                <div className="section-eyebrow-line">
                  <RevealAccentLine />
                  <span className="eyebrow">Padrão GuinaCar</span>
                </div>
                <h2 className="section-heading">Por que escolher a GuinaCar</h2>
              </div>
            </div>
          </Reveal>

          <div className="highlights-grid">
            {PILLARS.map((p, i) => (
              <Reveal
                key={p.title}
                y={40}
                delay={i * 0.09}
                duration={0.72}
                className="highlight-card-wrap"
              >
                <div className="highlight-card panel">
                  <motion.span
                    className="highlight-top-rule"
                    initial={prefersReduced ? false : { scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true, amount: 'some', margin: REVEAL_VIEWPORT_MARGIN }}
                    transition={{ duration: 0.8, delay: 0.15 + i * 0.09, ease: EDITORIAL_EASE }}
                    aria-hidden="true"
                  />
                  <div className="highlight-top">
                    <div className="highlight-icon">{p.icon}</div>
                    <span className="highlight-num mono">{p.num}</span>
                  </div>
                  <h3 className="highlight-title">{p.title}</h3>
                  <p>{p.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 6. MONTADORAS ATENDIDAS */}
      <section className="landing-section">
        <div className="container">
          <Reveal y={32} duration={0.7}>
            <div className="landing-section-head">
              <div>
                <div className="section-eyebrow-line">
                  <RevealAccentLine />
                  <span className="eyebrow">Compatibilidade multimarcas</span>
                </div>
                <h2 className="section-heading">Peças para as principais montadoras</h2>
              </div>
              <Link to="/marcas" className="btn btn-outline">
                Todas as marcas <FaArrowRight />
              </Link>
            </div>
          </Reveal>

          <div className="brands-strip">
            {brands.slice(0, 12).map((b, i) => (
              <Reveal
                key={b.slug}
                y={24}
                delay={Math.min(i * 0.035, 0.36)}
                duration={0.55}
              >
                <Link to={`/marcas/${b.slug}`} className="brand-pill">
                  <span>{b.name}</span>
                  <FaArrowRight />
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 6.5. CENTRO AUTOMOTIVO GUINACAR — AGENDAMENTO ONLINE & ACOMPANHAMENTO AO VIVO */}
      <section className="page-section" style={{ borderTop: '1px solid var(--line)' }}>
        <div className="container">
          <div
            className="panel"
            style={{
              padding: '32px 34px',
              borderRadius: 16,
              borderColor: 'rgba(245, 158, 11, 0.42)',
              background:
                'radial-gradient(circle at 88% 20%, rgba(245,158,11,0.16), transparent 45%), var(--surface)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 24,
              alignItems: 'center',
            }}
          >
            <div>
              <span className="eyebrow" style={{ color: '#fbbf24' }}>
                GuinaCar Centro Automotivo · Oficina Mecânica
              </span>
              <h2 className="section-heading" style={{ marginTop: 6, marginBottom: 10 }}>
                Agende a manutenção do seu carro online e acompanhe cada etapa.
              </h2>
              <p className="section-sub" style={{ marginBottom: 20 }}>
                Consulte os preços de tabela da oficina, escolha dia e horário disponíveis, aprove
                orçamentos com fotos pelo celular e guarde todo o histórico de revisões na sua garagem digital.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <Link
                  to="/centro-automotivo?aba=AGENDAR"
                  className="btn btn-primary"
                  style={{ background: '#d97706', borderColor: '#f59e0b' }}
                >
                  Agendar Serviço Agora <FaArrowRight />
                </Link>
                <Link to="/centro-automotivo" className="btn btn-outline">
                  Ver Tabela de Serviços &amp; Preços
                </Link>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12 }}>
              <div style={{ padding: '14px 16px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                <strong style={{ color: '#fde68a', display: 'block', marginBottom: 2 }}>
                  1. Tabela Transparente &amp; Agendamento sem Fila
                </strong>
                <span style={{ color: 'var(--gray)', fontSize: '0.86rem' }}>
                  Escolha o serviço, o dia e o horário disponível direto pelo site.
                </span>
              </div>
              <div style={{ padding: '14px 16px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                <strong style={{ color: '#fde68a', display: 'block', marginBottom: 2 }}>
                  2. Linha do Tempo ao Vivo + Fotos + Laudo Semáforo
                </strong>
                <span style={{ color: 'var(--gray)', fontSize: '0.86rem' }}>
                  Saiba exatamente se o carro está em orçamento, no box ou pronto para retirar.
                </span>
              </div>
              <div style={{ padding: '14px 16px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                <strong style={{ color: '#86efac', display: 'block', marginBottom: 2 }}>
                  3. Histórico Completo &amp; Garantia na Minha Garagem
                </strong>
                <span style={{ color: 'var(--gray)', fontSize: '0.86rem' }}>
                  Consulte todas as peças trocadas, KM de cada revisão e pague somente quando o serviço terminar.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. MANIFESTO EDITORIAL / BANNER FINAL FULL-BLEED COM CONTADORES ANIMADOS */}
      <section className="manifesto-banner">
        <ParallaxImage
          src="/images/hero/hero-gt3-rear-glow.jpg"
          alt="Traseira Porsche 911 GT3 RS"
          wrapperClassName="manifesto-bg-wrap"
          className="manifesto-bg"
          yRange={['-9%', '9%']}
          scaleRange={[1.14, 1.04]}
        />
        <div className="manifesto-overlay" aria-hidden="true" />

        <div className="container manifesto-inner">
          <div className="manifesto-copy">
            <Reveal y={28} duration={0.7}>
              <div className="section-eyebrow-line">
                <RevealAccentLine />
                <span className="eyebrow">Desde a garagem até a estrada</span>
              </div>
            </Reveal>

            <Reveal y={36} delay={0.08} duration={0.8}>
              <h2 className="manifesto-title">
                A paixão por carros move cada peça que entregamos.
              </h2>
            </Reveal>

            <Reveal y={28} delay={0.16} duration={0.75}>
              <p className="manifesto-text">
                Não vendemos apenas autopeças — cuidamos do desempenho, da segurança e da longevidade
                do seu veículo com transparência, precisão técnica e atendimento humano de verdade.
              </p>
            </Reveal>

            <Reveal y={24} delay={0.24} duration={0.7}>
              <div className="manifesto-actions">
                <Link to="/catalogo" className="btn btn-primary hero-cta">
                  Explorar Catálogo
                </Link>
                <a
                  href="https://wa.me/5511998158461?text=Ol%C3%A1!%20Gostaria%20de%20ajuda%20de%20um%20especialista%20da%20GuinaCar."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline hero-cta-secondary"
                >
                  <FaWhatsapp /> Falar com Especialista
                </a>
              </div>
            </Reveal>
          </div>

          <div className="manifesto-stats">
            {MANIFESTO_STATS.map((s, i) => (
              <motion.div
                key={s.label}
                className="manifesto-stat"
                initial={prefersReduced ? false : { opacity: 0, y: 36, scale: 0.96 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 'some', margin: REVEAL_VIEWPORT_MARGIN }}
                transition={{ duration: 0.72, delay: i * 0.11, ease: EDITORIAL_EASE }}
              >
                <div className="manifesto-stat-top">
                  <strong className="mono">
                    <AnimatedCounter
                      to={s.to}
                      suffix={s.suffix}
                      duration={s.duration}
                      delay={0.12 + i * 0.12}
                    />
                  </strong>
                  <span className="manifesto-stat-tag mono">{s.tag}</span>
                </div>
                <span className="manifesto-stat-label">{s.label}</span>
                <div className="manifesto-stat-gauge" aria-hidden="true">
                  <motion.span
                    className="manifesto-stat-gauge-fill"
                    initial={prefersReduced ? false : { scaleX: 0 }}
                    whileInView={{ scaleX: s.gauge }}
                    viewport={{ once: true, amount: 'some', margin: REVEAL_VIEWPORT_MARGIN }}
                    transition={{
                      duration: s.duration,
                      delay: 0.12 + i * 0.12,
                      ease: EDITORIAL_EASE,
                    }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
