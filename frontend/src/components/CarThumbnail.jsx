import { getCarColor, formatPlaca, inferirCarroceria } from '../utils/oficinaUtils'
import { safeExternalUrl } from '../utils/safeUrl'

function CarSilhouetteSvg({ carroceria = 'HATCH', fill, shade, idSuffix }) {
  const gradId = `car-body-${idSuffix}`
  const glassId = `car-glass-${idSuffix}`

  const renderBody = () => {
    switch (carroceria) {
      case 'SEDAN':
        return (
          <>
            <path
              d="M20 76 L26 60 L54 55 L82 34 L148 34 L176 54 L214 58 C221 59 224 65 224 72 L224 78 L20 78 Z"
              fill={`url(#${gradId})`}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.4"
            />
            <path d="M64 53 L86 38 L142 38 L166 53 Z" fill={`url(#${glassId})`} />
            <line x1="115" y1="38" x2="115" y2="53" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
            <rect x="212" y="61" width="10" height="4" rx="2" fill="#f8fafc" />
            <rect x="21" y="61" width="9" height="4" rx="2" fill="#e0122a" />
          </>
        )
      case 'SUV':
        return (
          <>
            <path
              d="M22 76 L25 48 L42 30 L158 30 L184 50 L218 54 C223 55 226 61 226 69 L226 76 L22 76 Z"
              fill={`url(#${gradId})`}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.4"
            />
            <path d="M40 48 L49 34 L152 34 L174 49 Z" fill={`url(#${glassId})`} />
            <line x1="92" y1="34" x2="92" y2="49" stroke="rgba(255,255,255,0.25)" strokeWidth="1.6" />
            <line x1="136" y1="34" x2="136" y2="49" stroke="rgba(255,255,255,0.25)" strokeWidth="1.6" />
            <rect x="46" y="26" width="104" height="3" rx="1.5" fill="rgba(255,255,255,0.35)" />
            <rect x="214" y="57" width="10" height="5" rx="2" fill="#f8fafc" />
            <rect x="22" y="52" width="7" height="8" rx="1.5" fill="#e0122a" />
          </>
        )
      case 'PICAPE':
        return (
          <>
            <path
              d="M18 76 L18 52 L98 52 L104 31 L160 31 L184 51 L220 54 C225 55 228 61 228 69 L228 76 L18 76 Z"
              fill={`url(#${gradId})`}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.4"
            />
            <path d="M107 49 L112 35 L155 35 L175 49 Z" fill={`url(#${glassId})`} />
            <line x1="138" y1="35" x2="138" y2="49" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
            <line x1="98" y1="52" x2="98" y2="75" stroke="rgba(0,0,0,0.45)" strokeWidth="1.6" />
            <rect x="216" y="57" width="10" height="5" rx="2" fill="#f8fafc" />
            <rect x="18" y="54" width="6" height="9" rx="1.5" fill="#e0122a" />
          </>
        )
      case 'VAN':
      case 'UTILITARIO':
        return (
          <>
            <path
              d="M22 76 L24 30 C24 27 28 25 34 25 L168 25 L196 46 L220 52 C224 54 226 60 226 68 L226 76 L22 76 Z"
              fill={`url(#${gradId})`}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.4"
            />
            <path d="M148 48 L150 30 L166 30 L189 48 Z" fill={`url(#${glassId})`} />
            <rect x="40" y="34" width="96" height="14" rx="2" fill="rgba(0,0,0,0.2)" />
            <rect x="215" y="56" width="9" height="5" rx="2" fill="#f8fafc" />
            <rect x="22" y="52" width="6" height="10" rx="1.5" fill="#e0122a" />
          </>
        )
      case 'ESPORTIVO':
        return (
          <>
            <path
              d="M16 76 L24 59 L62 54 L94 38 L152 38 L184 55 L224 61 C228 63 230 68 228 76 L16 76 Z"
              fill={`url(#${gradId})`}
              stroke="rgba(255,255,255,0.24)"
              strokeWidth="1.4"
            />
            <path d="M74 53 L98 41 L148 41 L172 53 Z" fill={`url(#${glassId})`} />
            <path d="M18 58 L28 53 L32 58 Z" fill={shade} />
            <rect x="212" y="63" width="13" height="3.5" rx="1.5" fill="#f8fafc" />
            <rect x="19" y="62" width="12" height="3.5" rx="1.5" fill="#e0122a" />
          </>
        )
      case 'HATCH':
      default:
        return (
          <>
            <path
              d="M28 76 L35 53 L56 34 L148 34 L178 53 L214 58 C220 59 223 64 223 72 L223 76 L28 76 Z"
              fill={`url(#${gradId})`}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.4"
            />
            <path d="M46 52 L62 38 L143 38 L168 52 Z" fill={`url(#${glassId})`} />
            <line x1="104" y1="38" x2="104" y2="52" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
            <rect x="211" y="61" width="10" height="4" rx="2" fill="#f8fafc" />
            <rect x="29" y="55" width="7" height="7" rx="1.5" fill="#e0122a" />
          </>
        )
    }
  }

  return (
    <svg viewBox="0 0 246 104" className="ofc-car-svg" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} />
          <stop offset="58%" stopColor={fill} />
          <stop offset="100%" stopColor={shade} />
        </linearGradient>
        <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="50%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>
      {/* Sombra no piso do box */}
      <ellipse cx="123" cy="86" rx="98" ry="7" fill="rgba(0,0,0,0.55)" />
      {renderBody()}
      {/* Roda Traseira */}
      <circle cx="64" cy="76" r="15" fill="#09090b" stroke="#27272a" strokeWidth="2" />
      <circle cx="64" cy="76" r="8.5" fill="#52525b" />
      <circle cx="64" cy="76" r="3.2" fill="#e4e4e7" />
      {/* Roda Dianteira */}
      <circle cx="184" cy="76" r="15" fill="#09090b" stroke="#27272a" strokeWidth="2" />
      <circle cx="184" cy="76" r="8.5" fill="#52525b" />
      <circle cx="184" cy="76" r="3.2" fill="#e4e4e7" />
    </svg>
  )
}

