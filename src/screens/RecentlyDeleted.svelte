<script lang="ts">
  import { liveQuery } from 'dexie'
  import { listTrash, restoreFromTrash, TRASH_DAYS } from '../lib/trash'

  let { onback }: { onback: () => void } = $props()

  const items = liveQuery(() => listTrash())
</script>

<div class="flex flex-wrap items-center gap-2">
  <button class="btn" onclick={onback}>‹ Settings</button>
  <h1 class="grow" style="margin:0">Recently deleted</h1>
</div>
<p class="text-base-content/60 text-sm">Deleted Sessions, Exercises and Routines are kept for {TRASH_DAYS} days, then gone for good.</p>

<div class="grid grid-cols-1 gap-3" style="margin-top:1rem">
  {#each $items ?? [] as t (t.id)}
    <div class="card card-border bg-base-100 p-4 flex-row flex-wrap items-center gap-2">
      <div class="grow">
        <div>{t.label}</div>
        <div class="text-base-content/60 text-sm">{new Date(t.deletedAt).toLocaleString()}</div>
      </div>
      <button class="btn btn-primary" onclick={() => restoreFromTrash(t.id!)}>Restore</button>
    </div>
  {:else}
    <p class="text-base-content/60 text-sm">Nothing deleted recently.</p>
  {/each}
</div>
