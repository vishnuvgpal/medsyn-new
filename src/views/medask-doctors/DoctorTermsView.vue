<script setup lang="ts">
import { TERMS_AND_CONDITIONS } from '@/lib/medaskDoctorsLegal'

import DoctorsLegalDocument from '@/components/medask-doctors/shared/DoctorsLegalDocument.vue'
</script>

<template>
  <DoctorsLegalDocument :document="TERMS_AND_CONDITIONS" />
</template>
