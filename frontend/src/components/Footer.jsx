import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FaFacebookF,
  FaInstagram,
  FaWhatsapp,
  FaYoutube,
  FaGlobeAmericas,
  FaArrowRight,
  FaPhoneAlt,
  FaEnvelope,
  FaMapMarkerAlt,
} from 'react-icons/fa'
import './Footer.css'

const WHATSAPP_URL =
  'https://wa.me/5511998158461?text=Ol%C3%A1!%20Gostaria%20de%20atendimento%20da%20GuinaCar%20Autope%C3%A7as.'

export default function Footer() {
  const year = new Date().getFullYear()
  const [newsletterEmail, setNewsletterEmail] = useState('')

  const handleNewsletter = (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(newsletterEmail.trim())) {
      toast.error('Informe um e-mail válido para receber novidades.')
      return
    }
    toast.success('Inscrição confirmada! Você receberá nossas novidades automotivas.')
    setNewsletterEmail('')
  }

  return (
    <footer className="footer">
      {/* 1. Barra de Região / Idioma (estilo Porsche) */}
      <div className="footer-region-bar">
        <div className="container footer-region-inner">
          <div className="footer-region-block">
            <span className="footer-region-label mono">Região / Idioma Atual</span>
            <div className="footer-region-value">
              <FaGlobeAmericas />
              <span>Brasil / Português</span>
            </div>
          </div>
          <span className="footer-region-note mono">
            GuinaCar Autopeças · Performance &amp; Manutenção
          </span>
        </div>
      </div>

      {/* 2. Faixa de Utilidades: Newsletter + Contato + Redes Sociais */}
      <div className="container footer-utility-grid">
        <div className="footer-utility-col">
          <h4>Newsletter</h4>
          <p>Receba lançamentos de peças, ofertas exclusivas e novidades do universo automotivo.</p>
          <form className="footer-newsletter" onSubmit={handleNewsletter} noValidate>
            <input
              type="email"
              placeholder="Seu melhor e-mail"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              aria-label="Seu e-mail para newsletter"
            />
            <button type="submit" className="btn btn-primary">
              Inscrever-se
            </button>
          </form>
        </div>

        <div className="footer-utility-col">
          <h4>Fale Conosco</h4>
          <p>Dúvidas sobre compatibilidade, prazos ou pedidos? Fale direto com nossa equipe técnica.</p>
          <div className="footer-contact-ctas">
            <Link to="/contato" className="btn btn-outline">
              Central de Ajuda <FaArrowRight />
            </Link>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline footer-wa-btn"
            >
              <FaWhatsapp /> WhatsApp
            </a>
          </div>
        </div>

        <div className="footer-utility-col">
          <h4>Redes Sociais</h4>
          <p>Acompanhe bastidores, projetos automotivos e novidades da GuinaCar.</p>
          <div className="footer-social">
            <a
              href="https://www.facebook.com/guinacarautomotive/"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
            >
              <FaFacebookF />
            </a>
            <a
              href="https://instagram.com/autoguinacaroficial"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
            >
              <FaInstagram />
            </a>
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" aria-label="WhatsApp">
              <FaWhatsapp />
            </a>
            <a
              href="https://www.youtube.com/@121garage"
              target="_blank"
              rel="noreferrer"
              aria-label="YouTube"
            >
              <FaYoutube />
            </a>
          </div>
        </div>
      </div>

      {/* 3. Links em Colunas Arquitetônicas */}
      <div className="footer-links-wrap">
        <div className="container footer-links-grid">
          <div className="footer-col">
            <h4>Catálogo</h4>
            <ul>
              <li><Link to="/catalogo">Todas as Peças</Link></li>
              <li><Link to="/categorias">Categorias</Link></li>
              <li><Link to="/marcas">Marcas Atendidas</Link></li>
              <li><Link to="/categorias/freios">Sistemas de Freio</Link></li>
              <li><Link to="/categorias/motor">Motor &amp; Filtros</Link></li>
              <li><Link to="/categorias/suspensao">Suspensão</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Sua Conta</h4>
            <ul>
              <li><Link to="/minha-conta">Minha Conta</Link></li>
              <li><Link to="/meus-pedidos">Meus Pedidos</Link></li>
              <li><Link to="/meus-favoritos">Meus Favoritos</Link></li>
              <li><Link to="/carrinho">Carrinho de Compras</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Suporte &amp; Empresa</h4>
            <ul>
              <li><Link to="/contato">Central de Ajuda</Link></li>
              <li><Link to="/contato">Perguntas Frequentes</Link></li>
              <li><Link to="/contato">Política de Troca e Garantia</Link></li>
              <li><Link to="/contato">Sobre a GuinaCar</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Atendimento Direto</h4>
            <ul className="footer-contact">
              <li>
                <a href="https://wa.me/5511998209388" target="_blank" rel="noreferrer">
                  <FaPhoneAlt /> (11) 99820-9388
                </a>
              </li>
              <li>
                <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">
                  <FaWhatsapp /> (11) 99815-8461
                </a>
              </li>
              <li>
                <a href="mailto:guinacarautomotive@guinacar.com.br">
                  <FaEnvelope /> guinacarautomotive@guinacar.com.br
                </a>
              </li>
              <li>
                <Link to="/contato">
                  <FaMapMarkerAlt /> Rua Iguape, 7 · Barueri/SP
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* 4. Copyright + Legal */}
      <div className="footer-bottom">
        <div className="container container-footer-bottom">
          <span>
            © {year} GuinaCar Autopeças. Todos os direitos reservados.
          </span>
          <span className="mono">CNPJ 24.642.205/0001-39</span>
        </div>

        {/* 5. Emblema GuinaCar (Pistões Cruzados) */}
        <div className="container footer-wordmark-wrap">
          <img
            src="/images/brand/logo-guinacar-pistons.png"
            alt="Emblema GuinaCar Automotive"
            className="footer-emblem-img"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </footer>
  )
}
