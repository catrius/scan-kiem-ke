<script setup lang="ts">
import { ref, computed } from 'vue'
import { useOcrStore } from '../stores/ocrStore'
import { useSheetsStore } from '../stores/sheetsStore'

const ocrStore = useOcrStore()
const sheetsStore = useSheetsStore()
const filter = ref<'all' | 'issues' | 'unmatched'>('all')

const filteredRows = computed(() => {
  const rows = ocrStore.matchedRows
  switch (filter.value) {
    case 'issues':
      return rows.filter(r => r.status === 'parse-error' || r.status === 'empty')
    case 'unmatched':
      return rows.filter(r => r.status === 'unmatched')
    default:
      return rows
  }
})

const columnsConfig = computed(() =>
  sheetsStore.headers.map(h => ({
    header: h,
    isQuantity: sheetsStore.quantityColumns.includes(h),
    quantityIndex: sheetsStore.quantityColumns.indexOf(h),
    isItemCode: sheetsStore.itemCodeColumns.includes(h),
  }))
)

function getDisplayQuantity(row: typeof ocrStore.matchedRows[0], colIdx: number): string {
  const val = row.correctedQuantities[colIdx]
  if (val !== null) return String(val)
  return ''
}

function updateQuantity(rowIdx: number, colIdx: number, value: string) {
  const realIdx = ocrStore.matchedRows.indexOf(filteredRows.value[rowIdx])
  if (realIdx >= 0) {
    if (value === '') {
      ocrStore.matchedRows[realIdx].correctedQuantities[colIdx] = null
    } else if (value.startsWith('=')) {
      ocrStore.matchedRows[realIdx].correctedQuantities[colIdx] = value
    } else {
      const num = Number(value)
      ocrStore.matchedRows[realIdx].correctedQuantities[colIdx] = isNaN(num) ? value : num
    }
  }
}

function getConfidenceClass(confidence: number): string {
  if (confidence >= 0.8) return 'badge-success'
  if (confidence >= 0.5) return 'badge-warning'
  return 'badge-danger'
}
</script>

<template>
  <div class="review-table-wrapper">
    <div class="filter-bar">
      <button
        class="btn btn-secondary"
        :class="{ active: filter === 'all' }"
        @click="filter = 'all'"
      >All ({{ ocrStore.matchedRows.length }})</button>
      <button
        class="btn btn-secondary"
        :class="{ active: filter === 'issues' }"
        @click="filter = 'issues'"
      >Issues</button>
      <button
        class="btn btn-secondary"
        :class="{ active: filter === 'unmatched' }"
        @click="filter = 'unmatched'"
      >Not in Photos</button>
    </div>

    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th v-for="col in columnsConfig" :key="col.header" :class="{ 'qty-col': col.isQuantity }">
              {{ col.header }}
            </th>
            <th>Confidence</th>
            <th>Status</th>
            <th>OCR Raw</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, idx) in filteredRows" :key="row.excelRow.rowIndex">
            <td v-for="col in columnsConfig" :key="col.header" :class="{ 'code-cell': col.isItemCode }">
              <input
                v-if="col.isQuantity"
                type="text"
                class="qty-input"
                :value="getDisplayQuantity(row, col.quantityIndex)"
                @input="updateQuantity(idx, col.quantityIndex, ($event.target as HTMLInputElement).value)"
                placeholder="-"
              />
              <span v-else>{{ row.excelRow.rawData[col.header] ?? '' }}</span>
            </td>
            <td>
              <span
                v-if="row.ocrResult"
                class="badge"
                :class="getConfidenceClass(row.ocrResult.confidence)"
              >{{ Math.round(row.ocrResult.confidence * 100) }}%</span>
              <span v-else class="badge badge-danger">N/A</span>
            </td>
            <td>
              <span class="badge" :class="{
                'badge-success': row.status === 'matched',
                'badge-warning': row.status === 'empty',
                'badge-danger': row.status === 'unmatched' || row.status === 'parse-error',
              }">{{ row.status }}</span>
            </td>
            <td class="raw-cell">
              <template v-if="row.ocrResult">
                {{ row.ocrResult.cells.join(' | ') }}
              </template>
              <template v-else>
                <span class="not-found">Not found in photos</span>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.review-table-wrapper {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  flex: 1;
  min-height: 0;
}

.filter-bar {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.filter-bar .btn.active {
  border-color: var(--accent);
  background: var(--accent-bg);
  color: var(--accent);
}

.table-scroll {
  flex: 1;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
}

.qty-col {
  background: var(--accent-bg);
}

.qty-input {
  width: 90px;
  padding: 0.25rem 0.5rem;
  border: 1px solid var(--border);
  border-radius: 4px;
  font-size: 0.875rem;
  background: var(--bg);
  color: var(--text-h);
}

.qty-input:focus {
  outline: none;
  border-color: var(--accent);
}

.code-cell {
  font-family: var(--mono);
}

.raw-cell {
  font-size: 0.6875rem;
  font-family: var(--mono);
  color: var(--text);
  max-width: 350px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.raw-cell:hover {
  white-space: normal;
  word-break: break-all;
}

.not-found {
  color: var(--danger);
  font-style: italic;
  font-family: var(--sans);
}
</style>
