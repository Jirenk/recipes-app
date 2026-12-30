<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { PendingRecipe, PendingStatus } from '../utils/recipes'
import { fetchPending, PENDING_STATUS_LABEL } from '../utils/recipes'

const router = useRouter()
const items = ref<PendingRecipe[]>([])
const loading = ref(true)
const error = ref('')
const activeStatus = ref<PendingStatus | ''>('')

const STATUS_ORDER: PendingStatus[] = ['incomplete', 'empty', 'stub']

onMounted(async () => {
  try {
    items.value = await fetchPending()
  } catch {
    error.value = '加载待补清单失败'
  } finally {
    loading.value = false
  }
})

const filtered = computed(() => {
  if (!activeStatus.value) return items.value
  return items.value.filter(item => item.status === activeStatus.value)
})

const grouped = computed(() => {
  return STATUS_ORDER
    .map(status => ({
      status,
      label: PENDING_STATUS_LABEL[status],
      items: filtered.value.filter(item => item.status === status),
    }))
    .filter(group => group.items.length > 0)
})

function toggleStatus(status: PendingStatus) {
  activeStatus.value = activeStatus.value === status ? '' : status
}

function openRelated(item: PendingRecipe) {
  if (item.recipeId) {
    router.push(`/recipe/${item.recipeId}`)
  }
}
</script>

<template>
  <div class="pending-page">
    <div class="top-bar">
      <div class="top-bar-inner">
        <button class="back-btn" @click="router.push('/')">←</button>
        <span class="top-bar-title">待补全</span>
      </div>
    </div>

    <div class="container pending-body">
      <p class="pending-intro">
        这些条目来自 OneNote，目前还不能直接当完整菜谱使用。补全步骤后，再整理进正式菜谱。
      </p>

      <div v-if="loading" class="loading-state">
        <div class="loading-spinner"></div>
        <p>加载中…</p>
      </div>

      <div v-else-if="error" class="error-state">
        <p>{{ error }}</p>
      </div>

      <template v-else>
        <div class="status-filter">
          <button
            class="status-filter__item"
            :class="{ active: !activeStatus }"
            @click="activeStatus = ''"
          >全部 {{ items.length }}</button>
          <button
            v-for="status in STATUS_ORDER"
            :key="status"
            class="status-filter__item"
            :class="{ active: activeStatus === status }"
            @click="toggleStatus(status)"
          >{{ PENDING_STATUS_LABEL[status] }}</button>
        </div>

        <div v-if="filtered.length === 0" class="error-state">
          <p>这一类暂时没有待补条目</p>
        </div>

        <section v-for="group in grouped" :key="group.status" class="pending-group">
          <h2 class="pending-group__title">{{ group.label }} · {{ group.items.length }}</h2>
          <article
            v-for="item in group.items"
            :key="item.id"
            class="pending-card card"
          >
            <div class="pending-card__head">
              <h3 class="pending-card__title">{{ item.title }}</h3>
              <span class="pending-card__status">{{ PENDING_STATUS_LABEL[item.status] }}</span>
            </div>
            <p class="pending-card__source">{{ item.source }}</p>
            <p class="pending-card__reason">{{ item.reason }}</p>
            <button
              v-if="item.recipeId"
              class="pending-card__link"
              @click="openRelated(item)"
            >查看已有菜谱</button>
          </article>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.pending-page {
  min-height: 100vh;
  padding-bottom: calc(24px + env(safe-area-inset-bottom, 0));
}

.pending-body {
  padding-top: 16px;
}

.pending-intro {
  font-size: 14px;
  color: var(--text-secondary);
  line-height: 1.7;
  margin-bottom: 16px;
}

.status-filter {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  margin-bottom: 18px;
}

.status-filter::-webkit-scrollbar {
  display: none;
}

.status-filter__item {
  padding: 5px 14px;
  border-radius: 20px;
  font-size: 13px;
  border: 1.5px solid var(--border);
  color: var(--text-secondary);
  white-space: nowrap;
  background: var(--card);
}

.status-filter__item.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
  font-weight: 600;
}

.pending-group {
  margin-bottom: 22px;
}

.pending-group__title {
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 10px;
}

.pending-card {
  padding: 16px;
  margin-bottom: 10px;
}

.pending-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.pending-card__title {
  font-size: 16px;
  font-weight: 700;
}

.pending-card__status {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--primary);
  background: rgba(232, 99, 75, 0.1);
  border-radius: 20px;
  padding: 2px 8px;
}

.pending-card__source {
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.pending-card__reason {
  font-size: 14px;
  line-height: 1.7;
  color: var(--text);
}

.pending-card__link {
  margin-top: 12px;
  color: var(--primary);
  font-size: 14px;
  font-weight: 600;
}
</style>
