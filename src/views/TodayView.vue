<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import RecipeCard from '../components/RecipeCard.vue'
import type { MealIdea, RecipeMeta, SeasonalNote } from '../utils/recipes'
import { fetchIndex, fetchMealIdeas, fetchPending } from '../utils/recipes'
import { useFavorites } from '../composables/useFavorites'

const router = useRouter()
const { isFavorite } = useFavorites()

const recipes = ref<RecipeMeta[]>([])
const ideas = ref<MealIdea[]>([])
const seasonal = ref<SeasonalNote | null>(null)
const loading = ref(true)
const error = ref('')
const preferSeasonal = ref(true)
const preferFavorite = ref(false)
const suggestion = ref<RecipeMeta | null>(null)
const lastId = ref('')

const month = new Date().getMonth() + 1

onMounted(async () => {
  try {
    const [index, mealIdeas, pending] = await Promise.all([
      fetchIndex(),
      fetchMealIdeas(),
      fetchPending().catch(() => []),
    ])
    const incompleteIds = new Set(
      pending.filter(item => item.status === 'incomplete' && item.recipeId).map(item => item.recipeId as string),
    )
    recipes.value = index.filter(recipe => recipe.category !== '酱料' && !incompleteIds.has(recipe.id))
    ideas.value = mealIdeas.ideas
    seasonal.value = mealIdeas.seasonal.find(item => item.month === month) ?? null
    pickRecipe()
  } catch {
    error.value = '加载推荐失败，请返回重试'
  } finally {
    loading.value = false
  }
})

const seasonalRecipes = computed(() => {
  const keywords = seasonal.value?.keywords ?? []
  if (!keywords.length) return []
  return recipes.value.filter(recipe => matchesKeywords(recipe, keywords))
})

const favoriteRecipes = computed(() => recipes.value.filter(recipe => isFavorite(recipe.id)))

const poolLabel = computed(() => {
  if (preferFavorite.value && favoriteRecipes.value.length) return '从收藏里抽'
  if (preferSeasonal.value && seasonalRecipes.value.length) return '优先时令菜'
  return '从全部菜谱里抽'
})

function matchesKeywords(recipe: RecipeMeta, keywords: string[]) {
  const haystack = [recipe.title, recipe.category, ...recipe.tags, ...(recipe.ingredients ?? [])].join(' ')
  return keywords.some(keyword => haystack.includes(keyword))
}

function currentPool(): RecipeMeta[] {
  if (preferFavorite.value && favoriteRecipes.value.length) return favoriteRecipes.value
  if (preferSeasonal.value && seasonalRecipes.value.length) return seasonalRecipes.value
  return recipes.value
}

function pickRecipe() {
  const pool = currentPool()
  if (!pool.length) {
    suggestion.value = null
    return
  }
  const candidates = pool.length > 1 ? pool.filter(recipe => recipe.id !== lastId.value) : pool
  const next = candidates[Math.floor(Math.random() * candidates.length)]
  suggestion.value = next
  lastId.value = next.id
}

function toggleSeasonal() {
  preferSeasonal.value = !preferSeasonal.value
  if (preferSeasonal.value) preferFavorite.value = false
  pickRecipe()
}

function toggleFavoritePool() {
  preferFavorite.value = !preferFavorite.value
  if (preferFavorite.value) preferSeasonal.value = false
  pickRecipe()
}

function openIdea(idea: MealIdea) {
  if (idea.recipeId) {
    router.push(`/recipe/${idea.recipeId}`)
  }
}
</script>

