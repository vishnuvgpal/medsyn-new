<script setup lang="ts">
// Full-page messages: page not found, something went wrong, server not
// reachable, conversation not found, patient not found.
import { computed } from 'vue'

import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'

export type DoctorsFullPageMessageKind =
  | 'not-found'
  | 'generic'
  | 'server'
  | 'chat-missing'
  | 'patient-missing'

interface MessageAction {
  label: string
  to?: string
  href?: string
  retry?: boolean
}

interface MessageCopy {
  code?: string
  title: string
  body: string
  primary: MessageAction
  secondary?: MessageAction
}

const COPY: Readonly<Record<DoctorsFullPageMessageKind, MessageCopy>> = {
  'not-found': {
    code: '404',
    title: 'This page does not exist',
    body: 'The link may be wrong, or the page may have moved.',
    primary: { label: 'Go to chat', to: '/chat' },
    secondary: { label: 'Contact support', href: 'mailto:support@medsyn.com' },
  },
  generic: {
    title: 'Something went wrong',
    body: 'We could not load this page. Try again, and if it keeps happening, contact support.',
    primary: { label: 'Try again', retry: true },
    secondary: { label: 'Go to chat', to: '/chat' },
  },
  server: {
    title: 'MedSyn is not reachable right now',
    body: 'Our servers are not responding. Your chats are safe. Try again in a few minutes.',
    primary: { label: 'Try again', retry: true },
    secondary: { label: 'Contact support', href: 'mailto:support@medsyn.com' },
  },
  'chat-missing': {
    title: 'This conversation is no longer available',
    body: 'It may have been deleted, or the link is from an account you are not signed in to.',
    primary: { label: 'Start a new chat', to: '/chat' },
  },
  'patient-missing': {
    title: 'This patient record is no longer available',
    body: 'It may have been deleted, or the link is out of date.',
    primary: { label: 'Back to patients', to: '/patients' },
  },
}

const props = withDefaults(
  defineProps<{
    kind?: DoctorsFullPageMessageKind
    /** Inside the app shell (beside the menu) there is no need for the logo bar. */
    embedded?: boolean
  }>(),
  {
    kind: 'not-found',
    embedded: false,
  },
)

const copy = computed<MessageCopy>((): MessageCopy => COPY[props.kind])

function reload(): void {
  window.location.reload()
}
</script>

<template>
  <div class="doctors-page-message" :class="{ 'is-embedded': props.embedded }">
    <header v-if="!props.embedded" class="doctors-page-message-header">
      <DoctorsLogo :height="28" />
    </header>
    <main class="doctors-page-message-main">
      <div class="doctors-page-message-card">
        <p v-if="copy.code" class="doctors-page-message-code">{{ copy.code }} error</p>
        <div
          v-else
          class="doctors-page-message-icon"
          :class="{ 'is-error': props.kind === 'generic' || props.kind === 'server' }"
        >
          <svg v-if="props.kind === 'server'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="7" rx="2" />
            <rect x="3" y="13" width="18" height="7" rx="2" />
            <path d="M7 7.5h.01M7 16.5h.01" />
          </svg>
          <svg v-else-if="props.kind === 'generic'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <path d="M9.5 8.5l5 5M14.5 8.5l-5 5" />
          </svg>
        </div>
        <h1 class="doctors-page-message-title">{{ copy.title }}</h1>
        <p class="doctors-page-message-body">{{ copy.body }}</p>
        <div class="doctors-page-message-actions">
          <template v-if="copy.secondary">
            <a v-if="copy.secondary.href" class="doctors-page-message-secondary" :href="copy.secondary.href">{{ copy.secondary.label }}</a>
            <RouterLink v-else class="doctors-page-message-secondary" :to="copy.secondary.to ?? '/chat'">{{ copy.secondary.label }}</RouterLink>
          </template>
          <button v-if="copy.primary.retry" type="button" class="doctors-page-message-primary" @click="reload">
            {{ copy.primary.label }}
          </button>
          <RouterLink v-else class="doctors-page-message-primary" :to="copy.primary.to ?? '/chat'">{{ copy.primary.label }}</RouterLink>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-page-message-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin: 0 auto 20px;
  border-radius: var(--radius-full);
  background-color: var(--bg-tertiary);
  color: var(--text-tertiary);

  &.is-error {
    background-color: var(--bg-error-primary);
    color: var(--fg-error-primary);
  }
}

.doctors-page-message {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--bg-secondary);
  @include m.on-grey-surface;

  &.is-embedded {
    flex: 1 1 0;
    min-height: 0;
    background-color: var(--bg-primary);
  }
}

.doctors-page-message-header {
  display: flex;
  align-items: center;
  padding: 16px 48px;
  border-bottom: 1px solid var(--border-secondary);
  background-color: var(--bg-primary);
}

.doctors-page-message-main {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 64px 20px;
}

.doctors-page-message-card {
  width: 100%;
  max-width: 460px;
  text-align: center;
}

.doctors-page-message-code {
  margin: 0 0 12px;
  color: var(--text-accent);
  font-weight: 600;
  @include m.text-sm;
}

.doctors-page-message-title {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  letter-spacing: -0.025em;
  @include m.display-sm;
}

.doctors-page-message-body {
  max-width: 400px;
  margin: 12px auto 0;
  color: var(--text-tertiary);
  @include m.text-md;
}

.doctors-page-message-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 32px;
}

.doctors-page-message-primary {
  @include m.button-primary(true);
}

.doctors-page-message-secondary {
  @include m.button-secondary(true);
}

@include m.below-md {
  .doctors-page-message-header {
    padding: 16px 20px;
  }

  .doctors-page-message-actions {
    flex-direction: column-reverse;
  }
}
</style>
