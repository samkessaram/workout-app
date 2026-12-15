import { describe, expect, it } from 'vitest'
import { buildSchedule, cuesBetween, intervalView, LEAD_IN_SEC } from './interval'

const sec = (n: number) => n * 1000

describe('interval timer schedule', () => {
  const s = buildSchedule({ onSec: 10, offSec: 60, reps: 3 })

  it('runs lead-in, then on/off for each rep, with no off after the last', () => {
    expect(s.segments.map((x) => [x.phase, x.rep, x.endMs - x.startMs])).toEqual([
      ['ready', 0, sec(LEAD_IN_SEC)],
      ['on', 1, sec(10)],
      ['off', 1, sec(60)],
      ['on', 2, sec(10)],
      ['off', 2, sec(60)],
      ['on', 3, sec(10)],
    ])
    expect(s.totalMs).toBe(sec(5 + 10 + 60 + 10 + 60 + 10))
  })

  it('counts 3-2-1, goes, and ends each on, including the first and last', () => {
    const first = cuesBetween(s, -1, sec(15))
    expect(first.map((e) => [e.cue, e.at])).toEqual([
      ['count', sec(2)], ['count', sec(3)], ['count', sec(4)], ['go', sec(5)], ['end', sec(15)],
    ])
    const last = cuesBetween(s, sec(145), s.totalMs)
    expect(last.map((e) => e.cue)).toEqual(['end'])
    expect(s.events.filter((e) => e.cue === 'end')).toHaveLength(3)
    expect(s.events.filter((e) => e.cue === 'go')).toHaveLength(3)
    expect(s.events.filter((e) => e.cue === 'count')).toHaveLength(9)
  })

  it('counts down in the final seconds of the off, not the start of the on', () => {
    const counts = cuesBetween(s, sec(15), sec(80)).filter((e) => e.cue === 'count')
    expect(counts.map((e) => e.at)).toEqual([sec(72), sec(73), sec(74)])
  })

  it('reports phase, rep and whole seconds left', () => {
    expect(intervalView(s, 0)).toEqual({ phase: 'ready', rep: 0, left: 5 })
    expect(intervalView(s, sec(5))).toEqual({ phase: 'on', rep: 1, left: 10 })
    expect(intervalView(s, sec(14) + 100)).toEqual({ phase: 'on', rep: 1, left: 1 })
    expect(intervalView(s, sec(15))).toEqual({ phase: 'off', rep: 1, left: 60 })
    expect(intervalView(s, s.totalMs)).toMatchObject({ phase: 'done', rep: 3 })
  })

  it('skips countdown beeps that do not fit in a short off', () => {
    const short = buildSchedule({ onSec: 5, offSec: 2, reps: 2 })
    const counts = short.events.filter((e) => e.cue === 'count').map((e) => e.at)
    // lead-in gets all 3; the 2s off only has room for 2
    expect(counts).toEqual([sec(2), sec(3), sec(4), sec(10), sec(11)])
  })

  it('goes straight into the next rep when there is no off', () => {
    const back = buildSchedule({ onSec: 5, offSec: 0, reps: 2 })
    expect(back.segments.map((x) => x.phase)).toEqual(['ready', 'on', 'on'])
  })
})
