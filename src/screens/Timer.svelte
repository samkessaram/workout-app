<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import Strip from '../components/Strip.svelte'
  import { holdWakeLock, tone, unlockAudio } from '../lib/feedback'
  import {
    buildSchedule, cuesBetween, DEFAULT_INTERVAL, intervalView, LEAD_IN_SEC, type Cue, type IntervalConfig, type Schedule,
  } from '../lib/interval'
  import { fmtClock } from '../lib/rest'
  import { getSetting, setSetting } from '../lib/settings.svelte'

  let config = $state<IntervalConfig>({ ...DEFAULT_INTERVAL })
  let schedule = $state<Schedule | null>(null)
  let startedAt = 0
  let lastElapsed = -1
  let now = $state(0)
  let timer: ReturnType<typeof setInterval> | undefined
  let releaseWakeLock = () => {}

  onMount(async () => (config = { ...DEFAULT_INTERVAL, ...(await getSetting<Partial<IntervalConfig>>('intervalConfig', {})) }))
  onDestroy(stop)

  const total = $derived(buildSchedule(config).totalMs / 1000)
  const view = $derived(schedule ? intervalView(schedule, now - startedAt) : null)

  function play(cue: Cue) {
    if (cue === 'count') tone(660, 0.12)
    else if (cue === 'go') tone(990, 0.45)
    else tone(440, 0.7)
    try {
      navigator.vibrate?.(cue === 'count' ? 40 : 200)
    } catch {
      /* blocked */
    }
  }

  function tick() {
    if (!schedule) return
    now = Date.now()
    const elapsed = now - startedAt
    // Cues missed while the app was in the background are skipped rather than played in a burst.
    for (const e of cuesBetween(schedule, lastElapsed, elapsed)) if (elapsed - e.at < 1000) play(e.cue)
    lastElapsed = elapsed
    if (elapsed >= schedule.totalMs) finish()
  }

  function start() {
    unlockAudio()
    void setSetting('intervalConfig', $state.snapshot(config))
    schedule = buildSchedule(config)
    startedAt = Date.now()
    now = startedAt
    lastElapsed = -1
    releaseWakeLock = holdWakeLock()
    timer = setInterval(tick, 100)
  }

  /** Stops ticking but keeps the "done" view up. */
  function finish() {
    clearInterval(timer)
    releaseWakeLock()
  }

  function stop() {
    finish()
    schedule = null
  }

  const label = { ready: 'Get ready', on: 'On', off: 'Off', done: 'Done' } as const
</script>

<h1>Timer</h1>

{#if schedule && view}
  <div
    class="card card-border p-6 grid grid-cols-1 gap-2 text-center"
    class:bg-primary={view.phase === 'on'}
    class:text-primary-content={view.phase === 'on'}
    class:bg-base-100={view.phase !== 'on'}
    role="timer"
    aria-live="off"
  >
    <div class="text-lg">{label[view.phase]}</div>
    <div class="tabular-nums" style="font-size:5rem;line-height:1">{view.phase === 'done' ? '✓' : fmtClock(view.left)}</div>
    <div class:opacity-70={view.phase === 'on'} class="text-sm">
      {view.phase === 'ready' ? `Starting in ${LEAD_IN_SEC}s` : `Rep ${view.rep} of ${config.reps}`}
    </div>
  </div>
  <button class="btn btn-block" style="margin-top:1rem" onclick={stop}>{view.phase === 'done' ? 'Back' : 'Stop'}</button>
{:else}
  <div class="grid grid-cols-1 gap-3">
    <div>
      <div class="label whitespace-normal mb-1">On (seconds)</div>
      <Strip value={config.onSec} step={1} min={1} onchange={(n) => (config.onSec = n)} />
    </div>
    <div>
      <div class="label whitespace-normal mb-1">Off (seconds)</div>
      <Strip value={config.offSec} step={5} min={0} onchange={(n) => (config.offSec = n)} />
    </div>
    <div>
      <div class="label whitespace-normal mb-1">Reps</div>
      <Strip value={config.reps} step={1} min={1} onchange={(n) => (config.reps = n)} />
    </div>
    <p class="text-base-content/60 text-sm">
      {config.reps} × {config.onSec}s on{config.offSec ? `, ${config.offSec}s off` : ''} · {fmtClock(total)} including a {LEAD_IN_SEC}s
      get-ready. Beeps count 3-2-1 before each on, sound as it starts, and again when it ends.
    </p>
    <button class="btn btn-primary btn-block" onclick={start}>Start</button>
  </div>
{/if}
