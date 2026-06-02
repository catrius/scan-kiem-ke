<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAppStore } from '../../stores/appStore'
import { useSheetsStore } from '../../stores/sheetsStore'
import type { MergeInfo } from '../../stores/sheetsStore'
import ColumnMapper from '../ColumnMapper.vue'

const appStore = useAppStore()
const sheetsStore = useSheetsStore()
const sheetUrl = ref(appStore.settings.sheetUrl || '')

const PREVIEW_ROWS = 15

const headerRowDisplay = computed({
  get: () => sheetsStore.headerRowIndex + 1,
  set: (val: number) => {
    sheetsStore.setHeaderRow(Math.max(0, val - 1))
  },
})

interface CellInfo {
  value: string
  colspan: number
  rowspan: number
  hidden: boolean
}

const previewGrid = computed(() => {
  const values = sheetsStore.rawValues.slice(0, PREVIEW_ROWS)
  if (values.length === 0) return []

  const maxCols = Math.max(...values.map(r => r.length))
  const grid: CellInfo[][] = values.map((row, rowIdx) => {
    const cells: CellInfo[] = []
    for (let col = 0; col < maxCols; col++) {
      const merge = findMergeAt(rowIdx, col, sheetsStore.merges)
      if (merge && (rowIdx !== merge.startRowIndex || col !== merge.startColumnIndex)) {
        cells.push({ value: '', colspan: 1, rowspan: 1, hidden: true })
      } else if (merge) {
        cells.push({
          value: row[col] ?? '',
          colspan: Math.min(merge.endColumnIndex, maxCols) - merge.startColumnIndex,
          rowspan: Math.min(merge.endRowIndex, PREVIEW_ROWS) - merge.startRowIndex,
          hidden: false,
        })
      } else {
        cells.push({ value: row[col] ?? '', colspan: 1, rowspan: 1, hidden: false })
      }
    }
    return cells
  })

  return grid
})

function findMergeAt(row: number, col: number, merges: MergeInfo[]): MergeInfo | undefined {
  return merges.find(m =>
    row >= m.startRowIndex && row < m.endRowIndex &&
    col >= m.startColumnIndex && col < m.endColumnIndex
  )
}

async function loadSheet() {
  if (!sheetUrl.value.trim()) return
  if (!appStore.settings.apiKey) {
    appStore.showSettings = true
    return
  }
  appStore.settings.sheetUrl = sheetUrl.value.trim()
  await sheetsStore.loadFromUrl(sheetUrl.value.trim())
}
</script>

<template>
  <div class="step">
    <h2>Connect Google Spreadsheet</h2>
    <p>Paste the link to your inventory Google Sheet. Make sure it's shared (viewable by anyone with the link).</p>

    <div class="url-input-group">
      <input
        type="text"
        v-model="sheetUrl"
        placeholder="https://docs.google.com/spreadsheets/d/..."
        @keydown.enter="loadSheet"
      />
      <button
        class="btn btn-primary"
        :disabled="!sheetUrl.trim() || sheetsStore.loading"
        @click="loadSheet"
      >{{ sheetsStore.loading ? 'Loading...' : 'Load Sheet' }}</button>
    </div>

    <p v-if="sheetsStore.error" class="error-text">{{ sheetsStore.error }}</p>

    <div v-if="sheetsStore.availableTabs.length > 0" class="sheet-loaded">
      <div class="file-info">
        <div class="tab-picker">
          <label>Tab</label>
          <select
            :value="sheetsStore.sheetName"
            @change="sheetsStore.loadTab(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="tab in sheetsStore.availableTabs" :key="tab.sheetId" :value="tab.title">
              {{ tab.title }}
            </option>
          </select>
        </div>
        <span class="row-count">{{ sheetsStore.rows.length }} rows</span>
      </div>

      <template v-if="sheetsStore.rawValues.length > 0">
      <div class="header-row-group">
        <label>Header row (row with column names)</label>
        <input
          type="number"
          v-model.number="headerRowDisplay"
          min="1"
          :max="sheetsStore.rawValues.length"
        />
      </div>

      <ColumnMapper />

      <div class="preview-section">
        <h3>Raw Sheet Preview</h3>
        <div class="table-scroll">
          <table class="data-table">
            <tbody>
              <tr
                v-for="(row, rowIdx) in previewGrid"
                :key="rowIdx"
                :class="{ 'header-row-highlight': rowIdx === sheetsStore.headerRowIndex }"
              >
                <td class="row-num">{{ rowIdx + 1 }}</td>
                <template v-for="(cell, ci) in row" :key="ci">
                  <td
                    v-if="!cell.hidden"
                    :colspan="cell.colspan > 1 ? cell.colspan : undefined"
                    :rowspan="cell.rowspan > 1 ? cell.rowspan : undefined"
                    :class="{ 'merged-cell': cell.colspan > 1 || cell.rowspan > 1 }"
                  >{{ cell.value }}</td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      </template>
    </div>

    <div class="step-actions">
      <div></div>
      <button
        class="btn btn-primary"
        :disabled="sheetsStore.rows.length === 0"
        @click="appStore.nextStep()"
      >Next &rarr;</button>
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

.url-input-group {
  display: flex;
  gap: 0.5rem;
}

.url-input-group input {
  flex: 1;
  min-width: 0;
}

.sheet-loaded {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.header-row-group {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.header-row-group label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--text-h);
}

.header-row-group input {
  width: 70px;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 1rem;
  background: var(--accent-bg);
  border-radius: 8px;
}

.tab-picker {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.tab-picker label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--text-h);
}

.tab-picker select {
  min-width: 120px;
}

.row-count {
  font-size: 0.8125rem;
  color: var(--text);
}

.preview-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.table-scroll {
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  max-height: 280px;
  overflow-y: auto;
}

.header-row-highlight td {
  background: var(--accent-bg);
  font-weight: 600;
  color: var(--text-h);
}

.row-num {
  color: var(--text);
  font-size: 0.75rem;
  text-align: center;
  min-width: 30px;
  opacity: 0.6;
}

.merged-cell {
  text-align: center;
  vertical-align: middle;
}

.error-text {
  color: var(--danger);
  font-size: 0.875rem;
}

.step-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1rem;
}
</style>
