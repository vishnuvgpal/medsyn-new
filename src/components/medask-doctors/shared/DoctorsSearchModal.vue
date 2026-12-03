<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'

import DoctorsSearchResultRow from '@/components/medask-doctors/shared/DoctorsSearchResultRow.vue'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsSearchResult } from '@/types/medaskDoctors'

const router = useRouter()
const uiStore = useMedaskDoctorsUiStore()
const { isSearchOpen, searchState } = storeToRefs(uiStore)
const queryInput = ref<HTMLInputElement | null>(null)

const patientResults = computed<DoctorsSearchResult[]>(() => {
  return searchState.value.results.filter(
    (result: DoctorsSearchResult): boolean => result.type === 'patient',
  )
})

const chatResults = computed<DoctorsSearchResult[]>(() => {
  return searchState.value.results.filter(
    (result: DoctorsSearchResult): boolean => result.type === 'chat',
  )
})

watch(isSearchOpen, async (value: boolean): Promise<void> => {
  if (!value) {
    return
  }

  await nextTick()
  queryInput.value?.focus()
})

function keyboardHint(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey
}

function handleGlobalShortcut(event: KeyboardEvent): void {
  if (!keyboardHint(event) || event.key.toLowerCase() !== 'k') {
    return
  }

  event.preventDefault()
  if (isSearchOpen.value) {
    uiStore.closeSearch()
    return
  }

  uiStore.openSearch()
  void uiStore.updateSearchQuery({ query: '' })
}

onMounted((): void => {
  window.addEventListener('keydown', handleGlobalShortcut)
})

onUnmounted((): void => {
  window.removeEventListener('keydown', handleGlobalShortcut)
})

function closeSearch(): void {
  uiStore.closeSearch()
}

async function handleQueryInput(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement
  await uiStore.updateSearchQuery({ query: target.value })
}

function openResult(result: DoctorsSearchResult): void {
  if (result.type === 'patient') {
    void router.push('/patients')
  } else {
    void router.push(`/chat/${result.id}`)
  }
  closeSearch()
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeSearch()
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    uiStore.focusNextSearchResult()
    return
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault()
    uiStore.focusPreviousSearchResult()
    return
  }

  if (event.key !== 'Enter') {
    return
  }

  event.preventDefault()
  const result: DoctorsSearchResult | undefined = searchState.value.results[searchState.value.focused_index]
  if (result) {
    openResult(result)
  }
}
</script>

<template>
  <div v-if="isSearchOpen" class="doctors-search-root" @keydown="handleKeydown">
    <div class="doctors-search-backdrop" @click="closeSearch" />
    <div class="doctors-search-card" role="dialog" aria-label="Search">
      <div class="doctors-search-input-row">
        <span class="doctors-search-input-icon">⌕</span>
        <input
          ref="queryInput"
          class="doctors-search-input"
          :value="searchState.query"
          placeholder="Search chats and patients…"
          @input="handleQueryInput"
        />
        <kbd class="doctors-search-kbd">Esc</kbd>
      </div>
      <div class="doctors-search-results">
        <div v-if="searchState.results.length === 0" class="doctors-search-empty">
          No results for &quot;{{ searchState.query }}&quot;
        </div>
        <template v-else>
          <div v-if="patientResults.length > 0" class="doctors-search-group">
            <div class="doctors-search-group-label">Patients</div>
            <DoctorsSearchResultRow
              v-for="(result, index) in patientResults"
              :key="`patient-${result.id}`"
              :result="result"
              :focused="index === searchState.focused_index"
              @select="openResult(result)"
              @focus="uiStore.focusSearchResult({ index })"
            />
          </div>
          <div v-if="chatResults.length > 0" class="doctors-search-group">
            <div class="doctors-search-group-label">Chats</div>
            <DoctorsSearchResultRow
              v-for="(result, index) in chatResults"
              :key="`chat-${result.id}`"
              :result="result"
              :focused="patientResults.length + index === searchState.focused_index"
              @select="openResult(result)"
              @focus="uiStore.focusSearchResult({ index: patientResults.length + index })"
            />
          </div>
        </template>
      </div>
      <div class="doctors-search-footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span>
        <span><kbd>↵</kbd> to open</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.doctors-search-root {
  position: fixed;
  inset: 0;
  z-index: 1250;
}

.doctors-search-backdrop {
  position: absolute;
  inset: 0;
  background-color: rgba(13, 22, 38, 0.45);
}

.doctors-search-card {
  position: absolute;
  top: 8vh;
  left: 50%;
  display: flex;
  flex-direction: column;
  width: min(35rem, calc(100vw - 1.5rem));
  max-height: min(80vh, 42rem);
  border-radius: 0.875rem;
  background-color: #fff;
  box-shadow: 0 24px 64px rgba(13, 22, 38, 0.24);
  transform: translateX(-50%);
  overflow: hidden;
}

.doctors-search-input-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.875rem 1rem;
  border-bottom: 1px solid var(--medask-ink-200);
}

.doctors-search-input-icon {
  color: var(--medask-ink-400);
}

.doctors-search-input {
  flex: 1;
  border: 0;
  outline: 0;
  font-size: 0.9375rem;
  color: var(--medask-ink-900);
}

.doctors-search-kbd,
kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.4rem;
  height: 1.4rem;
  padding: 0 0.35rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.35rem;
  background-color: var(--medask-ink-100);
  color: var(--medask-ink-500);
  font-size: 0.6875rem;
  font-weight: 600;
}

.doctors-search-results {
  flex: 1;
  overflow-y: auto;
  padding: 0.5rem;
}

.doctors-search-empty {
  padding: 2rem 1rem;
  text-align: center;
  font-size: 0.8125rem;
  color: var(--medask-ink-500);
}

.doctors-search-group + .doctors-search-group {
  margin-top: 0.5rem;
}

.doctors-search-group-label {
  padding: 0.375rem 0.625rem;
  font-size: 0.65625rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--medask-ink-400);
}

.doctors-search-footer {
  display: flex;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--medask-ink-200);
  background-color: var(--medask-ink-100);
  font-size: 0.6875rem;
  color: var(--medask-ink-500);
}
</style>
