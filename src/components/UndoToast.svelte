<script lang="ts">
  import { runUndo, toast } from '../lib/undo.svelte'
</script>

{#if toast.current}
  <div class="toast toast-center" style="bottom:calc(5rem + env(safe-area-inset-bottom));z-index:50" role="status">
    <div class="alert">
      <span>{toast.current.message} deleted</span>
      <button class="btn btn-sm btn-primary" onclick={runUndo}>Undo</button>
    </div>
  </div>
{/if}
