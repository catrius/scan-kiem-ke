<script setup lang="ts">
import { useAppStore } from '../../stores/appStore'
import { useOcrStore } from '../../stores/ocrStore'
import ReviewTable from '../ReviewTable.vue'

const appStore = useAppStore()
const ocrStore = useOcrStore()

const matchedCount = () => ocrStore.matchedRows.filter(r => r.status === 'matched').length
const totalCount = () => ocrStore.matchedRows.length
</script>

<template>
  <div class="step">
    <h2>Review & Correct</h2>
    <p>
      {{ matchedCount() }} of {{ totalCount() }} items matched.
      Edit quantities below if the OCR made mistakes.
    </p>

    <ReviewTable />

    <div class="step-actions">
      <button class="btn btn-secondary" @click="appStore.prevStep()">&larr; Back</button>
      <button class="btn btn-primary" @click="appStore.nextStep()">
        Write to Sheet &rarr;
      </button>
    </div>
  </div>
</template>

<style scoped>
.step {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem 0;
  flex: 1;
  min-height: 0;
}

.step-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1rem;
}
</style>
