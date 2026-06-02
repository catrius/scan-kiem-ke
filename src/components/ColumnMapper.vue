<script setup lang="ts">
import { useSheetsStore } from '../stores/sheetsStore'

const sheetsStore = useSheetsStore()

function onCodeColumnChange(idx: number, e: Event) {
  const value = (e.target as HTMLSelectElement).value
  sheetsStore.updateItemCodeColumn(idx, value)
}

function onQtyColumnChange(idx: number, e: Event) {
  const value = (e.target as HTMLSelectElement).value
  sheetsStore.updateQuantityColumn(idx, value)
}
</script>

<template>
  <div class="column-mapper">
    <div class="col-group">
      <label>Item Code Columns</label>
      <div
        v-for="(col, idx) in sheetsStore.itemCodeColumns"
        :key="idx"
        class="col-row"
      >
        <select :value="col" @change="onCodeColumnChange(idx, $event)">
          <option v-for="h in sheetsStore.headers" :key="h" :value="h">{{ h }}</option>
        </select>
        <button
          v-if="sheetsStore.itemCodeColumns.length > 1"
          class="btn-remove"
          @click="sheetsStore.removeItemCodeColumn(idx)"
          title="Remove"
        >&times;</button>
      </div>
      <button class="btn btn-secondary btn-sm" @click="sheetsStore.addItemCodeColumn()">
        + Add column
      </button>
    </div>

    <div class="col-group">
      <label>Quantity Columns</label>
      <div
        v-for="(pair, idx) in sheetsStore.quantityUnitPairs"
        :key="idx"
        class="col-row"
      >
        <select :value="pair.column" @change="onQtyColumnChange(idx, $event)">
          <option v-for="h in sheetsStore.headers" :key="h" :value="h">{{ h }}</option>
        </select>
        <span v-if="pair.unitColumn" class="unit-hint">{{ pair.unitColumn }}</span>
        <button
          v-if="sheetsStore.quantityColumns.length > 1"
          class="btn-remove"
          @click="sheetsStore.removeQuantityColumn(idx)"
          title="Remove"
        >&times;</button>
      </div>
      <button class="btn btn-secondary btn-sm" @click="sheetsStore.addQuantityColumn()">
        + Add column
      </button>
    </div>
  </div>
</template>

<style scoped>
.column-mapper {
  display: flex;
  gap: 2rem;
  flex-wrap: wrap;
}

.col-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
  min-width: 200px;
}

.col-group > label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--text-h);
}

.col-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.col-row select {
  flex: 1;
  min-width: 120px;
}

.unit-hint {
  font-size: 0.75rem;
  color: var(--text);
  font-style: italic;
  white-space: nowrap;
}

.btn-remove {
  background: none;
  border: none;
  color: var(--danger);
  font-size: 1.25rem;
  cursor: pointer;
  padding: 0 0.375rem;
  line-height: 1;
}

.btn-sm {
  padding: 0.3rem 0.75rem;
  font-size: 0.75rem;
  align-self: flex-start;
}
</style>
