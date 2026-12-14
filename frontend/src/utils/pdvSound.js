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
  playTone(1100, 75, 0, 0.07, 'sine')
}

export function playBeepError() {
  playTone(240, 110, 0, 0.09, 'triangle')
  playTone(200, 140, 125, 0.09, 'triangle')
}

export function playBeepCash() {
  playTone(880, 90, 0, 0.08, 'sine')
  playTone(1320, 140, 95, 0.09, 'sine')
}
