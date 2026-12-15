<script lang="ts">
  import { db, type Exercise, type Routine, type Session } from '../lib/db'
  import { repChips, weightChips, type ExerciseSession } from '../lib/history'
  import { restFor } from '../lib/rest'
  import { startRest } from '../lib/rest.svelte'
  import type { Suggestion } from '../lib/engine/types'
  import { recordActual } from '../lib/coach'
  import { CFG } from '../lib/engine/config'
  import { needsBaselineQuestion } from '../lib/history'
  import { addSet, answerBaseline, setsFor, workingSets } from '../lib/sessions'
  import { prefs } from '../lib/settings.svelte'
  import { fmtTarget, stageLabel } from '../lib/suggestionText'
  import { convert, fmtWeight, stepIn } from '../lib/units'
  import Chips from './Chips.svelte'
  import SetRow from './SetRow.svelte'
  import Strip from './Strip.svelte'

  let {
    exercise,
    session,
    history,
    suggestion,
    routine,
    allHistory = [],
  }: {
    exercise: Exercise
    session: Session
    history: ExerciseSession[]
    suggestion?: Suggestion
    routine?: Routine
    /** Unfiltered history (no Baseline split), for the once-per-Location baseline question. */
    allHistory?: ExerciseSession[]
  } = $props()

  const unit = $derived(prefs.unit)
  const step = $derived(stepIn(exercise, unit))
  const chips = $derived(weightChips(history, exercise, unit, suggestion?.weight ?? undefined))
  const recReps = $derived(suggestion?.reps ?? Math.round((exercise.repMin + exercise.repMax) / 2))
  const reps = $derived(
    [...new Set([...repChips(exercise.repMin, exercise.repMax), recReps])].sort((a, b) => a - b),
  )

  // Picked values override the recommendation until a Set is logged.
  let pickedWeight = $state<number | undefined>()
  let pickedReps = $state<number | undefined>()
  let warmup = $state(false)
  let error = $state('')
  let askBaseline = $state(false)

  const weight = $derived(pickedWeight ?? chips.recommended ?? 0)
  const repCount = $derived(pickedReps ?? recReps)
  const canLog = $derived(repCount >= 1)

  async function log() {
    try {
      const firstWorking = !warmup && workingSets(setsFor(session, exercise.id!)).length === 0
      const added = await addSet(session.id!, { exerciseId: exercise.id!, weight, unit, reps: repCount, warmup })
      const secs = restFor({ ...session, sets: [...session.sets, added] }, routine, added, exercise.restCategory)
      if (secs !== null) startRest(secs)
      pickedWeight = weight
      pickedReps = repCount
      warmup = false
      error = ''
      if (firstWorking && suggestion) {
        askBaseline = needsBaselineQuestion({
          history: allHistory,
          location: session.location,
          suggestedWeight: suggestion.weight,
          firstSetWeight: convert(added.weight, added.unit, suggestion.unit),
          alreadyAnswered: session.baselineAnswers?.[exercise.id!] !== undefined,
          threshold: CFG.baselineDeviation,
        })
      }
      await recordActual(session.id!, exercise.id!, db)
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    }
  }

  const logged = $derived(setsFor(session, exercise.id!))
</script>

<div class="grid grid-cols-1 gap-3">
  {#if suggestion}
    <div class="card card-border bg-base-100 p-4 grid grid-cols-1 gap-1">
      <div><strong>Suggestion</strong> <span class="text-base-content/60 text-sm">· {stageLabel(suggestion.stage)}</span></div>
      <div class="text-lg">{fmtTarget(suggestion)}</div>
      <div class="text-base-content/60 text-sm">{suggestion.reason}</div>
    </div>
  {/if}
  {#if chips.options.length > 0}
    <div>
      <div class="label whitespace-normal mb-1">Weight</div>
      <Chips
        options={chips.options}
        selected={weight}
        recommended={chips.recommended}
        onpick={(w) => (pickedWeight = w)}
        fmt={(w) => fmtWeight(w, unit)}
      />
    </div>
  {:else if !suggestion}
    <p class="text-base-content/60 text-sm">No history for this Exercise yet. Pick a conservative weight.</p>
  {/if}

  <Strip value={weight} {step} onchange={(w) => (pickedWeight = w)} fmt={(w) => String(w)} />
  <button class="btn" class:btn-primary={weight === 0} aria-pressed={weight === 0} onclick={() => (pickedWeight = 0)}>Bodyweight (no added weight)</button>

  <div>
    <div class="label whitespace-normal mb-1">Reps</div>
    <Chips options={reps} selected={repCount} recommended={recReps} onpick={(r) => (pickedReps = r)} />
  </div>
  <Strip value={repCount} step={1} min={1} onchange={(r) => (pickedReps = r)} />

  <div class="flex flex-wrap items-center gap-2">
    <button class="btn" class:btn-primary={warmup} aria-pressed={warmup} onclick={() => (warmup = !warmup)}>Warmup</button>
    <button class="btn btn-primary grow" disabled={!canLog} onclick={log}>
      Log {warmup ? 'warmup' : 'set'} · {fmtWeight(weight, unit)} × {repCount}
    </button>
  </div>
  {#if error}<p class="text-error" role="alert">{error}</p>{/if}

  {#if askBaseline}
    <div class="card card-border bg-base-100 p-4 grid grid-cols-1 gap-3" role="alertdialog">
      <div>That was well off the Suggestion, and it's your first time on this Exercise at <strong>{session.location}</strong>.</div>
      <div class="flex flex-wrap items-center gap-2">
        <button class="btn grow" onclick={() => { askBaseline = false; answerBaseline(session.id!, exercise.id!, 'same') }}>Same as before</button>
        <button class="btn btn-primary grow" onclick={() => { askBaseline = false; answerBaseline(session.id!, exercise.id!, 'new') }}>Feels different (new baseline here)</button>
      </div>
    </div>
  {/if}

  {#if logged.length}
    <div class="card card-border bg-base-100 p-4">
      {#each logged as s, i (s.id)}
        <SetRow
          set={s}
          sessionId={session.id!}
          {exercise}
          label={s.warmup ? 'Warmup' : `Set ${logged.slice(0, i + 1).filter((x) => !x.warmup).length}`}
        />
      {/each}
    </div>
  {/if}
</div>
