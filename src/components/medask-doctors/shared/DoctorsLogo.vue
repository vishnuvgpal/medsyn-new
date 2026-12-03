<script setup lang="ts">
// The product logo. Shows the light or the dark artwork to match the
// appearance. tone="on-dark" forces the reversed artwork, for the photo
// panel on the sign-in screens.
import medsynLogoDarkUrl from '@/assets/medask-doctors/medsyn-logo-dark.svg'
import medsynLogoLightUrl from '@/assets/medask-doctors/medsyn-logo-light.svg'
import medsynMarkDarkUrl from '@/assets/medask-doctors/medsyn-mark-dark.svg'
import medsynMarkLightUrl from '@/assets/medask-doctors/medsyn-mark-light.svg'

const props = withDefaults(
  defineProps<{
    height?: number
    tone?: 'auto' | 'on-dark'
    /** 'mark' shows the symbol alone, for small round badges. */
    variant?: 'full' | 'mark'
  }>(),
  {
    height: 28,
    tone: 'auto',
    variant: 'full',
  },
)
</script>

<template>
  <span class="doctors-logo" :class="{ 'is-on-dark': props.tone === 'on-dark' }">
    <img
      class="doctors-logo-image is-light"
      :src="props.variant === 'mark' ? medsynMarkLightUrl : medsynLogoLightUrl"
      :style="{ height: `${props.height}px` }"
      alt="MedSyn"
    />
    <img
      class="doctors-logo-image is-dark"
      :src="props.variant === 'mark' ? medsynMarkDarkUrl : medsynLogoDarkUrl"
      :style="{ height: `${props.height}px` }"
      alt="MedSyn"
    />
  </span>
</template>

<style scoped lang="scss">
.doctors-logo {
  display: inline-flex;
  align-items: center;
}

.doctors-logo-image {
  display: block;
  width: auto;
}

.doctors-logo-image.is-dark {
  display: none;
}

.doctors-logo.is-on-dark {
  .doctors-logo-image.is-light { display: none; }
  .doctors-logo-image.is-dark { display: block; }
}
</style>

<style lang="scss">
// Appearance sits on <html>, outside any component, so these two rules are not scoped.
[data-theme='dark'] .doctors-logo {
  .doctors-logo-image.is-light { display: none; }
  .doctors-logo-image.is-dark { display: block; }
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) .doctors-logo {
    .doctors-logo-image.is-light { display: none; }
    .doctors-logo-image.is-dark { display: block; }
  }
}
</style>
