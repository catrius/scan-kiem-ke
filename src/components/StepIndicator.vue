<script setup lang="ts">
import { useAppStore } from '../stores/appStore'

const appStore = useAppStore()

const stepLabels = ['Google Sheet', 'Drive Folder', 'Processing', 'Review', 'Write Back']
</script>

<template>
  <div class="step-indicator">
    <div
      v-for="(label, idx) in stepLabels"
      :key="idx"
      class="step"
      :class="{
        active: appStore.currentStep === idx + 1,
        completed: appStore.currentStep > idx + 1,
      }"
      @click="appStore.goToStep(idx + 1)"
    >
      <div class="step-circle">
        <span v-if="appStore.currentStep > idx + 1">&#10003;</span>
        <span v-else>{{ idx + 1 }}</span>
      </div>
      <span class="step-label">{{ label }}</span>
    </div>
  </div>
</template>

<style scoped>
.step-indicator {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  padding: 1.5rem 1rem;
  flex-wrap: wrap;
}

.step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  opacity: 0.5;
  transition: opacity 0.2s;
  min-width: 80px;
}

.step.active,
.step.completed {
  opacity: 1;
}

.step-circle {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 0.875rem;
  border: 2px solid var(--accent-border, #ccc);
  color: var(--text-secondary, #666);
  transition: all 0.2s;
}

.step.active .step-circle {
  background: var(--accent, #aa3bff);
  border-color: var(--accent, #aa3bff);
  color: white;
}

.step.completed .step-circle {
  background: var(--accent, #aa3bff);
  border-color: var(--accent, #aa3bff);
  color: white;
}

.step-label {
  font-size: 0.75rem;
  text-align: center;
  color: var(--text-secondary, #666);
}

.step.active .step-label {
  color: var(--text-primary, #333);
  font-weight: 600;
}
</style>
