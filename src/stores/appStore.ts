import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import type { AppSettings } from '../types'

export const useAppStore = defineStore('app', () => {
  const currentStep = ref(1)
  const totalSteps = 5
  const showSettings = ref(false)

  const settings = useLocalStorage<AppSettings>('scan-kiem-ke-settings', {
    apiKey: '',
    geminiApiKey: '',
    clientId: '',
    concurrencyLimit: 5,
    itemCodeColumns: [],
    quantityColumns: [],
    headerRow: 1,
    sheetUrl: '',
    albumUrl: '',
  })

  const accessToken = ref('')

  const canGoNext = computed(() => currentStep.value < totalSteps)
  const canGoPrev = computed(() => currentStep.value > 1)
  const isAuthenticated = computed(() => !!accessToken.value)

  function nextStep() {
    if (canGoNext.value) currentStep.value++
  }

  function prevStep() {
    if (canGoPrev.value) currentStep.value--
  }

  function goToStep(step: number) {
    if (step >= 1 && step <= totalSteps) currentStep.value = step
  }

  function reset() {
    currentStep.value = 1
  }

  return {
    currentStep,
    totalSteps,
    showSettings,
    settings,
    accessToken,
    canGoNext,
    canGoPrev,
    isAuthenticated,
    nextStep,
    prevStep,
    goToStep,
    reset,
  }
})
