<script lang="ts">
  import type { BodyWeight } from '../lib/db'
  import { dayNum, fmtLb, trendAverage } from '../lib/bodyWeight'

  let { entries }: { entries: BodyWeight[] } = $props()

  const W = 360
  const H = 220
  const L = 40
  const R = 14
  const T = 28
  const B = 26
  const DOTS_UNTIL = 31 // markers read as dots only while there is room; denser series is a bare line

  const showTrend = $derived(entries.length >= 5)
  const trend = $derived(showTrend ? trendAverage(entries) : [])

  const bounds = $derived.by(() => {
    const ws = entries.map((e) => e.weightLb)
    const lo = Math.min(...ws)
    const hi = Math.max(...ws)
    const pad = Math.max(1, (hi - lo) * 0.15)
    const span = hi + pad - (lo - pad)
    const step = [1, 2, 5, 10, 20, 50].find((s) => span / s <= 4) ?? 100
    return { min: Math.floor((lo - pad) / step) * step, max: Math.ceil((hi + pad) / step) * step, step }
  })
  const ticks = $derived.by(() => {
    const out: number[] = []
    for (let v = bounds.min; v <= bounds.max + 1e-9; v += bounds.step) out.push(v)
    return out
  })

  const x0 = $derived(dayNum(entries[0].date))
  const x1 = $derived(dayNum(entries[entries.length - 1].date))
  const xOf = (date: string) => (x1 === x0 ? (L + W - R) / 2 : L + ((dayNum(date) - x0) / (x1 - x0)) * (W - L - R))
  const yOf = (w: number) => T + (1 - (w - bounds.min) / (bounds.max - bounds.min)) * (H - T - B)
  const path = (pts: BodyWeight[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${xOf(p.date).toFixed(1)},${yOf(p.weightLb).toFixed(1)}`).join(' ')

  const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  const fmtShort = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

  let active = $state<number | null>(null)
  // Reset when the data changes under the reader, e.g. a new range or a deleted reading.
  $effect(() => {
    entries
    active = null
  })

  function point(ev: PointerEvent) {
    const svg = ev.currentTarget as SVGSVGElement
    const rect = svg.getBoundingClientRect()
    const x = ((ev.clientX - rect.left) / rect.width) * W
    let best = 0
    entries.forEach((e, i) => {
      if (Math.abs(xOf(e.date) - x) < Math.abs(xOf(entries[best].date) - x)) best = i
    })
    active = best
  }

  const tipX = $derived(active === null ? 0 : Math.min(W - R - 70, Math.max(L, xOf(entries[active].date) - 70)))
</script>

<div class="chart">
  <svg
    viewBox="0 0 {W} {H}"
    role="img"
    aria-label={`Body weight, ${entries.length} readings from ${fmtDate(entries[0].date)} to ${fmtDate(entries[entries.length - 1].date)}, ${fmtLb(entries[0].weightLb)} to ${fmtLb(entries[entries.length - 1].weightLb)}`}
    onpointerdown={point}
    onpointermove={point}
    onpointerleave={(ev) => ev.pointerType === 'mouse' && (active = null)}
  >
    {#each ticks as t (t)}
      <line class="grid" x1={L} x2={W - R} y1={yOf(t)} y2={yOf(t)} />
      <text class="muted" x={L - 6} y={yOf(t) + 4} text-anchor="end">{t}</text>
    {/each}
    <text class="muted" x={L} y={H - 6} text-anchor="start">{fmtShort(entries[0].date)}</text>
    {#if entries.length > 1}
      <text class="muted" x={W - R} y={H - 6} text-anchor="end">{fmtShort(entries[entries.length - 1].date)}</text>
    {/if}

    {#if showTrend}<path class="trend" d={path(trend)} />{/if}
    {#if entries.length > 1}<path class="line" d={path(entries)} />{/if}
    {#if entries.length <= DOTS_UNTIL}
      {#each entries as e (e.date)}
        <circle class="dot" cx={xOf(e.date)} cy={yOf(e.weightLb)} r="4" />
      {/each}
    {/if}

    {#if active !== null}
      {@const e = entries[active]}
      <line class="cross" x1={xOf(e.date)} x2={xOf(e.date)} y1={T - 6} y2={H - B} />
      <circle class="dot hot" cx={xOf(e.date)} cy={yOf(e.weightLb)} r="5" />
      <g transform="translate({tipX}, 2)">
        <rect class="tip" width="140" height="22" rx="6" />
        <text class="tiptext" x="70" y="15" text-anchor="middle">{fmtShort(e.date)} · {fmtLb(e.weightLb)}</text>
      </g>
    {/if}
  </svg>
  {#if showTrend}
    <div class="legend text-base-content/60 text-sm">
      <span><svg width="22" height="8" aria-hidden="true"><line class="line" x1="0" x2="22" y1="4" y2="4" /></svg> Weight</span>
      <span><svg width="22" height="8" aria-hidden="true"><line class="trend" x1="0" x2="22" y1="4" y2="4" /></svg> 7-day average</span>
    </div>
  {/if}
</div>

<style>
  .chart {
    --line: color-mix(in oklab, var(--color-primary) 65%, var(--color-base-content));
    --ink: color-mix(in oklab, var(--color-base-content) 60%, transparent);
  }
  svg { width: 100%; height: auto; display: block; touch-action: pan-y; }
  .grid { stroke: color-mix(in oklab, var(--color-base-content) 12%, transparent); stroke-width: 1; }
  .muted { fill: var(--ink); font-size: 11px; }
  .line { stroke: var(--line); stroke-width: 2; fill: none; stroke-linejoin: round; stroke-linecap: round; }
  .trend { stroke: var(--ink); stroke-width: 2; fill: none; stroke-dasharray: 5 4; stroke-linecap: round; }
  .dot { fill: var(--line); stroke: var(--color-base-100); stroke-width: 2; }
  .cross { stroke: var(--ink); stroke-width: 1; }
  .tip { fill: var(--color-base-100); stroke: color-mix(in oklab, var(--color-base-content) 25%, transparent); }
  .tiptext { fill: var(--color-base-content); font-size: 12px; }
  .legend { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin-top: 0.25rem; }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; white-space: nowrap; }
  .legend svg { flex: none; width: 22px; }
</style>
