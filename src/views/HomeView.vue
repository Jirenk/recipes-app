<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import RecipeCard from '../components/RecipeCard.vue'
import type { RecipeMeta } from '../utils/recipes'
import { fetchIndex, fetchPending, RECIPE_CATEGORIES } from '../utils/recipes'
import { useFavorites } from '../composables/useFavorites'
import { useRecent } from '../composables/useRecent'

const router = useRouter()
const { favoriteIds, isFavorite } = useFavorites()
const { recentIds } = useRecent()
const recipes = ref<RecipeMeta[]>([])
const pendingCount = ref(0)
const loading = ref(true)
const error = ref('')
const searchQuery = ref('')
const activeCategory = ref('')
const activeTag = ref('')
const showFavoritesOnly = ref(false)
const showRecentOnly = ref(false)

const CATEGORY_TAGS = new Set<string>(RECIPE_CATEGORIES)

onMounted(async () => {
  try {
    recipes.value = await fetchIndex()
  } catch (e) {
    error.value = '加载菜谱失败，请检查 recipes-index.json 是否存在'
  } finally {
    loading.value = false
  }

  try {
    pendingCount.value = (await fetchPending()).length
  } catch {
    pendingCount.value = 0
  }
})

const categoryFiltered = computed(() => {
  let list = recipes.value
  if (showRecentOnly.value) {
    const recipeMap = new Map(recipes.value.map(recipe => [recipe.id, recipe]))
    list = recentIds.value
      .map(id => recipeMap.get(id))
      .filter((recipe): recipe is RecipeMeta => !!recipe)
  } else if (showFavoritesOnly.value) {
    list = list.filter(r => isFavorite(r.id))
  }
  if (!activeCategory.value) return list
  return list.filter(r => r.category === activeCategory.value)
})

const allTags = computed(() => {
  const set = new Set<string>()
  categoryFiltered.value.forEach(r => {
    r.tags.forEach(tag => {
      if (!CATEGORY_TAGS.has(tag)) set.add(tag)
    })
  })
  return Array.from(set)
})

watch(activeCategory, () => {
  activeTag.value = ''
})

const filtered = computed(() => {
  let list = categoryFiltered.value
  if (activeTag.value) {
    list = list.filter(r => r.tags.includes(activeTag.value))
  }
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase()
    list = list.filter(r => {
      const ingredients = r.ingredients ?? []
      return (
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.tags.some(t => t.toLowerCase().includes(q)) ||
        ingredients.some(item => item.toLowerCase().includes(q))
      )
    })
  }
  return list
})

const countLabel = computed(() => {
  if (filtered.value.length === recipes.value.length) {
    return `${recipes.value.length} 道菜`
  }
  return `${filtered.value.length} / ${recipes.value.length} 道菜`
})

const emptyLabel = computed(() => {
  if (showRecentOnly.value && !recentIds.value.length) {
    return '还没有做过的菜，打开菜谱并进入做菜模式后会出现在这里'
  }
  if (showFavoritesOnly.value) {
    return '还没有收藏的菜谱，点卡片上的心形即可收藏'
  }
  return '没有找到匹配的菜谱'
})

function toggleCategory(category: string) {
  activeCategory.value = activeCategory.value === category ? '' : category
}

function toggleTag(tag: string) {
  activeTag.value = activeTag.value === tag ? '' : tag
}

function toggleFavoritesOnly() {
  showFavoritesOnly.value = !showFavoritesOnly.value
  showRecentOnly.value = false
  activeTag.value = ''
}

function toggleRecentOnly() {
  showRecentOnly.value = !showRecentOnly.value
  showFavoritesOnly.value = false
  activeTag.value = ''
}
</script>

