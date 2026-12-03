<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'

import DoctorsSearchResultRow from '@/components/medask-doctors/shared/DoctorsSearchResultRow.vue'
import DoctorsSpinner from '@/components/medask-doctors/shared/DoctorsSpinner.vue'
import { useMedaskDoctorsChatStore } from '@/stores/medaskDoctorsChat'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'
import type { DoctorsConversationSummary, DoctorsSearchResult } from '@/types/medaskDoctors'

const router = useRouter()
const uiStore = useMedaskDoctorsUiStore()
const { isSearchOpen, searchState } = storeToRefs(uiStore)
const chatStore = useMedaskDoctorsChatStore()
const queryInput = ref<HTMLInputElement | null>(null)
// True while a search is on its way to the server and back.
const isSearching = ref<boolean>(false)
let latestSearch: number = 0

const RECENT_CHAT_COUNT: number = 6
const hasQuery = computed<boolean>((): boolean => searchState.value.query.trim().length > 0)

/** With nothing typed, the doctor sees their latest chats, ready to reopen. */
const recentChats = computed<DoctorsSearchResult[]>((): DoctorsSearchResult[] =>
  chatStore.conversations.slice(0, RECENT_CHAT_COUNT).map(
    (conversation: DoctorsConversationSummary): DoctorsSearchResult =>
      ({ id: conversation.id, type: 'chat', title: conversation.title, meta: 'Chat' }) as DoctorsSearchResult,
  ),
)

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
  latestSearch += 1
  const thisSearch: number = latestSearch
  isSearching.value = target.value.trim().length > 0
  try {
    await uiStore.updateSearchQuery({ query: target.value })
  } finally {
    if (thisSearch === latestSearch) {
      isSearching.value = false
    }
  }
}

function openResult(result: DoctorsSearchResult): void {
  if (result.type === 'patient') {
    void router.push(`/patients/${result.id}`)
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
  const result: DoctorsSearchResult | undefined = hasQuery.value
    ? searchState.value.results[searchState.value.focused_index]
    : recentChats.value[searchState.value.focused_index]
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
        <svg class="doctors-search-input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          ref="queryInput"
          class="doctors-search-input"
          :value="searchState.query"
          placeholder="Search chats and patients…"
          aria-label="Search chats and patients"
          @input="handleQueryInput"
        />
        <kbd class="doctors-search-kbd">Esc</kbd>
      </div>
      <div class="doctors-search-results" :class="{ 'is-searching': isSearching && searchState.results.length > 0 }">
        <template v-if="!hasQuery">
          <div v-if="recentChats.length > 0" class="doctors-search-group">
            <div class="doctors-search-group-label">Recent chats</div>
            <DoctorsSearchResultRow
              v-for="(result, index) in recentChats"
              :key="`recent-${result.id}`"
              :result="result"
              :focused="index === searchState.focused_index"
              @select="openResult(result)"
              @focus="uiStore.focusSearchResult({ index })"
            />
          </div>
          <div v-else class="doctors-search-empty">
            <p class="doctors-search-empty-title">Search your chats and patients</p>
            <p class="doctors-search-empty-copy">Type a chat title or a patient name.</p>
          </div>
        </template>
        <div v-else-if="isSearching && searchState.results.length === 0" class="doctors-search-status" role="status">
          <DoctorsSpinner :size="14" />
          <span>Searching…</span>
        </div>
        <div v-else-if="searchState.results.length === 0" class="doctors-search-empty">
          <p class="doctors-search-empty-title">No chats or patients match &quot;{{ searchState.query }}&quot;</p>
          <p class="doctors-search-empty-copy">Search looks at chat titles and patient names. Try a shorter word.</p>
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
        <span><kbd>Esc</kbd> to close</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-search-backdrop {
  z-index: 1300;
  @include m.overlay;
}

.doctors-search-card {
  position: fixed;
  top: 15vh;
  left: 50%;
  z-index: 1301;
  display: flex;
  flex-direction: column;
  width: 560px;
  max-width: calc(100vw - 24px);
  max-height: 70vh;
  border-radius: var(--sheet-radius);
  background-color: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  overflow: hidden;
  transform: translateX(-50%);
}

.doctors-search-input-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-secondary);
}

.doctors-search-input-icon {
  flex-shrink: 0;
  color: var(--text-tertiary);
}

.doctors-search-input {
  flex: 1;
  min-width: 0;
  border: 0;
  background-color: transparent;
  color: var(--text-primary);
  outline: none;
  @include m.text-md;

  &::placeholder {
    color: var(--text-tertiary);
  }

  &:focus-visible {
    outline: none;
  }
}

kbd,
.doctors-search-kbd {
  padding: 2px 6px;
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-xs);
  background-color: var(--bg-tertiary);
  color: var(--text-tertiary);
  font-family: var(--font-ui);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-search-results {
  flex: 1;
  min-height: 0;
  padding: 8px;
  overflow-y: auto;
  transition: opacity 0.15s ease;

  &.is-searching {
    opacity: 0.6;
  }
}

.doctors-search-group {
  margin-bottom: 8px;

  &:last-child {
    margin-bottom: 0;
  }
}

.doctors-search-group-label {
  padding: 6px 10px;
  color: var(--text-tertiary);
  font-weight: 600;
  @include m.text-xs;
}

.doctors-search-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 32px 16px;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-search-empty {
  padding: 40px 16px;
  text-align: center;
}

.doctors-search-empty-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-search-empty-copy {
  margin: 4px 0 0;
  color: var(--text-tertiary);
  @include m.text-sm;
}

.doctors-search-footer {
  display: flex;
  gap: 16px;
  padding: 10px 16px;
  border-top: 1px solid var(--border-secondary);
  background-color: var(--bg-secondary);
  color: var(--text-tertiary);
  @include m.text-xs;

  span {
    display: flex;
    align-items: center;
    gap: 4px;
  }
}

@media (max-width: 767px) {
  .doctors-search-card {
    top: 8vh;
    max-height: 80vh;
  }

  .doctors-search-kbd,
  .doctors-search-footer {
    display: none;
  }
}
</style>
