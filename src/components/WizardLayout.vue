<script setup lang="ts">
import { useAppStore } from '../stores/appStore'
import StepIndicator from './StepIndicator.vue'

const appStore = useAppStore()
</script>

<template>
  <div class="wizard-layout">
    <header class="wizard-header">
      <h1>Scan Kiem Ke</h1>
      <button class="btn-icon" @click="appStore.showSettings = true" title="Settings">
        &#9881;
      </button>
    </header>
    <StepIndicator />
    <main class="wizard-content">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.wizard-layout {
  max-width: 1600px;
  margin: 0 auto;
  padding: 1rem 2rem;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.wizard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 0;
}

.wizard-header h1 {
  font-size: 1.5rem;
  margin: 0;
}

.btn-icon {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 8px;
  transition: background 0.2s;
}

.btn-icon:hover {
  background: var(--bg-secondary, #f0f0f0);
}

.wizard-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}
</style>
