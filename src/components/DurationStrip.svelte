<script lang="ts">
  import Strip from './Strip.svelte'

  let {
    value,
    secStep = 1,
    min = 0,
    onchange,
  }: {
    value: number
    secStep?: number
    min?: number
    onchange: (n: number) => void
  } = $props()

  const minutes = $derived(Math.floor(value / 60))
  const seconds = $derived(value % 60)
  const set = (m: number, s: number) => onchange(Math.max(min, m * 60 + s))
</script>

<div class="grid grid-cols-1 gap-2">
  <div>
    <div class="label whitespace-normal mb-1 text-xs">min</div>
    <Strip value={minutes} step={1} min={0} max={99} onchange={(m) => set(m, seconds)} />
  </div>
  <div>
    <div class="label whitespace-normal mb-1 text-xs">sec</div>
    <Strip value={seconds} step={secStep} min={0} max={59} onchange={(s) => set(minutes, s)} />
  </div>
</div>
