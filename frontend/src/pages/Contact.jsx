import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FaArrowLeft,
  FaPhoneAlt,
  FaWhatsapp,
  FaEnvelope,
  FaMapMarkerAlt,
  FaExternalLinkAlt,
  FaWaze,
  FaMapMarkedAlt,
  FaApple,
  FaChevronDown,
} from 'react-icons/fa'
import toast from 'react-hot-toast'
import Breadcrumb from '../components/Breadcrumb'
import { API_BASE_URL } from '../services/api'
import './Contact.css'

const WHATSAPP_MSG = encodeURIComponent('Olá! Gostaria de atendimento da Guinacar Autopeças.')
const EMAIL_TO = 'guinacarautomotive@guinacar.com.br'
const EMAIL_SUBJECT = encodeURIComponent('Atendimento Guinacar Autopeças')
const STORE_ADDRESS = 'Rua Iguape, 7, Jardim Maria Helena - Barueri/SP'
const ENCODED_ADDRESS = encodeURIComponent('Rua Iguape, 7, Jardim Maria Helena, Barueri - SP')

const MAP_OPTIONS = [
  {
    name: 'Waze',
    href: `https://waze.com/ul?q=${ENCODED_ADDRESS}&navigate=yes`,
    icon: FaWaze,
  },
  {
    name: 'Google Maps',
    href: `https://www.google.com/maps/search/?api=1&query=${ENCODED_ADDRESS}`,
    icon: FaMapMarkedAlt,
  },
  {
    name: 'Mapas (iPhone)',
    href: `https://maps.apple.com/?q=${ENCODED_ADDRESS}`,
    icon: FaApple,
  },
]

const faqs = [
  { q: 'Qual o prazo de entrega?', a: 'O prazo médio é de 2 a 7 dias úteis a partir da confirmação do pagamento, dependendo da sua região.' },
  { q: 'As peças possuem garantia?', a: 'Sim, todas as peças possuem garantia de no mínimo 3 meses' },
  { q: 'Posso trocar uma peça comprada?', a: 'Sim, você tem até 7 dias corridos após o recebimento para solicitar a troca.' },
  { q: 'Vocês entregam em todo o Brasil?', a: 'Sim, realizamos entregas para todos os estados brasileiros.' },
]

export default function Contact() {
  const [form, setForm] = useState({ nome: '', email: '', mensagem: '' })
  const [sending, setSending] = useState(false)
  const [openFaq, setOpenFaq] = useState(null)
  const [showMapsMenu, setShowMapsMenu] = useState(false)

  const navigate = useNavigate()

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.nome.trim() || !form.email.trim() || !form.mensagem.trim()) {
      toast.error('Preencha todos os campos para enviar sua mensagem.')
      return
    }
    setSending(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/contato`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.message || 'Não foi possível enviar sua mensagem.')
        return
      }
      toast.success(data.message || 'Mensagem enviada! Nossa equipe responderá em breve.')
      setForm({ nome: '', email: '', mensagem: '' })
    } catch {
      toast.error('Erro ao conectar com o servidor. Tente novamente ou chame no WhatsApp.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="page">
      <div className="container page-section">

        <button className="btn-voltar" onClick={() => navigate(-1)} aria-label="Voltar para a página anterior">
          <FaArrowLeft /> Voltar
        </button>


        <Breadcrumb items={[{ label: 'Contato' }]} />
        <span className="eyebrow">Fale conosco</span>
        <h1 className="section-heading">Central de Ajuda</h1>
        <p className="section-sub">
          Dúvidas, sugestões ou problemas com seu pedido? Nossa equipe está pronta para ajudar.
        </p>

        <div className="contact-layout">
          <div className="contact-info panel">
            <h3>Informações de contato</h3>
              <ul className="contact-links-list">
                <li>
                  <a
                    href={`https://wa.me/5511998209388?text=${WHATSAPP_MSG}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-link-item"
                    title="Conversar no WhatsApp"
                  >
                    <FaPhoneAlt className="contact-link-icon" />
                    <span className="contact-link-text">
                      <strong>(11) 99820-9388</strong>
                      <small>Abrir no WhatsApp</small>
                    </span>
                    <FaExternalLinkAlt className="contact-link-arrow" />
                  </a>
                </li>

                <li>
                  <a
                    href={`https://wa.me/5511998158461?text=${WHATSAPP_MSG}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-link-item"
                    title="Conversar no WhatsApp"
                  >
                    <FaWhatsapp className="contact-link-icon" />
                    <span className="contact-link-text">
                      <strong>(11) 99815-8461</strong>
                      <small>Atendimento via WhatsApp</small>
                    </span>
                    <FaExternalLinkAlt className="contact-link-arrow" />
                  </a>
                </li>

                <li>
                  <a
                    href={`mailto:${EMAIL_TO}?subject=${EMAIL_SUBJECT}`}
                    className="contact-link-item"
                    title="Enviar e-mail"
                  >
                    <FaEnvelope className="contact-link-icon" />
                    <span className="contact-link-text">
                      <strong>{EMAIL_TO}</strong>
                      <small>Enviar e-mail</small>
                    </span>
                    <FaExternalLinkAlt className="contact-link-arrow" />
                  </a>
                </li>

                <li className="contact-address-block">
                  <button
                    type="button"
                    className={`contact-link-item ${showMapsMenu ? 'is-open' : ''}`}
                    onClick={() => setShowMapsMenu((v) => !v)}
                    aria-expanded={showMapsMenu}
                  >
                    <FaMapMarkerAlt className="contact-link-icon" />
                    <span className="contact-link-text">
                      <strong>{STORE_ADDRESS}</strong>
                      <small>Toque para abrir no Waze, Google Maps ou Mapas</small>
                    </span>
                    <FaChevronDown
                      className={`contact-link-arrow contact-chevron ${showMapsMenu ? 'is-rotated' : ''}`}
                    />
                  </button>

                  {showMapsMenu && (
                    <div className="contact-maps-drawer">
                      {MAP_OPTIONS.map((opt) => {
                        const Icon = opt.icon
                        return (
                          <a
                            key={opt.name}
                            href={opt.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="contact-map-btn"
                          >
                            <Icon />
                            <span>{opt.name}</span>
                          </a>
                        )
                      })}
                    </div>
                  )}
                </li>
              </ul>
          </div>

          <form className="contact-form panel" onSubmit={handleSubmit}>
            <h3>Envie uma mensagem</h3>
            <div className="form-field">
              <label htmlFor="nome">Nome</label>
              <input id="nome" name="nome" value={form.nome} onChange={handleChange} placeholder="Seu nome" />
            </div>
            <div className="form-field">
              <label htmlFor="email">E-mail</label>
              <input id="email" name="email" type="email" value={form.email} onChange={handleChange} placeholder="voce@email.com" />
            </div>
            <div className="form-field">
              <label htmlFor="mensagem">Mensagem</label>
              <textarea id="mensagem" name="mensagem" rows="4" value={form.mensagem} onChange={handleChange} placeholder="Como podemos ajudar?" />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
              {sending ? 'Enviando...' : 'Enviar mensagem'}
            </button>
          </form>
        </div>

        <div className="faq-section">
          <h2 className="section-heading">Perguntas Frequentes</h2>
          <div className="faq-list">
            {faqs.map((item, i) => (
              <div key={item.q} className={`faq-item panel ${openFaq === i ? 'is-open' : ''}`}>
                <button className="faq-question" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  {item.q}
                  <span>{openFaq === i ? '−' : '+'}</span>
                </button>
                {openFaq === i && <p className="faq-answer">{item.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
