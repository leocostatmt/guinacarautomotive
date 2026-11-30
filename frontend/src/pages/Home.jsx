import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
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
} from 'react-icons/fa'
import ProductCard from '../components/ProductCard'
import ProductCardSkeleton from '../components/ProductCardSkeleton'
import { fetchCatalogProducts } from '../services/productsApi'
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
    image: '/images/hero/hero-gt3-road.jpg',
    imageAlt: 'Porsche 911 GT3 RS branco com capô de carbono e rodas vermelhas na estrada',
    badge: 'DESPACHO ÁGIL',
  },
  {
    id: '05',
    shortLabel: 'Especialistas',
    eyebrow: 'Oficina & Atendimento Técnico Dedicado',
    title: 'Suporte técnico de quem vive o universo automotivo.',
    subtitle:
      'Nossa equipe ajuda você a encontrar a peça exata para o ano e modelo do seu veículo com atendimento rápido via WhatsApp.',
    primaryCta: { label: 'Falar com Especialista', to: '/contato' },
    secondaryCta: { label: 'Ver Catálogo', to: '/catalogo' },
    image: '/images/hero/hero-gt3-garage.jpg',
    imageAlt: 'Porsche 911 GT3 RS em garagem esportiva profissional',
    badge: 'CONSULTORIA TÉCNICA',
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
    image: '/images/hero/hero-gt3-garage.jpg',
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
  { value: '15+', label: 'Montadoras atendidas' },
  { value: '100%', label: 'Peças com garantia' },
  { value: '24H', label: 'Despacho agilizado' },
  { value: 'BR', label: 'Entrega nacional' },
]

export default function Home() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [featured, setFeatured] = useState([])
  const [activeSlide, setActiveSlide] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  // Quick Finder (estilo "Encontre seu Porsche")
  const [finderBrand, setFinderBrand] = useState('')
  const [finderCategory, setFinderCategory] = useState('')
  const [finderTerm, setFinderTerm] = useState('')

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
    if (finderTerm.trim()) params.set('busca', finderTerm.trim())
    if (finderBrand) params.set('marca', finderBrand)
    if (finderCategory) params.set('categoria', finderCategory)
    const qs = params.toString()
    navigate(qs ? `/catalogo?${qs}` : '/catalogo')
  }

  const current = HERO_SLIDES[activeSlide]

  return (
    <div className="page home">
      {/* 1. HERO CARROSSEL CINEMATOGRÁFICO (8s) */}
      <section className="hero-carousel" aria-label="Destaques GuinaCar Autopeças">
        <div className="hero-media-clip" aria-hidden="true">
          <AnimatePresence mode="sync">
            <motion.div
              key={current.id}
              className="hero-slide-bg"
              initial={{ opacity: 0, scale: 1.08 }}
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
        </div>

        <div className="hero-vignette" aria-hidden="true" />

        <div className="container hero-stage">
          <div className="hero-inner">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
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
        </div>
      </section>

      {/* 2. DESTAQUES VISUAIS EM 3 COLUNAS (ESTILO TEASERS PORSCHE) */}
      <section className="landing-section">
        <div className="container">
          <div className="landing-tiles-grid">
            {SHOWCASE_TILES.map((tile, i) => (
              <motion.div
                key={tile.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
              >
                <Link to={tile.to} className="landing-tile">
                  <img src={tile.image} alt={tile.title} loading="lazy" />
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
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ENCONTRE A PEÇA PARA O SEU VEÍCULO (BLOCO SPLIT EDITORIAL) */}
      <section className="landing-section">
        <div className="container">
          <motion.div
            className="finder-block panel"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
          >
            <div className="finder-content">
              <span className="eyebrow">Busca Inteligente · Compatibilidade</span>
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

            <div className="finder-media">
              <img
                src="/images/hero/hero-gt3-side-profile.jpg"
                alt="Porsche 911 GT3 RS perfil lateral"
                loading="lazy"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* 4. PRODUTOS EM DESTAQUE (CATÁLOGO AO VIVO) */}
      <section className="landing-section">
        <div className="container">
          <div className="landing-section-head">
            <div>
              <span className="eyebrow">Selecionados para você</span>
              <h2 className="section-heading">Produtos em destaque</h2>
              <p className="section-sub" style={{ marginBottom: 0 }}>
                Os itens mais procurados da nossa loja, prontos para envio imediato.
              </p>
            </div>
            <Link to="/catalogo" className="btn btn-outline">
              Ver catálogo completo <FaArrowRight />
            </Link>
          </div>

          <div className="grid-auto">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
              : featured.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </div>
      </section>

      {/* 5. DESCUBRA A EXPERIÊNCIA GUINACAR (PILARES NUMERADOS) */}
      <section className="landing-section landing-pillars-section">
        <div className="container">
          <div className="landing-section-head">
            <div>
              <span className="eyebrow">Padrão GuinaCar</span>
              <h2 className="section-heading">Por que escolher a GuinaCar</h2>
            </div>
          </div>

          <div className="highlights-grid">
            {PILLARS.map((p, i) => (
              <motion.div
                key={p.title}
                className="highlight-card panel"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
              >
                <div className="highlight-top">
                  <div className="highlight-icon">{p.icon}</div>
                  <span className="highlight-num mono">{p.num}</span>
                </div>
                <h3 className="highlight-title">{p.title}</h3>
                <p>{p.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. MONTADORAS ATENDIDAS */}
      <section className="landing-section">
        <div className="container">
          <div className="landing-section-head">
            <div>
              <span className="eyebrow">Compatibilidade multimarcas</span>
              <h2 className="section-heading">Peças para as principais montadoras</h2>
            </div>
            <Link to="/marcas" className="btn btn-outline">
              Todas as marcas <FaArrowRight />
            </Link>
          </div>

          <div className="brands-strip">
            {brands.slice(0, 12).map((b) => (
              <Link key={b.slug} to={`/marcas/${b.slug}`} className="brand-pill">
                <span>{b.name}</span>
                <FaArrowRight />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. MANIFESTO EDITORIAL / BANNER FINAL FULL-BLEED */}
      <section className="manifesto-banner">
        <img
          src="/images/hero/hero-gt3-rear-glow.jpg"
          alt="Traseira Porsche 911 GT3 RS"
          className="manifesto-bg"
          loading="lazy"
        />
        <div className="manifesto-overlay" aria-hidden="true" />
        <div className="container manifesto-inner">
          <motion.div
            className="manifesto-copy"
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.5 }}
          >
            <span className="eyebrow">Desde a garagem até a estrada</span>
            <h2 className="manifesto-title">
              A paixão por carros move cada peça que entregamos.
            </h2>
            <p className="manifesto-text">
              Não vendemos apenas autopeças — cuidamos do desempenho, da segurança e da longevidade
              do seu veículo com transparência, precisão técnica e atendimento humano de verdade.
            </p>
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
          </motion.div>

          <div className="manifesto-stats">
            {MANIFESTO_STATS.map((s) => (
              <div key={s.label} className="manifesto-stat">
                <strong className="mono">{s.value}</strong>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
