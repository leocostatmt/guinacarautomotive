import { Link } from 'react-router-dom'
import './Logo.css'

export default function Logo() {
  return (
    <Link to="/" className="logo" aria-label="GuinaCar Automotive — voltar ao início">
      <img
        src="/images/brand/logo-guinacar-header.png"
        alt="GuinaCar Automotive"
        className="logo-img"
        decoding="async"
      />
    </Link>
  )
}
