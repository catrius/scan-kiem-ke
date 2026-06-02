import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { PhotoItem, OcrExtractedRow, MatchedRow } from '../types'

export const useOcrStore = defineStore('ocr', () => {
  const photos = ref<PhotoItem[]>([])
  const extractedRows = ref<OcrExtractedRow[]>([])
  const matchedRows = ref<MatchedRow[]>([])
  const isProcessing = ref(false)

  const progress = computed(() => ({
    total: photos.value.length,
    completed: photos.value.filter(p => p.status === 'done').length,
    failed: photos.value.filter(p => p.status === 'error').length,
    pending: photos.value.filter(p => p.status === 'pending').length,
  }))

  const allDone = computed(() =>
    photos.value.length > 0 && photos.value.every(p => p.status === 'done' || p.status === 'error')
  )

  function addPhotosFromAlbum(items: Array<{ id: string; fileName: string; imageUrl: string; thumbnail: string }>) {
    const newPhotos: PhotoItem[] = items.map(item => ({
      id: item.id,
      fileName: item.fileName,
      imageUrl: item.imageUrl,
      thumbnail: item.thumbnail,
      status: 'pending',
    }))
    photos.value = newPhotos
  }

  function removePhoto(id: string) {
    const idx = photos.value.findIndex(p => p.id === id)
    if (idx >= 0) {
      photos.value.splice(idx, 1)
    }
  }

  function updatePhotoStatus(id: string, status: PhotoItem['status'], result?: OcrExtractedRow[], error?: string) {
    const photo = photos.value.find(p => p.id === id)
    if (photo) {
      photo.status = status
      if (result) photo.result = result
      if (error) photo.error = error
    }
  }

  function collectAllRows() {
    extractedRows.value = photos.value
      .filter(p => p.status === 'done' && p.result)
      .flatMap(p => p.result!)
  }

  function reset() {
    photos.value = []
    extractedRows.value = []
    matchedRows.value = []
    isProcessing.value = false
  }

  return {
    photos,
    extractedRows,
    matchedRows,
    isProcessing,
    progress,
    allDone,
    addPhotosFromAlbum,
    removePhoto,
    updatePhotoStatus,
    collectAllRows,
    reset,
  }
})
