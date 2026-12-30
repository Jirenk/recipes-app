import { computed, ref } from 'vue'

const STORAGE_KEY = 'recipes-app-favorites'

function readFavorites(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : []
  } catch {
    return []
  }
}

const favoriteIds = ref<string[]>(readFavorites())

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(favoriteIds.value))
}

export function useFavorites() {
  const favoriteSet = computed(() => new Set(favoriteIds.value))

  function isFavorite(id: string) {
    return favoriteSet.value.has(id)
  }

  function toggleFavorite(id: string) {
    if (favoriteSet.value.has(id)) {
      favoriteIds.value = favoriteIds.value.filter(item => item !== id)
    } else {
      favoriteIds.value = [...favoriteIds.value, id]
    }
    persist()
  }

  return {
    favoriteIds,
    isFavorite,
    toggleFavorite,
  }
}