/**
 * Miniatura inteligente do veículo com silhueta colorida na cor real do carro,
 * badge da montadora, placa visual estilo Mercosul e suporte a foto real opcional.
 */
export default function CarThumbnail({
  montadora = '',
  modelo = '',
  carroceria,
  cor = 'PRATA',
  placa = '',
  fotoUrl = null,
  size = 'md', // 'sm' | 'md' | 'lg'
  showPlate = true,
}) {
  const colorMeta = getCarColor(cor)
  const resolvedBody = carroceria || inferirCarroceria(modelo)
  const safePhoto = safeExternalUrl(fotoUrl)
  const uniqueId = `${resolvedBody}-${String(cor || 'PRATA')}-${String(placa || modelo || 'car').replace(/[^a-zA-Z0-9]/g, '')}`

  return (
    <div className={`ofc-car-thumb is-${size}`}>
      {safePhoto ? (
        <img src={safePhoto} alt={`${montadora} ${modelo}`} className="ofc-car-real-photo" />
      ) : (
        <CarSilhouetteSvg
          carroceria={resolvedBody}
          fill={colorMeta.hex}
          shade={colorMeta.shade}
          idSuffix={uniqueId}
        />
      )}

      {montadora && montadora.trim() && (
        <span className="ofc-car-brand-pill mono">{montadora}</span>
      )}

      {showPlate && placa && (
        <div className="ofc-mercosul-plate mono" title={`Placa ${formatPlaca(placa)}`}>
          <span className="ofc-mercosul-top">BRASIL</span>
          <span className="ofc-mercosul-code">{formatPlaca(placa)}</span>
        </div>
      )}
    </div>
  )
}