<template>
  <div class="today-page">
    <div class="top-bar">
      <div class="top-bar-inner">
        <button class="back-btn" @click="router.push('/')">←</button>
        <span class="top-bar-title">今天吃什么</span>
      </div>
    </div>

    <div class="container today-body">
      <div v-if="loading" class="loading-state">
        <div class="loading-spinner"></div>
        <p>加载中…</p>
      </div>

      <div v-else-if="error" class="error-state">
        <p>{{ error }}</p>
      </div>

      <template v-else>
        <section v-if="seasonal" class="today-season card">
          <p class="today-season__label">本月时令 · {{ seasonal.label }}</p>
          <p class="today-season__items">{{ seasonal.items.join('、') }}</p>
          <p v-if="seasonalRecipes.length" class="today-season__hint">
            现有菜谱里能对上 {{ seasonalRecipes.length }} 道
          </p>
          <p v-else class="today-season__hint">时令食材还没有对应菜谱，先从现有菜里抽一道。</p>
        </section>

        <div class="today-actions">
          <button
            v-if="seasonalRecipes.length"
            class="today-chip"
            :class="{ active: preferSeasonal }"
            @click="toggleSeasonal"
          >时令优先</button>
          <button
            class="today-chip"
            :class="{ active: preferFavorite }"
            :disabled="!favoriteRecipes.length"
            @click="toggleFavoritePool"
          >只抽收藏{{ favoriteRecipes.length ? ` ${favoriteRecipes.length}` : '' }}</button>
        </div>

        <p class="today-pool">{{ poolLabel }}</p>

        <div v-if="suggestion" class="today-pick">
          <RecipeCard :recipe="suggestion" />
          <div class="today-pick__buttons">
            <button class="btn-primary today-pick__reroll" @click="pickRecipe">换一道</button>
            <button class="today-pick__open" @click="router.push(`/recipe/${suggestion.id}`)">打开菜谱</button>
          </div>
        </div>

        <div v-else class="error-state">
          <p>暂时没有可推荐的菜谱</p>
        </div>

        <section class="today-ideas">
          <h2 class="today-ideas__title">菜单灵感</h2>
          <p class="today-ideas__intro">来自以前记下的菜单。已有菜谱的可以直接打开，其余先当备选。</p>
          <div class="today-ideas__list">
            <button
              v-for="idea in ideas"
              :key="idea.title"
              class="today-idea"
              :class="{ linked: !!idea.recipeId }"
              :disabled="!idea.recipeId"
              @click="openIdea(idea)"
            >{{ idea.title }}</button>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.today-page {
  min-height: 100vh;
  padding-bottom: calc(24px + env(safe-area-inset-bottom, 0));
}

.today-body {
  padding-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.today-season {
  padding: 16px;
}

.today-season__label {
  font-size: 13px;
  color: var(--primary);
  font-weight: 700;
  margin-bottom: 6px;
}

.today-season__items {
  font-size: 20px;
  font-weight: 800;
  color: var(--text);
}

.today-season__hint {
  margin-top: 8px;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.today-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.today-chip {
  padding: 5px 14px;
  border-radius: 20px;
  font-size: 13px;
  border: 1.5px solid var(--border);
  color: var(--text-secondary);
  background: var(--card);
}

.today-chip.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
  font-weight: 600;
}

.today-chip:disabled {
  opacity: 0.45;
}

.today-pool {
  font-size: 13px;
  color: var(--text-secondary);
}

.today-pick {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.today-pick__buttons {
  display: flex;
  gap: 10px;
}

.today-pick__reroll,
.today-pick__open {
  flex: 1;
  height: 44px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
}

.today-pick__reroll {
  background: var(--primary);
  color: #fff;
}

.today-pick__open {
  background: var(--card);
  border: 1.5px solid var(--border);
  color: var(--text);
}

.today-ideas__title {
  font-size: 18px;
  font-weight: 700;
  margin-bottom: 6px;
}

.today-ideas__intro {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
  margin-bottom: 12px;
}

.today-ideas__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.today-idea {
  padding: 6px 12px;
  border-radius: 16px;
  font-size: 13px;
  background: var(--card);
  border: 1.5px solid var(--border);
  color: var(--text-secondary);
}

.today-idea.linked {
  color: var(--primary);
  border-color: rgba(232, 99, 75, 0.35);
  background: rgba(232, 99, 75, 0.08);
  font-weight: 600;
}

.today-idea:disabled {
  opacity: 0.7;
}
</style>
