/** Best-effort buzz and beep; both may be blocked by the browser. */
export function buzz() {
  try {
    navigator.vibrate?.([300, 150, 300])
  } catch {
    /* blocked */
  }
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new C()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.value = 880
    gain.gain.value = 0.2
    osc.start()
    osc.stop(ctx.currentTime + 0.4)
  } catch {
    /* blocked */
  }
}

let audio: AudioContext | undefined

/** Call from a tap: browsers only allow audio to start after a gesture. */
export function unlockAudio(): void {
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    audio ??= new C()
    void audio.resume()
  } catch {
    /* unsupported */
  }
}

/** A short tone on the shared context, with a quick fade to avoid clicks. Best-effort, like buzz. */
export function tone(freq: number, seconds: number, volume = 0.3): void {
  try {
    if (!audio) return
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    const t = audio.currentTime
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.01)
    gain.gain.setValueAtTime(volume, t + seconds - 0.03)
    gain.gain.linearRampToValueAtTime(0, t + seconds)
    osc.connect(gain)
    gain.connect(audio.destination)
    osc.start(t)
    osc.stop(t + seconds)
  } catch {
    /* blocked */
  }
}

/** Holds a screen wake lock until the returned release function is called. */
export function holdWakeLock(): () => void {
  let lock: WakeLockSentinel | null = null
  let released = false
  const acquire = async () => {
    try {
      if (!released && document.visibilityState === 'visible') lock = (await navigator.wakeLock?.request('screen')) ?? null
    } catch {
      /* unsupported or denied */
    }
  }
  const onVisible = () => void acquire()
  document.addEventListener('visibilitychange', onVisible)
  void acquire()
  return () => {
    released = true
    document.removeEventListener('visibilitychange', onVisible)
    void lock?.release().catch(() => {})
  }
}
