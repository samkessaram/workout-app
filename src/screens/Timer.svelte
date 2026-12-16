<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import DurationStrip from '../components/DurationStrip.svelte'
  import Strip from '../components/Strip.svelte'
  import { holdWakeLock, tone, unlockAudio } from '../lib/feedback'
  import {
    buildSchedule, cuesBetween, DEFAULT_INTERVAL, intervalView, LEAD_IN_SEC, type Cue, type IntervalConfig, type Schedule,
  } from '../lib/interval'
  import { fmtClock } from '../lib/rest'
  import { getSetting, setSetting } from '../lib/settings.svelte'
  import { deletePreset, loadPresets, savePreset, type TimerPreset } from '../lib/timerPresets'

  let config = $state<IntervalConfig>({ ...DEFAULT_INTERVAL })
  let schedule = $state<Schedule | null>(null)
  let presets = $state<TimerPreset[]>([])
  let name = $state('')
  let confirmDeleteId = $state<string | null>(null)
  let error = $state('')
  let startedAt = 0
  let lastElapsed = -1
  let now = $state(0)
  let timer: ReturnType<typeof setInterval> | undefined
  let releaseWakeLock = () => {}

  onMount(async () => {
    config = { ...DEFAULT_INTERVAL, ...(await getSetting<Partial<IntervalConfig>>('intervalConfig', {})) }
    presets = await loadPresets()
  })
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

  function load(p: TimerPreset) {
    config = { onSec: p.onSec, offSec: p.offSec, reps: p.reps }
    name = p.name
    error = ''
  }

  async function save() {
    try {
      presets = await savePreset(name, $state.snapshot(config))
      error = ''
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    }
  }

  async function remove(id: string) {
    presets = await deletePreset(id)
    confirmDeleteId = null
  }

  const summary = (c: IntervalConfig) => `${c.reps} × ${c.onSec}s on${c.offSec ? `, ${c.offSec}s off` : ''}`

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
  {#if view.phase === 'done'}
    <div class="flex gap-2" style="margin-top:1rem">
      <button class="btn grow" onclick={stop}>Back</button>
      <button class="btn btn-primary grow" onclick={start}>Reset</button>
    </div>
  {:else}
    <button class="btn btn-block" style="margin-top:1rem" onclick={stop}>Stop</button>
  {/if}
{:else}
  <div class="grid grid-cols-1 gap-3">
    {#if presets.length}
      <div>
        <div class="label whitespace-normal mb-1">Saved timers</div>
        <div class="grid grid-cols-1 gap-2">
          {#each presets as p (p.id)}
            {#if confirmDeleteId === p.id}
              <div class="card card-border bg-base-100 p-3 flex-row flex-wrap items-center gap-2" role="alertdialog">
                <div class="grow">Delete {p.name}?</div>
                <button class="btn" onclick={() => (confirmDeleteId = null)}>Cancel</button>
                <button class="btn btn-error" onclick={() => remove(p.id)}>Delete</button>
              </div>
            {:else}
              <div class="flex gap-2">
                <button class="btn grow justify-start" class:btn-primary={name === p.name} onclick={() => load(p)}>
                  {p.name} <span class="opacity-70 text-sm">· {summary(p)}</span>
                </button>
                <button class="btn btn-error btn-outline" aria-label={`Delete ${p.name}`} onclick={() => (confirmDeleteId = p.id)}>✕</button>
              </div>
            {/if}
          {/each}
        </div>
      </div>
    {/if}
    <div>
      <div class="label whitespace-normal mb-1">On</div>
      <DurationStrip value={config.onSec} min={1} onchange={(n) => (config.onSec = n)} />
    </div>
    <div>
      <div class="label whitespace-normal mb-1">Off</div>
      <DurationStrip value={config.offSec} secStep={5} onchange={(n) => (config.offSec = n)} />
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
    <div class="flex gap-2">
      <input class="input grow" placeholder="Name this timer, e.g. Dead hangs" aria-label="Timer name" bind:value={name} />
      <button class="btn" disabled={!name.trim()} onclick={save}>Save</button>
    </div>
    {#if error}<p class="text-error" role="alert">{error}</p>{/if}
  </div>
{/if}
