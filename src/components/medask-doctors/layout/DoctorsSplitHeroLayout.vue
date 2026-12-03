<script setup lang="ts">
import medsynLogoUrl from '@/assets/medask-doctors/medsyn-logo-light.svg'
import doctorHeroUrl from '@/assets/medask-doctors/doctor-hero.jpg'

const props = withDefaults(
  defineProps<{
    brandTop?: string
    brandEyebrow?: string
    brandHeadline: string
    brandSub: string
  }>(),
  {
    brandTop: 'MedSyn · Beta v2.0',
    brandEyebrow: '',
  },
)
</script>

<template>
  <main class="doctors-split-layout">
    <aside class="doctors-split-brand doctors-brand-photo-overlay doctors-brand-noise">
      <div class="doctors-split-brand-photo" :style="{ backgroundImage: `url(${doctorHeroUrl})` }" />
      <div class="doctors-split-brand-top">
        <span class="doctors-split-brand-dot" />
        <span>{{ props.brandTop }}</span>
      </div>
      <div class="doctors-split-copy">
        <div v-if="props.brandEyebrow" class="doctors-split-eyebrow">{{ props.brandEyebrow }}</div>
        <h1 class="doctors-split-title">{{ props.brandHeadline }}</h1>
        <p class="doctors-split-subtitle">{{ props.brandSub }}</p>
      </div>
      <div class="doctors-split-footer">
        <span>Powered By Centrix</span>
        <span>© 2026 MedAsk</span>
      </div>
    </aside>

    <div class="doctors-split-mobile-brand doctors-brand-photo-overlay doctors-brand-noise">
      <div class="doctors-split-brand-photo" :style="{ backgroundImage: `url(${doctorHeroUrl})` }" />
      <div class="doctors-split-brand-top is-mobile">
        <span class="doctors-split-brand-dot" />
        <span>{{ props.brandTop }}</span>
      </div>
      <div v-if="props.brandEyebrow" class="doctors-split-eyebrow is-mobile">{{ props.brandEyebrow }}</div>
      <h1 class="doctors-split-title is-mobile">{{ props.brandHeadline }}</h1>
    </div>

    <section class="doctors-split-panel">
      <img class="doctors-split-logo" :src="medsynLogoUrl" alt="MedSyn" />
      <div class="doctors-split-slot">
        <div class="doctors-split-form">
          <slot />
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped lang="scss">
.doctors-split-layout {
  display: grid;
  min-height: 100vh;
  grid-template-columns: minmax(26.25rem, 46%) 1fr;
  background-color: #fff;
}

.doctors-split-brand,
.doctors-split-mobile-brand {
  position: relative;
  overflow: hidden;
  color: #fff;
}

.doctors-split-brand {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 2.5rem;
}

.doctors-split-mobile-brand {
  display: none;
  padding: 1.5rem 1.25rem;
}

.doctors-split-brand-photo {
  position: absolute;
  inset: 0;
  background-position: center 20%;
  background-size: cover;
}

.doctors-split-brand-top,
.doctors-split-copy,
.doctors-split-footer {
  position: relative;
  z-index: 1;
}

// Pill matches the admin login badge (bg-white/15 + backdrop-blur-sm).
.doctors-split-brand-top {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  background-color: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(4px);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: #fff;

  &.is-mobile {
    margin-bottom: 0.75rem;
    font-size: 0.71875rem;
  }
}

.doctors-split-brand-dot {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 999px;
  background-color: var(--medask-teal-400);
}

.doctors-split-copy {
  max-width: 28.75rem;
}

.doctors-split-eyebrow {
  margin-bottom: 1rem;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--medask-teal-400);

  &.is-mobile {
    position: relative;
    z-index: 1;
    margin-bottom: 0.375rem;
    font-size: 0.625rem;
  }
}

.doctors-split-title {
  margin: 0 0 1rem;
  font-size: 2.375rem;
  line-height: 1.1;
  letter-spacing: -0.02em;
  font-weight: 700;

  &.is-mobile {
    position: relative;
    z-index: 1;
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.2;
  }
}

.doctors-split-subtitle {
  margin: 0;
  max-width: 26.25rem;
  font-size: 0.96875rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.8);
}

.doctors-split-footer {
  display: flex;
  justify-content: space-between;
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.55);
}

.doctors-split-panel {
  display: flex;
  flex-direction: column;
  padding: 2rem 3rem;
}

.doctors-split-logo {
  display: block;
  align-self: flex-start;
  flex: 0 0 auto;
  width: auto;
  height: 2.25rem;
  margin-bottom: 1.75rem;
}

.doctors-split-slot {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
}

.doctors-split-form {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 26rem;
  margin-inline: auto;
}

@media (max-width: 767px) {
  .doctors-split-layout {
    display: block;
  }

  .doctors-split-brand {
    display: none;
  }

  .doctors-split-mobile-brand {
    display: block;
  }

  .doctors-split-panel {
    padding: 1.5rem 1.25rem 2rem;
  }

  .doctors-split-logo {
    display: none;
  }
}
</style>
