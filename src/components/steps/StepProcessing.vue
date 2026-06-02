<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useAppStore } from '../../stores/appStore'
import { useSheetsStore } from '../../stores/sheetsStore'
import { useOcrStore } from '../../stores/ocrStore'
import { useBatchProcessor } from '../../composables/useBatchProcessor'
import { useMatcher } from '../../composables/useMatcher'
import PhotoGrid from '../PhotoGrid.vue'

const appStore = useAppStore()
const sheetsStore = useSheetsStore()
const ocrStore = useOcrStore()
const { processAll, retryFailed } = useBatchProcessor()
const { matchAll } = useMatcher()

const progressPercent = () => {
  if (ocrStore.progress.total === 0) return 0
  return Math.round(
    ((ocrStore.progress.completed + ocrStore.progress.failed) / ocrStore.progress.total) * 100
  )
}

onMounted(() => {
  if (!ocrStore.isProcessing && ocrStore.progress.pending > 0) {
    processAll()
  }
})

function runMatch() {
  ocrStore.collectAllRows()
  ocrStore.matchedRows = matchAll(
    sheetsStore.rows,
    ocrStore.extractedRows,
    sheetsStore.headers,
    sheetsStore.itemCodeColumns,
    sheetsStore.quantityColumns,
  )
}

watch(() => ocrStore.allDone, (done) => {
  if (done) runMatch()
})

function reprocess() {
  for (const photo of ocrStore.photos) {
    ocrStore.updatePhotoStatus(photo.id, 'pending')
  }
  processAll()
}

const rematchMessage = ref('')

function rematch() {
  runMatch()
  const matched = ocrStore.matchedRows.filter(r => r.status === 'matched').length
  const total = ocrStore.matchedRows.length
  rematchMessage.value = `Re-matched: ${matched} of ${total} items matched.`
}

function goToReview() {
  appStore.nextStep()
}
</script>

<template>
  <div class="step">
    <h2>Processing Images</h2>
    <p>Running OCR on your photos. This may take a minute...</p>

    <div class="progress-section">
      <div class="progress-stats">
        <span>{{ ocrStore.progress.completed }} / {{ ocrStore.progress.total }} completed</span>
        <span v-if="ocrStore.progress.failed > 0" class="failed-count">
          {{ ocrStore.progress.failed }} failed
        </span>
      </div>
      <div class="progress-bar">
        <div class="progress-bar-fill" :style="{ width: progressPercent() + '%' }"></div>
      </div>
    </div>

    <PhotoGrid />

    <div v-if="ocrStore.allDone" class="done-section">
      <p class="done-text">
        Processing complete! Extracted {{ ocrStore.extractedRows.length }} rows from photos.
      </p>
      <div class="done-actions">
        <button
          v-if="ocrStore.progress.failed > 0"
          class="btn btn-secondary"
          @click="retryFailed"
        >Retry Failed ({{ ocrStore.progress.failed }})</button>
        <button class="btn btn-secondary" @click="reprocess">
          Reprocess All
        </button>
        <button class="btn btn-secondary" @click="rematch">
          Re-match Only
        </button>
      </div>
      <p v-if="rematchMessage" class="rematch-msg">{{ rematchMessage }}</p>
    </div>

    <div class="step-actions">
      <button class="btn btn-secondary" @click="appStore.prevStep()">&larr; Back</button>
      <button
        class="btn btn-primary"
        :disabled="!ocrStore.allDone"
        @click="goToReview"
      >Review Results &rarr;</button>
    </div>
  </div>
</template>

<style scoped>
.step {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem 0;
}

.progress-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.progress-stats {
  display: flex;
  justify-content: space-between;
  font-size: 0.875rem;
}

.failed-count {
  color: var(--danger);
}

.done-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  background: rgba(34, 197, 94, 0.1);
  border-radius: 8px;
}

.done-text {
  color: var(--success);
  font-weight: 500;
}

.done-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.rematch-msg {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--accent);
}

.step-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1rem;
}
</style>
