<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAppStore } from '../../stores/appStore'
import { useSheetsStore } from '../../stores/sheetsStore'
import { useOcrStore } from '../../stores/ocrStore'
import { useGoogleAuth } from '../../composables/useGoogleAuth'

const appStore = useAppStore()
const sheetsStore = useSheetsStore()
const ocrStore = useOcrStore()
const { signIn } = useGoogleAuth()

const writing = ref(false)
const writeError = ref('')
const writeSuccess = ref(false)

const updatedCount = computed(() =>
  ocrStore.matchedRows.filter(r => r.correctedQuantities.some(q => q !== null)).length
)

async function writeToSheet() {
  writeError.value = ''
  writeSuccess.value = false

  if (!appStore.isAuthenticated) {
    try {
      await signIn()
    } catch (e) {
      writeError.value = (e as Error).message
      return
    }
  }

  writing.value = true
  try {
    const quantityMap = new Map<number, (number | string)[]>()
    for (const row of ocrStore.matchedRows) {
      if (row.correctedQuantities.some(q => q !== null)) {
        quantityMap.set(
          row.excelRow.rowIndex,
          row.correctedQuantities.map(q => q ?? ''),
        )
      }
    }

    await sheetsStore.writeBackQuantities(quantityMap)
    writeSuccess.value = true
  } catch (e) {
    writeError.value = (e as Error).message
  } finally {
    writing.value = false
  }
}

function startOver() {
  sheetsStore.reset()
  ocrStore.reset()
  appStore.reset()
}
</script>

<template>
  <div class="step">
    <h2>Write Back to Google Sheet</h2>

    <div class="summary-card">
      <div class="summary-stat">
        <span class="stat-value">{{ updatedCount }}</span>
        <span class="stat-label">rows to update</span>
      </div>
      <div class="summary-stat">
        <span class="stat-value">{{ sheetsStore.rows.length }}</span>
        <span class="stat-label">total rows</span>
      </div>
      <div class="summary-stat">
        <span class="stat-value">{{ ocrStore.photos.length }}</span>
        <span class="stat-label">photos processed</span>
      </div>
    </div>

    <div class="write-section">
      <p v-if="!appStore.isAuthenticated" class="auth-notice">
        You'll be asked to sign in with Google to write to the sheet.
      </p>

      <button
        class="btn btn-primary btn-large"
        :disabled="writing || updatedCount === 0"
        @click="writeToSheet"
      >
        {{ writing ? 'Writing...' : 'Write to Google Sheet' }}
      </button>

      <p v-if="writeError" class="error-text">{{ writeError }}</p>

      <div v-if="writeSuccess" class="success-card">
        <p>Successfully updated {{ updatedCount }} rows in the Google Sheet!</p>
        <a
          :href="appStore.settings.sheetUrl"
          target="_blank"
          rel="noopener"
          class="btn btn-secondary"
        >Open Sheet in New Tab</a>
      </div>
    </div>

    <div class="step-actions">
      <button class="btn btn-secondary" @click="appStore.prevStep()">&larr; Back to Review</button>
      <button class="btn btn-secondary" @click="startOver">Start Over</button>
    </div>
  </div>
</template>

<style scoped>
.step {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 1rem 0;
  align-items: center;
  text-align: center;
}

.summary-card {
  display: flex;
  gap: 2rem;
  padding: 1.5rem 2rem;
  background: var(--bg-secondary);
  border-radius: 12px;
  border: 1px solid var(--border);
}

.summary-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.stat-value {
  font-size: 2rem;
  font-weight: 700;
  color: var(--accent);
}

.stat-label {
  font-size: 0.8125rem;
  color: var(--text);
}

.write-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.auth-notice {
  font-size: 0.875rem;
  color: var(--text);
}

.btn-large {
  padding: 0.875rem 2rem;
  font-size: 1rem;
}

.error-text {
  color: var(--danger);
  font-size: 0.875rem;
}

.success-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  background: rgba(34, 197, 94, 0.1);
  border-radius: 8px;
  color: var(--success);
  font-weight: 500;
}

.step-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1rem;
  width: 100%;
}
</style>
