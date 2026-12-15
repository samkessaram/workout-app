export interface IntervalConfig {
  onSec: number
  offSec: number
  reps: number
}

export const DEFAULT_INTERVAL: IntervalConfig = { onSec: 10, offSec: 60, reps: 6 }
/** Time to get into position before the first rep, so it gets a countdown too. */
export const LEAD_IN_SEC = 5
const COUNTDOWN_SEC = 3

export type Phase = 'ready' | 'on' | 'off' | 'done'
/** count: the 3-2-1 beeps before an "on"; go: the "on" starts; end: the "on" is over. */
export type Cue = 'count' | 'go' | 'end'

export interface Segment {
  phase: Exclude<Phase, 'done'>
  /** 1-based rep this segment belongs to; 0 during the lead-in. */
  rep: number
  startMs: number
  endMs: number
}

export interface IntervalEvent {
  at: number
  cue: Cue
}

export interface Schedule {
  segments: Segment[]
  events: IntervalEvent[]
  totalMs: number
}

/** The whole timeline up front, in ms from the start. The last rep has no "off" after it. */
export function buildSchedule(c: IntervalConfig): Schedule {
  const segments: Segment[] = []
  const events: IntervalEvent[] = []
  let t = 0
  const push = (phase: Segment['phase'], rep: number, sec: number) => {
    segments.push({ phase, rep, startMs: t, endMs: t + sec * 1000 })
    t += sec * 1000
  }
  push('ready', 0, LEAD_IN_SEC)
  for (let rep = 1; rep <= c.reps; rep++) {
    const before = segments[segments.length - 1]
    for (let k = COUNTDOWN_SEC; k >= 1; k--) {
      const at = t - k * 1000
      // A short "off" has no room for the full countdown.
      if (at >= before.startMs && at < t) events.push({ at, cue: 'count' })
    }
    events.push({ at: t, cue: 'go' })
    push('on', rep, c.onSec)
    events.push({ at: t, cue: 'end' })
    if (rep < c.reps && c.offSec > 0) push('off', rep, c.offSec)
  }
  return { segments, events, totalMs: t }
}

export interface IntervalView {
  phase: Phase
  rep: number
  /** Whole seconds left in the current phase. */
  left: number
}

export function intervalView(s: Schedule, elapsedMs: number): IntervalView {
  const seg = s.segments.find((x) => elapsedMs < x.endMs)
  if (!seg) return { phase: 'done', rep: s.segments.at(-1)?.rep ?? 0, left: 0 }
  return { phase: seg.phase, rep: seg.rep, left: Math.ceil((seg.endMs - Math.max(elapsedMs, 0)) / 1000) }
}

/** Cues falling in (fromMs, toMs], in order. */
export function cuesBetween(s: Schedule, fromMs: number, toMs: number): IntervalEvent[] {
  return s.events.filter((e) => e.at > fromMs && e.at <= toMs)
}
