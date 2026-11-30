import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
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
} from 'react-icons/fa'
import ProductCard from '../components/ProductCard'
import ProductCardSkeleton from '../components/ProductCardSkeleton'
import { fetchCatalogProducts } from '../services/productsApi'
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
    image: '/images/hero/hero-gt-studio.jpg',
    imageAlt: 'Carro esportivo GT em estúdio automotivo escuro com iluminação vermelha',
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
    image: '/images/hero/hero-brakes-wheel.jpg',
    imageAlt: 'Roda forjada esportiva com disco perfurado e pinça de freio vermelha',
    badge: 'ALTA PERFORMANCE',
  },
  {
    id: '03',
    shortLabel: 'Paixão Mecânica',
    eyebrow: 'DNA de Corrida · Engenharia de Alto Nível',
    title: 'Feito por quem entende e ama cada detalhe do seu motor.',
    subtitle:
      'Atendimento técnico especializado, peças com garantia de fábrica e compatibilidade validada para extrair o máximo do seu carro.',
    primaryCta: { label: 'Peças de Motor', to: '/categorias/motor' },
    secondaryCta: { label: 'Falar com Especialista', to: '/contato' },
    image: '/images/hero/hero-engine-craft.jpg',
    imageAlt: 'Motor esportivo V8 de alta performance com acabamento em fibra de carbono e vermelho',
    badge: 'CONSULTORIA TÉCNICA',
  },
  {
    id: '04',
    shortLabel: 'Envio Full',
    eyebrow: 'Logística Expressa · Ritmo de Pit-Stop',
    title: 'Envio rápido para todo o Brasil com rastreio em tempo real.',
    subtitle:
      'Seu carro não pode ficar parado. Despacho ágil, embalagem reforçada e frete grátis nas compras acima de R$ 300.',
    primaryCta: { label: 'Comprar Agora', to: '/catalogo' },
    secondaryCta: { label: 'Ver Categorias', to: '/categorias' },
    image: '/images/hero/hero-night-speed.jpg',
    imageAlt: 'Supercarro esportivo acelerando à noite em pista com rastro de luzes vermelhas',
    badge: 'DESPACHO ÁGIL',
  },
]

const highlights = [
  { icon: <FaShippingFast />, title: 'Entrega rápida', text: 'Envio para todo o Brasil com rastreio em tempo real.' },
  { icon: <FaCertificate />, title: 'Produtos originais', text: 'Peças de marcas homologadas pelas montadoras.' },
  { icon: <FaShieldAlt />, title: 'Garantia', text: 'Garantia de fábrica em todos os itens do catálogo.' },
  { icon: <FaHeadset />, title: 'Atendimento especializado', text: 'Equipe técnica pronta para tirar suas dúvidas.' },
]

export default function Home() {
  const [loading, setLoading] = useState(true)
  const [featured, setFeatured] = useState([])
  const [activeSlide, setActiveSlide] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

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

  // Preload all hero images so transitions are completely seamless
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

  // Auto-advance every 8 seconds
  useEffect(() => {
    if (isPaused) return
    const timer = setInterval(goNext, SLIDE_DURATION_MS)
    return () => clearInterval(timer)
  }, [isPaused, activeSlide, goNext])

  const current = HERO_SLIDES[activeSlide]

  return (
    <div className="page home">
      {/* Carrossel Cinematográfico de Automobilismo (Intervalo de 8s) */}
      <section className="hero-carousel" aria-label="Destaques GuinaCar Autopeças">
        {/* Background Slides com efeito Ken Burns */}
        <AnimatePresence mode="sync">
          <motion.div
            key={current.id}
            className="hero-slide-bg"
            initial={{ opacity: 0, scale: 1.07 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 0.9, ease: 'easeInOut' },
              scale: { duration: SLIDE_DURATION_MS / 1000, ease: 'easeOut' },
            }}
          >
            <img src={current.image} alt={current.imageAlt} />
          </motion.div>
        </AnimatePresence>

        {/* Camadas de contraste editorial + assinatura GuinaCar */}
        <div className="hero-vignette" aria-hidden="true" />
        <div className="hero-stripe" aria-hidden="true" />

        {/* Conteúdo Editorial */}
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

          {/* Telemetria / Navegação Inferior Estilo Porsche & Ferrari */}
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

      {/* Destaques */}
      <section className="page-section">
        <div className="container">
          <div className="highlights-grid">
            {highlights.map((h, i) => (
              <motion.div
                key={h.title}
                className="highlight-card panel"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
              >
                <div className="highlight-icon">{h.icon}</div>
                <h3 className="highlight-title">{h.title}</h3>
                <p>{h.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Produtos em destaque */}
      <section className="page-section">
        <div className="container">
          <span className="eyebrow">Selecionados para você</span>
          <h2 className="section-heading">Produtos em destaque</h2>
          <p className="section-sub">
            Os itens mais procurados da nossa loja, prontos para envio imediato.
          </p>
          <div className="grid-auto">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
              : featured.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </div>
      </section>
    </div>
  )
}
