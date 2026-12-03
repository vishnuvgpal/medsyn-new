<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import DoctorsCenteredFlowLayout from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue'
import DoctorsStepper from '@/components/medask-doctors/shared/DoctorsStepper.vue'
import DoctorsIcon from '@/components/medask-doctors/shared/DoctorsIcon.vue'
import { DOCTOR_WELCOME_FEATURES } from '@/lib/medaskDoctorsReferenceData'
import { useMedaskDoctorsAuthStore } from '@/stores/medaskDoctorsAuth'
import type { DoctorWelcomeFeature } from '@/types/medaskDoctors'

const authStore = useMedaskDoctorsAuthStore()
const route = useRoute()
const router = useRouter()

const isPartnerFlow = computed<boolean>(() => route.query.flow === 'partner')

function featureIcon(feature: DoctorWelcomeFeature): string {
  if (feature.icon === 'document') {
    return '📄'
  }

  if (feature.icon === 'star') {
    return '★'
  }

  return 'ℹ︎'
}
</script>

<template>
  <DoctorsCenteredFlowLayout step-info="Setup complete">
    <div class="doctors-welcome-card">
      <div class="doctors-welcome-back-row">
        <button type="button" class="doctors-welcome-back" @click="router.back()">
          <DoctorsIcon name="chevron-left" :size="14" />
          <span>Back</span>
        </button>
      </div>

      <DoctorsStepper
        :steps="[
          { label: 'Verify', state: 'done' },
          { label: 'Profile', state: 'done' },
          { label: 'Plan', state: 'done' },
          { label: 'Start', state: 'active' },
        ]"
      />

      <div class="doctors-welcome-check">✓</div>
      <h1 class="doctors-welcome-title">You&apos;re all set, {{ authStore.doctor?.full_name ?? 'Dr. Sharma' }}.</h1>
      <p class="doctors-welcome-copy">
        Your MedAsk account is ready. Ask your first clinical question or explore the sample conversations we&apos;ve set up for you.
      </p>

      <div v-if="!isPartnerFlow" class="doctors-welcome-trial-banner">
        <div>
          <div class="doctors-welcome-trial-eyebrow">Free trial active</div>
          <div class="doctors-welcome-trial-copy">14 days remaining · 10 Q / day · Until May 6</div>
        </div>
      </div>

      <div class="doctors-welcome-features">
        <article v-for="feature in DOCTOR_WELCOME_FEATURES" :key="feature.title" class="doctors-welcome-feature-card">
          <div class="doctors-welcome-feature-icon">{{ featureIcon(feature) }}</div>
          <div class="doctors-welcome-feature-title">{{ feature.title }}</div>
          <div class="doctors-welcome-feature-copy">{{ feature.description }}</div>
        </article>
      </div>

      <button type="button" class="doctors-welcome-open" @click="router.push('/chat')">
        <span>Open MedAsk</span>
        <DoctorsIcon name="arrow-right" :size="18" />
      </button>

      <p class="doctors-welcome-tour-copy">
        Not sure where to start? <a href="#">Take a 60-second product tour</a>
      </p>
    </div>
  </DoctorsCenteredFlowLayout>
</template>

<style scoped lang="scss">
.doctors-welcome-card {
  width: min(45rem, 100%);
  padding: 1.5rem 1.5rem 2rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 1rem;
  background-color: #fff;
  text-align: center;
  box-shadow: 0 16px 40px rgba(13, 22, 38, 0.08);
}

.doctors-welcome-back-row {
  display: flex;
  justify-content: flex-start;
  margin-bottom: 0.5rem;
}

.doctors-welcome-back {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border: 0;
  background-color: transparent;
  color: var(--medask-ink-500);
  font-size: 0.875rem;
  font-weight: 500;
}

.doctors-welcome-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 5rem;
  height: 5rem;
  margin: 0 auto 1.25rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #2ba8a0, #1f8f87);
  color: #fff;
  font-size: 2rem;
  font-weight: 700;
}

.doctors-welcome-title {
  margin: 0 0 0.5rem;
  font-size: 1.875rem;
  line-height: 1.2;
  letter-spacing: -0.02em;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-welcome-copy {
  max-width: 30rem;
  margin: 0 auto 1.75rem;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: var(--medask-ink-500);
}

.doctors-welcome-trial-banner {
  display: inline-flex;
  gap: 1rem;
  margin-bottom: 2rem;
  padding: 1rem 1.5rem;
  border: 1px solid #def1ef;
  border-radius: 0.875rem;
  background: linear-gradient(135deg, #eef8f7, #f0faf9);
  text-align: left;
}

.doctors-welcome-trial-eyebrow {
  color: var(--medask-teal-600);
  font-size: 0.8125rem;
  font-weight: 600;
}

.doctors-welcome-trial-copy {
  margin-top: 0.125rem;
  color: var(--medask-navy-800);
  font-size: 0.875rem;
  font-weight: 700;
}

.doctors-welcome-features {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
  margin-bottom: 2rem;
}

.doctors-welcome-feature-card {
  padding: 1rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.875rem;
  background-color: var(--medask-ink-50);
  text-align: left;
}

.doctors-welcome-feature-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  margin-bottom: 0.5rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.625rem;
  background-color: #fff;
  color: var(--medask-navy-800);
}

.doctors-welcome-feature-title {
  margin-bottom: 0.25rem;
  font-size: 0.84375rem;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-welcome-feature-copy {
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--medask-ink-500);
}

.doctors-welcome-open {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 3.5rem;
  padding: 0 2rem;
  border: 0;
  border-radius: 0.75rem;
  background-color: var(--medask-blue-action);
  color: #fff;
  font-size: 1.0625rem;
  font-weight: 600;
}

.doctors-welcome-tour-copy {
  margin: 1.25rem 0 0;
  font-size: 0.8125rem;
  color: var(--medask-ink-500);

  a {
    color: var(--medask-blue-action);
    font-weight: 600;
    text-decoration: none;
  }
}

@media (max-width: 767px) {
  .doctors-welcome-features {
    grid-template-columns: 1fr;
  }
}
</style>
