import { restoreFromTrash } from './trash'

export const UNDO_MS = 10_000

// Wrapped in an object because a module-level $state can't be reassigned from outside.
export const toast = $state<{ current: { message: string; trashId: number } | null }>({ current: null })

let timer: ReturnType<typeof setTimeout> | undefined

/** Shows an Undo toast for a delete that was just put in the trash. */
export function offerUndo(message: string, trashId: number): void {
  clearTimeout(timer)
  toast.current = { message, trashId }
  timer = setTimeout(dismissUndo, UNDO_MS)
}

export function dismissUndo(): void {
  clearTimeout(timer)
  toast.current = null
}

export async function runUndo(): Promise<void> {
  const t = toast.current
  dismissUndo()
  if (t) await restoreFromTrash(t.trashId)
}
