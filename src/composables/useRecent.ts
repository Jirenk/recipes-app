import { ref } from 'vue'

const STORAGE_KEY = 'recipes-app-recent'
const MAX_RECENT = 12

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : []
  } catch {
    return []
  }
}

const recentIds = ref<string[]>(readRecent())

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recentIds.value))
}

export function useRecent() {
  function markCooked(id: string) {
    recentIds.value = [id, ...recentIds.value.filter(item => item !== id)].slice(0, MAX_RECENT)
    persist()
  }

  return {
    recentIds,
    markCooked,
  }
}
