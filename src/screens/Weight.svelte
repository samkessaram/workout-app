<script lang="ts">
  import { liveQuery } from 'dexie'
  import Chips from '../components/Chips.svelte'
  import WeightChart from '../components/WeightChart.svelte'
  import { deleteWeight, fmtLb, inRange, listWeights, logWeight, parseWeight, RANGES, type Range } from '../lib/bodyWeight'
  import { todayStr } from '../lib/sessions'
  import { offerUndo } from '../lib/undo.svelte'

  const all = liveQuery(() => listWeights())

  let date = $state(todayStr())
  let text = $state('')
  let range = $state<Range>('90d')
  let message = $state('')
  let error = $state('')
  let showAll = $state(false)

  const entries = $derived($all ?? [])
  const visible = $derived(inRange(entries, range, todayStr()))
  const recent = $derived([...entries].reverse().slice(0, showAll ? undefined : 7))
  const last = $derived(entries.at(-1))
  const summary = $derived.by(() => {
    if (!visible.length) return ''
    const now = fmtLb(visible[visible.length - 1].weightLb)
    if (visible.length < 2) return `Latest ${now}`
    const change = visible[visible.length - 1].weightLb - visible[0].weightLb
    const sign = change > 0 ? '+' : change < 0 ? '−' : ''
    return `Latest ${now} · ${sign}${fmtLb(Math.abs(change))} over this range`
  })

  async function log(ev: SubmitEvent) {
    ev.preventDefault()
    const w = parseWeight(text)
    if (w === null) {
      error = 'Enter your weight in lb, like 183.4'
      message = ''
      return
    }
    try {
      const replaced = await logWeight(date, w)
      message = `${replaced ? 'Updated' : 'Logged'} ${fmtLb(w)} for ${date}`
      error = ''
      text = ''
      date = todayStr()
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
      message = ''
    }
  }

  async function remove(d: string) {
    offerUndo('Weight entry', await deleteWeight(d))
  }
</script>

<h1>Weight</h1>

<form class="grid grid-cols-1 gap-3" onsubmit={log}>
  <div class="flex gap-2">
    <input
      class="input grow"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      enterkeyhint="done"
      placeholder={last ? `${last.weightLb}` : 'Weight'}
      aria-label="Weight in lb"
      bind:value={text}
    />
    <span class="self-center text-base-content/60">lb</span>
    <input class="input" type="date" aria-label="Date" max={todayStr()} bind:value={date} />
  </div>
  <button class="btn btn-primary btn-block" type="submit" disabled={!text.trim() || !date}>Log weight</button>
  {#if message}<p class="text-base-content/60 text-sm" role="status">{message}</p>{/if}
  {#if error}<p class="text-error" role="alert">{error}</p>{/if}
</form>

{#if entries.length}
  <h2>Progress</h2>
  <Chips options={[...RANGES]} selected={range} onpick={(r) => (range = r)} fmt={(r) => (r === 'all' ? 'All' : r)} />
  {#if visible.length}
    <p class="text-base-content/60 text-sm" style="margin:0.75rem 0 0.25rem">
      {summary}
    </p>
    <WeightChart entries={visible} />
  {:else}
    <p class="text-base-content/60 text-sm" style="margin-top:0.75rem">No readings in this range.</p>
  {/if}

  <h2>Readings</h2>
  <div class="grid grid-cols-1 gap-2">
    {#each recent as e (e.date)}
      <div class="flex items-center gap-2">
        <div class="grow">{e.date}</div>
        <div class="tabular-nums">{fmtLb(e.weightLb)}</div>
        <button class="btn btn-error btn-outline btn-sm" aria-label={`Delete ${e.date}`} onclick={() => remove(e.date)}>✕</button>
      </div>
    {/each}
    {#if entries.length > 7}
      <button class="btn btn-block" onclick={() => (showAll = !showAll)}>{showAll ? 'Show fewer' : `Show all ${entries.length}`}</button>
    {/if}
  </div>
{:else}
  <p class="text-base-content/60 text-sm" style="margin-top:1rem">Log a weight to start your graph.</p>
{/if}
