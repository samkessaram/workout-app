<script lang="ts">
  import { onMount } from 'svelte'
  import { dismissMilestone, unseenMilestones, type Milestone } from '../lib/milestones'
  import { todayStr } from '../lib/sessions'

  let milestones = $state<Milestone[]>([])
  onMount(async () => (milestones = await unseenMilestones(todayStr())))

  async function dismiss(key: string) {
    milestones = milestones.filter((m) => m.key !== key)
    await dismissMilestone(key)
  }
</script>

{#each milestones as m (m.key)}
  <div class="card card-border bg-base-100 p-4 flex-row flex-wrap items-center gap-2" role="status">
    <span aria-hidden="true">🎉</span>
    <span class="grow">{m.message}</span>
    <button class="btn" aria-label="Dismiss" onclick={() => dismiss(m.key)}>✕</button>
  </div>
{/each}
