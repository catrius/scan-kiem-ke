<script setup lang="ts">
import { useOcrStore } from '../stores/ocrStore'

const ocrStore = useOcrStore()
</script>

<template>
  <div class="photo-grid">
    <div
      v-for="photo in ocrStore.photos"
      :key="photo.id"
      class="photo-item"
      :class="photo.status"
    >
      <img v-if="photo.thumbnail" :src="photo.thumbnail" :alt="photo.fileName" />
      <div v-else class="placeholder">{{ photo.fileName.slice(0, 10) }}</div>
      <div class="photo-overlay">
        <span v-if="photo.status === 'processing'" class="spinner"></span>
        <span v-else-if="photo.status === 'done'" class="status-icon done">&#10003;</span>
        <span v-else-if="photo.status === 'error'" class="status-icon error">&#10007;</span>
      </div>
      <button
        v-if="photo.status === 'pending'"
        class="remove-btn"
        @click="ocrStore.removePhoto(photo.id)"
        title="Remove"
      >&times;</button>
    </div>
  </div>
</template>

<style scoped>
.photo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 0.5rem;
}

.photo-item {
  position: relative;
  aspect-ratio: 3/4;
  border-radius: 8px;
  overflow: hidden;
  border: 2px solid var(--border);
  transition: border-color 0.2s;
}

.photo-item.done {
  border-color: var(--success);
}

.photo-item.error {
  border-color: var(--danger);
}

.photo-item.processing {
  border-color: var(--accent);
}

.photo-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-secondary);
  font-size: 0.625rem;
  color: var(--text);
  padding: 0.25rem;
  text-align: center;
  word-break: break-all;
}

.photo-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.status-icon {
  font-size: 1.5rem;
  font-weight: bold;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.status-icon.done {
  background: var(--success);
  color: white;
}

.status-icon.error {
  background: var(--danger);
  color: white;
}

.spinner {
  width: 24px;
  height: 24px;
  border: 3px solid var(--accent-bg);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.remove-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  font-size: 0.875rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s;
}

.photo-item:hover .remove-btn {
  opacity: 1;
}
</style>
