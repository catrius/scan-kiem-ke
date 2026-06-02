<script setup lang="ts">
import { useAppStore } from './stores/appStore'
import WizardLayout from './components/WizardLayout.vue'
import SettingsModal from './components/SettingsModal.vue'
import StepUploadExcel from './components/steps/StepUploadExcel.vue'
import StepUploadPhotos from './components/steps/StepUploadPhotos.vue'
import StepProcessing from './components/steps/StepProcessing.vue'
import StepReview from './components/steps/StepReview.vue'
import StepDownload from './components/steps/StepDownload.vue'

const appStore = useAppStore()
</script>

<template>
  <WizardLayout>
    <StepUploadExcel v-if="appStore.currentStep === 1" />
    <StepUploadPhotos v-else-if="appStore.currentStep === 2" />
    <StepProcessing v-else-if="appStore.currentStep === 3" />
    <StepReview v-else-if="appStore.currentStep === 4" />
    <StepDownload v-else-if="appStore.currentStep === 5" />
  </WizardLayout>
  <SettingsModal v-if="appStore.showSettings" />
</template>
