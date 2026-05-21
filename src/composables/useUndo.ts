import { ref } from 'vue'
import { ElMessage } from 'element-plus'

export interface UndoEntry {
  description: string
  undo: () => Promise<void>
}

const stack = ref<UndoEntry[]>([])
const MAX_STACK = 50

export function pushUndo(entry: UndoEntry) {
  stack.value.push(entry)
  if (stack.value.length > MAX_STACK) {
    stack.value.shift()
  }
}

export async function performUndo() {
  const entry = stack.value.pop()
  if (!entry) {
    ElMessage.info('没有可撤销的操作')
    return
  }
  try {
    await entry.undo()
    ElMessage.success(`已撤销: ${entry.description}`)
  } catch (e) {
    ElMessage.error('撤销失败')
    console.error('Undo failed:', e)
  }
}

export function useUndo() {
  return { stack, pushUndo, performUndo }
}
