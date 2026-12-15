const SOUND_STORAGE_KEY = 'guinacar_pdv_sound'

let audioCtx = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) {
    audioCtx = new Ctx()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function isPdvSoundEnabled() {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) !== 'false'
  } catch {
    return true
  }
}

export function setPdvSoundEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'true' : 'false')
  } catch {
    // ignore storage errors
  }
}

function playTone(freq, durationMs, delayMs = 0, gainVal = 0.08, type = 'sine') {
  if (!isPdvSoundEnabled()) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const startAt = ctx.currentTime + delayMs / 1000
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, startAt)
    gain.gain.setValueAtTime(gainVal, startAt)
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + durationMs / 1000)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(startAt)
    osc.stop(startAt + durationMs / 1000)
  } catch {
    // ignore Web Audio failure
  }
}

export function playBeepSuccess() {
  if (!isPdvSoundEnabled()) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const duration = 0.085 // ~85ms: bip curto, seco e nítido de caixa de grande varejo

    // Fundamental piezo clássica de leitor/PDV de varejo (2650 Hz)
    const oscMain = ctx.createOscillator()
    const oscHarm = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gainMain = ctx.createGain()
    const gainHarm = ctx.createGain()

    oscMain.type = 'sine'
    oscMain.frequency.setValueAtTime(2650, now)

    // Leve componente square filtrada para dar a textura característica do buzzer piezo
    oscHarm.type = 'square'
    oscHarm.frequency.setValueAtTime(2650, now)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(5600, now)

    // Envelope plano (ataque rápido, sustentação firme e corte limpo — típico de PDV de supermercado/varejo)
    gainMain.gain.setValueAtTime(0.0001, now)
    gainMain.gain.linearRampToValueAtTime(0.14, now + 0.004)
    gainMain.gain.setValueAtTime(0.14, now + duration - 0.01)
    gainMain.gain.linearRampToValueAtTime(0.0001, now + duration)

    gainHarm.gain.setValueAtTime(0.0001, now)
    gainHarm.gain.linearRampToValueAtTime(0.022, now + 0.004)
    gainHarm.gain.setValueAtTime(0.022, now + duration - 0.01)
    gainHarm.gain.linearRampToValueAtTime(0.0001, now + duration)

    oscMain.connect(gainMain)
    gainMain.connect(ctx.destination)

    oscHarm.connect(filter)
    filter.connect(gainHarm)
    gainHarm.connect(ctx.destination)

    oscMain.start(now)
    oscHarm.start(now)
    oscMain.stop(now + duration + 0.005)
    oscHarm.stop(now + duration + 0.005)
  } catch {
    // ignore Web Audio failure
  }
}

export function playBeepError() {
  playTone(240, 110, 0, 0.09, 'triangle')
  playTone(200, 140, 125, 0.09, 'triangle')
}

export function playBeepCash() {
  playTone(880, 90, 0, 0.08, 'sine')
  playTone(1320, 140, 95, 0.09, 'sine')
}
