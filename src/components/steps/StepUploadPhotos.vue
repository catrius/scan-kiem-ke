<script setup lang="ts">
import { ref } from 'vue'
import { useAppStore } from '../../stores/appStore'
import { useOcrStore } from '../../stores/ocrStore'
import { useGoogleAuth } from '../../composables/useGoogleAuth'
import { useGooglePhotos } from '../../composables/useGooglePhotos'
import PhotoGrid from '../PhotoGrid.vue'

const appStore = useAppStore()
const ocrStore = useOcrStore()
const { signIn } = useGoogleAuth()
const { fetchAlbumPhotos, fetchThumbnailBlob } = useGooglePhotos()

const albumUrl = ref(appStore.settings.albumUrl || '')
const loading = ref(false)
const error = ref('')

async function loadAlbum() {
  if (!albumUrl.value.trim()) return
  error.value = ''

  if (!appStore.settings.apiKey || !appStore.settings.clientId) {
    appStore.showSettings = true
    return
  }

  if (!appStore.isAuthenticated) {
    try {
      await signIn()
    } catch (e) {
      error.value = (e as Error).message
      return
    }
  }

  loading.value = true
  try {
    appStore.settings.albumUrl = albumUrl.value.trim()
    const photos = await fetchAlbumPhotos(albumUrl.value.trim())
    if (photos.length === 0) {
      error.value = 'No photos found in this album'
      return
    }
    ocrStore.addPhotosFromAlbum(photos)
    loadThumbnails()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    loading.value = false
  }
}

async function loadThumbnails() {
  const photosWithoutThumbs = ocrStore.photos.filter(p => !p.thumbnail)
  for (const photo of photosWithoutThumbs) {
    try {
      const blobUrl = await fetchThumbnailBlob(photo.id)
      if (blobUrl) photo.thumbnail = blobUrl
    } catch {
      // skip failed thumbnails
    }
  }
}

function startProcessing() {
  if (!appStore.settings.apiKey) {
    appStore.showSettings = true
    return
  }
  appStore.nextStep()
}
</script>

<template>
  <div class="step">
    <h2>Google Drive Photos Folder</h2>
    <p>Paste the link to a shared Google Drive folder containing photos of your filled-in sheets.</p>

    <div class="url-input-group">
      <input
        type="text"
        v-model="albumUrl"
        placeholder="https://drive.google.com/drive/folders/..."
        @keydown.enter="loadAlbum"
      />
      <button
        class="btn btn-primary"
        :disabled="!albumUrl.trim() || loading"
        @click="loadAlbum"
      >{{ loading ? 'Loading...' : 'Load Folder' }}</button>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>

    <div v-if="ocrStore.photos.length > 0" class="photos-section">
      <div class="photos-header">
        <span>{{ ocrStore.photos.length }} photo{{ ocrStore.photos.length > 1 ? 's' : '' }} loaded from album</span>
      </div>
      <PhotoGrid />
    </div>

    <div class="step-actions">
      <button class="btn btn-secondary" @click="appStore.prevStep()">&larr; Back</button>
      <button
        class="btn btn-primary"
        :disabled="ocrStore.photos.length === 0"
        @click="startProcessing"
      >Start Processing &rarr;</button>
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

.photos-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.photos-header {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-h);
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
