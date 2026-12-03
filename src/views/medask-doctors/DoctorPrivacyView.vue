<script setup lang="ts">
import { PRIVACY_POLICY } from '@/lib/medaskDoctorsLegal'

import DoctorsLegalDocument from '@/components/medask-doctors/shared/DoctorsLegalDocument.vue'
</script>

<template>
  <DoctorsLegalDocument :document="PRIVACY_POLICY" />
</template>
