<script setup lang="ts">
import { CLINICAL_DISCLAIMER } from '@/lib/medaskDoctorsLegal'

import DoctorsLegalDocument from '@/components/medask-doctors/shared/DoctorsLegalDocument.vue'
</script>

<template>
  <DoctorsLegalDocument :document="CLINICAL_DISCLAIMER" />
</template>
