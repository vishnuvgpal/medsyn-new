<script setup lang="ts">
import { useRouter } from 'vue-router'

import DoctorsCenteredFlowLayout from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue'
import DoctorsStepper from '@/components/medask-doctors/shared/DoctorsStepper.vue'
import { DOCTOR_PLAN_CARDS } from '@/lib/medaskDoctorsReferenceData'

const router = useRouter()
</script>

<template>
  <DoctorsCenteredFlowLayout step-info="Step 2 of 3">
    <div class="doctors-plan-card">
      <DoctorsStepper
        :steps="[
          { label: 'Your profile', state: 'done' },
          { label: 'Access', state: 'active' },
          { label: 'Start', state: 'pending' },
        ]"
      />
      <h1 class="doctors-plan-title">Choose your MedAsk plan</h1>
      <p class="doctors-plan-copy">14-day free trial — 10 questions a day, no card upfront.</p>
      <div class="doctors-plan-grid">
        <button
          v-for="plan in DOCTOR_PLAN_CARDS"
          :key="plan.id"
          type="button"
          class="doctors-plan-option"
          :class="{ 'is-recommended': plan.is_recommended }"
          @click="router.push('/payment')"
        >
          <div class="doctors-plan-option-head">
            <span>{{ plan.title }}</span>
            <span v-if="plan.badge" class="doctors-plan-badge">{{ plan.badge }}</span>
          </div>
          <div class="doctors-plan-price">{{ plan.price_label }}</div>
          <div class="doctors-plan-description">{{ plan.description }}</div>
        </button>
      </div>
    </div>
  </DoctorsCenteredFlowLayout>
</template>

<style scoped lang="scss">
.doctors-plan-card {
  width: min(40rem, 100%);
  padding: 1.5rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 1rem;
  background-color: #fff;
}

.doctors-plan-title {
  margin: 0 0 0.5rem;
  font-size: 1.625rem;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-plan-copy {
  margin: 0 0 1.5rem;
  color: var(--medask-ink-500);
}

.doctors-plan-grid {
  display: grid;
  gap: 1rem;
}

.doctors-plan-option {
  padding: 1rem;
  border: 1.5px solid var(--medask-ink-200);
  border-radius: 0.875rem;
  background-color: #fff;
  text-align: left;

  &.is-recommended {
    border-color: var(--medask-blue-action);
  }
}

.doctors-plan-option-head {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-plan-badge {
  color: var(--medask-blue-action);
  font-size: 0.75rem;
}

.doctors-plan-price {
  margin-top: 0.75rem;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--medask-navy-800);
}

.doctors-plan-description {
  margin-top: 0.25rem;
  color: var(--medask-ink-500);
  font-size: 0.875rem;
  line-height: 1.5;
}
</style>
