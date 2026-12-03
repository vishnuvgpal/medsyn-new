<script setup lang="ts">
import DoctorsLogo from '@/components/medask-doctors/shared/DoctorsLogo.vue'
import doctorHeroUrl from '@/assets/medask-doctors/doctor-hero.jpg'

const props = withDefaults(
  defineProps<{
    brandTop?: string
    brandEyebrow?: string
    brandHeadline: string
    brandSub: string
  }>(),
  {
    brandTop: '',
    brandEyebrow: '',
  },
)
</script>

<template>
  <main class="doctors-split-layout">
    <aside class="doctors-split-brand doctors-brand-photo-overlay doctors-brand-noise">
      <div class="doctors-split-brand-photo" :style="{ backgroundImage: `url(${doctorHeroUrl})` }" />
      <div class="doctors-split-brand-top">
        <DoctorsLogo :height="28" tone="on-dark" />
        <span v-if="props.brandTop" class="doctors-split-brand-note">{{ props.brandTop }}</span>
      </div>
      <div class="doctors-split-copy">
        <div v-if="props.brandEyebrow" class="doctors-split-eyebrow">{{ props.brandEyebrow }}</div>
        <h1 class="doctors-split-title">{{ props.brandHeadline }}</h1>
        <p class="doctors-split-subtitle">{{ props.brandSub }}</p>
      </div>
      <div class="doctors-split-footer">
        <span>Powered By Centrix</span>
        <span>© 2026 MedSyn</span>
      </div>
    </aside>

    <div class="doctors-split-mobile-brand doctors-brand-photo-overlay doctors-brand-noise">
      <div class="doctors-split-brand-photo" :style="{ backgroundImage: `url(${doctorHeroUrl})` }" />
      <div class="doctors-split-brand-top is-mobile">
        <DoctorsLogo :height="24" tone="on-dark" />
      </div>
      <div v-if="props.brandEyebrow" class="doctors-split-eyebrow is-mobile">{{ props.brandEyebrow }}</div>
      <h1 class="doctors-split-title is-mobile">{{ props.brandHeadline }}</h1>
    </div>

    <section class="doctors-split-panel">
      <div class="doctors-split-logo">
        <DoctorsLogo :height="28" />
      </div>
      <div class="doctors-split-slot">
        <div class="doctors-split-form">
          <slot />
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped lang="scss">
@use '@/assets/css/doctors-mixins' as m;

.doctors-split-layout {
  display: grid;
  height: 100vh;
  grid-template-columns: minmax(420px, 46%) 1fr;
  overflow: hidden;
  background-color: var(--bg-primary);
}

.doctors-split-brand,
.doctors-split-mobile-brand {
  position: relative;
  overflow: hidden;
  background-color: var(--blue-950);
  color: var(--white);
}

.doctors-split-brand {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 40px;
}

.doctors-split-mobile-brand {
  display: none;
  padding: 24px 20px;
}

.doctors-split-brand-photo {
  position: absolute;
  inset: 0;
  background-position: center 20%;
  background-size: cover;
}

.doctors-split-brand-top,
.doctors-split-copy,
.doctors-split-footer,
.doctors-split-eyebrow.is-mobile,
.doctors-split-title.is-mobile {
  position: relative;
  z-index: 2;
}

.doctors-split-brand-top {
  display: flex;
  align-items: center;
  gap: 12px;

  &.is-mobile {
    margin-bottom: 12px;
  }
}

.doctors-split-brand-note {
  color: color-mix(in srgb, var(--white) 80%, transparent);
  font-weight: 500;
  @include m.text-sm;
}

.doctors-split-copy {
  max-width: 460px;
}

.doctors-split-eyebrow {
  margin-bottom: 16px;
  color: var(--teal-200);
  font-weight: 600;
  @include m.text-sm;
  @include m.fade-up;

  &.is-mobile {
    margin-bottom: 6px;
    animation: none;
    @include m.text-xs;
  }
}

.doctors-split-title {
  margin: 0 0 16px;
  color: var(--white);
  font-weight: 600;
  letter-spacing: -0.025em;
  @include m.display-md;
  @include m.fade-up(0.08s);

  &.is-mobile {
    margin: 0;
    animation: none;
    @include m.text-xl;
  }
}

.doctors-split-subtitle {
  max-width: 420px;
  margin: 0;
  color: color-mix(in srgb, var(--white) 85%, transparent);
  @include m.text-lg;
  @include m.fade-up(0.16s);
}

.doctors-split-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: color-mix(in srgb, var(--white) 70%, transparent);
  @include m.text-xs;
}

.doctors-split-panel {
  display: flex;
  flex-direction: column;
  padding: 32px 48px;
  background-color: var(--bg-primary);
  overflow-y: auto;
}

.doctors-split-logo {
  margin-bottom: 28px;
}

.doctors-split-slot {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
}

.doctors-split-form {
  width: 100%;
  max-width: 440px;
  margin: 0 auto;
}

@include m.below-md {
  .doctors-split-layout {
    display: block;
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }

  .doctors-split-brand {
    display: none;
  }

  .doctors-split-mobile-brand {
    display: block;

    .doctors-split-brand-photo {
      opacity: 0.5;
    }
  }

  .doctors-split-panel {
    padding: 24px 20px;
    overflow-y: visible;
  }

  .doctors-split-logo {
    display: none;
  }

  .doctors-split-slot {
    display: block;
  }
}
</style>
