<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import DoctorsCenteredFlowLayout from '@/components/medask-doctors/layout/DoctorsCenteredFlowLayout.vue'
import DoctorsStepper from '@/components/medask-doctors/shared/DoctorsStepper.vue'
import { useMedaskDoctorsUiStore } from '@/stores/medaskDoctorsUi'

const fullName = ref<string>('Dr. Priya Sharma')
const cardNumber = ref<string>('')
const expiry = ref<string>('')
const cvc = ref<string>('')
const router = useRouter()
const uiStore = useMedaskDoctorsUiStore()

async function handleCheckout(): Promise<void> {
  uiStore.showToast({ message: 'Redirecting to checkout…' })
  await router.push({ name: 'doctors-chat-empty' })
}
</script>

<template>
  <DoctorsCenteredFlowLayout step-info="Step 3 of 3">
    <div class="doctors-payment-card">
      <DoctorsStepper
        :steps="[
          { label: 'Your profile', state: 'done' },
          { label: 'Access', state: 'done' },
          { label: 'Start', state: 'active' },
        ]"
      />
      <h1 class="doctors-payment-title">Confirm your subscription</h1>
      <p class="doctors-payment-copy">Visible copy and order summary stay aligned to the reference app while the route remains flag-gated.</p>
      <form class="doctors-payment-form" @submit.prevent="handleCheckout">
        <label class="doctors-payment-label" for="doctor-payment-name">Name on card</label>
        <input id="doctor-payment-name" v-model="fullName" class="doctors-payment-input" type="text" />
        <label class="doctors-payment-label" for="doctor-payment-card">Card number</label>
        <input id="doctor-payment-card" v-model="cardNumber" class="doctors-payment-input" type="text" placeholder="4242 4242 4242 4242" />
        <div class="doctors-payment-grid">
          <div>
            <label class="doctors-payment-label" for="doctor-payment-expiry">Expiry</label>
            <input id="doctor-payment-expiry" v-model="expiry" class="doctors-payment-input" type="text" placeholder="MM/YY" />
          </div>
          <div>
            <label class="doctors-payment-label" for="doctor-payment-cvc">CVC</label>
            <input id="doctor-payment-cvc" v-model="cvc" class="doctors-payment-input" type="text" placeholder="123" />
          </div>
        </div>
        <button type="submit" class="doctors-payment-submit">Start free trial</button>
      </form>
    </div>
  </DoctorsCenteredFlowLayout>
</template>

<style scoped lang="scss">
.doctors-payment-card {
  width: min(36rem, 100%);
  padding: 1.5rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 1rem;
  background-color: #fff;
}

.doctors-payment-title {
  margin: 0 0 0.5rem;
  font-size: 1.625rem;
  font-weight: 700;
  color: var(--medask-ink-900);
}

.doctors-payment-copy {
  margin: 0 0 1.5rem;
  color: var(--medask-ink-500);
}

.doctors-payment-form {
  display: flex;
  flex-direction: column;
}

.doctors-payment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.doctors-payment-label {
  margin-bottom: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--medask-ink-700);
}

.doctors-payment-input {
  width: 100%;
  height: 3rem;
  margin-bottom: 1rem;
  padding: 0 1rem;
  border: 1px solid var(--medask-ink-200);
  border-radius: 0.75rem;
}

.doctors-payment-submit {
  width: 100%;
  height: 3.25rem;
  border: 0;
  border-radius: 0.75rem;
  background-color: var(--medask-blue-action);
  color: #fff;
  font-size: 1rem;
  font-weight: 600;
}

@media (max-width: 767px) {
  .doctors-payment-grid {
    grid-template-columns: 1fr;
  }
}
</style>