<template>
  <div class="home">
    <!-- 顶部标题栏 -->
    <header class="home-header">
      <div class="home-header__inner">
        <h1 class="home-header__title">🍳 私房菜谱</h1>
        <div class="home-header__meta">
          <button
            v-if="pendingCount"
            class="home-header__pending"
            @click="router.push('/pending')"
          >待补全 {{ pendingCount }}</button>
          <span class="home-header__count">{{ countLabel }}</span>
        </div>
      </div>

      <!-- 搜索框 -->
      <div class="search-bar">
        <span class="search-bar__icon">🔍</span>
        <input
          v-model="searchQuery"
          class="search-bar__input"
          type="search"
          placeholder="搜索菜名、标签或食材…"
        />
        <button v-if="searchQuery" class="search-bar__clear" @click="searchQuery = ''">✕</button>
      </div>

      <div class="home-actions">
        <button class="home-actions__today" @click="router.push('/today')">今天吃什么</button>
        <button
          class="home-actions__fav"
          :class="{ active: showFavoritesOnly }"
          @click="toggleFavoritesOnly"
        >收藏{{ favoriteIds.length ? ` ${favoriteIds.length}` : '' }}</button>
        <button
          class="home-actions__fav"
          :class="{ active: showRecentOnly }"
          @click="toggleRecentOnly"
        >最近{{ recentIds.length ? ` ${recentIds.length}` : '' }}</button>
      </div>

      <!-- 分类过滤 -->
      <div class="tag-filter">
        <button
          class="tag-filter__item"
          :class="{ active: !activeCategory }"
          @click="activeCategory = ''; activeTag = ''"
        >全部</button>
        <button
          v-for="category in RECIPE_CATEGORIES"
          :key="category"
          class="tag-filter__item"
          :class="{ active: activeCategory === category }"
          @click="toggleCategory(category)"
        >{{ category }}</button>
      </div>

      <!-- 标签过滤：选中分类后再显示，避免首页标签过多 -->
      <div v-if="activeCategory && allTags.length" class="tag-filter tag-filter--secondary">
        <button
          class="tag-filter__item"
          :class="{ active: !activeTag }"
          @click="activeTag = ''"
        >全部标签</button>
        <button
          v-for="tag in allTags"
          :key="tag"
          class="tag-filter__item"
          :class="{ active: activeTag === tag }"
          @click="toggleTag(tag)"
        >{{ tag }}</button>
      </div>
    </header>

    <!-- 内容区 -->
    <main class="home-main container">
      <div v-if="loading" class="loading-state">
        <div class="loading-spinner"></div>
        <p>加载中…</p>
      </div>

      <div v-else-if="error" class="error-state">
        <p>{{ error }}</p>
      </div>

      <div v-else-if="filtered.length === 0" class="error-state">
        <p>{{ emptyLabel }}</p>
      </div>

      <!-- 菜谱卡片网格 -->
      <div v-else class="recipe-grid">
        <RecipeCard v-for="recipe in filtered" :key="recipe.id" :recipe="recipe" />
      </div>
    </main>
  </div>
</template>

<style scoped>
/* ── 头部 ── */
.home-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(250, 248, 245, 0.95);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
  padding-top: env(safe-area-inset-top, 0);
}

.home-header__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 16px 8px;
}

.home-header__title {
  font-size: 22px;
  font-weight: 800;
  color: var(--text);
}

.home-header__meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.home-header__pending {
  font-size: 12px;
  color: var(--primary);
  background: rgba(232, 99, 75, 0.1);
  border-radius: 20px;
  padding: 4px 10px;
  font-weight: 600;
}

.home-header__count {
  font-size: 13px;
  color: var(--text-secondary);
}

/* ── 搜索框 ── */
.search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 16px 10px;
  background: var(--card);
  border: 1.5px solid var(--border);
  border-radius: 12px;
  padding: 0 12px;
  height: 42px;
  transition: border-color var(--transition);
}

.search-bar:focus-within {
  border-color: var(--primary);
}

.search-bar__icon {
  font-size: 16px;
  flex-shrink: 0;
}

.search-bar__input {
  flex: 1;
  border: none;
  outline: none;
  font-size: 15px;
  background: transparent;
  color: var(--text);
}

.search-bar__input::placeholder {
  color: #bbb;
}

.search-bar__clear {
  font-size: 14px;
  color: var(--text-secondary);
  padding: 4px;
}

.home-actions {
  display: flex;
  gap: 8px;
  padding: 0 16px 10px;
}

.home-actions__today,
.home-actions__fav {
  height: 36px;
  padding: 0 14px;
  border-radius: 18px;
  font-size: 13px;
  font-weight: 600;
}

.home-actions__today {
  background: var(--primary);
  color: #fff;
}

.home-actions__fav {
  background: var(--card);
  border: 1.5px solid var(--border);
  color: var(--text-secondary);
}

.home-actions__fav.active {
  background: rgba(232, 99, 75, 0.1);
  border-color: var(--primary);
  color: var(--primary);
}

/* ── 标签筛选 ── */
.tag-filter {
  display: flex;
  gap: 8px;
  padding: 0 16px 10px;
  overflow-x: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.tag-filter--secondary {
  padding-top: 0;
}

.tag-filter::-webkit-scrollbar {
  display: none;
}

.tag-filter__item {
  padding: 5px 14px;
  border-radius: 20px;
  font-size: 13px;
  border: 1.5px solid var(--border);
  color: var(--text-secondary);
  white-space: nowrap;
  transition: all var(--transition);
  background: var(--card);
}

.tag-filter__item.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
  font-weight: 600;
}

/* ── 内容主区 ── */
.home-main {
  padding-top: 16px;
  padding-bottom: calc(24px + env(safe-area-inset-bottom, 0));
}

/* ── 菜谱网格 ── */
.recipe-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

/* 折叠屏展开（双栏布局）时变为三列 */
@media (min-width: 700px) {
  .recipe-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
