import { useAppStore } from '../stores/appStore'
import { useOcrStore } from '../stores/ocrStore'
import { useSheetsStore } from '../stores/sheetsStore'
import { extractTableWithGemini, RateLimitError } from './useGeminiOcr'
import { useGooglePhotos } from './useGooglePhotos'
import { createConcurrencyLimiter } from '../utils/concurrency'

export function useBatchProcessor() {
  const appStore = useAppStore()
  const ocrStore = useOcrStore()
  const sheetsStore = useSheetsStore()
  const { fetchImageAsBase64 } = useGooglePhotos()

  async function processAll() {
    ocrStore.isProcessing = true
    const limit = createConcurrencyLimiter(appStore.settings.concurrencyLimit)
    const pending = ocrStore.photos.filter(p => p.status === 'pending')

    const columnNames = sheetsStore.headers

    const tasks = pending.map(photo =>
      limit(async () => {
        ocrStore.updatePhotoStatus(photo.id, 'processing')
        try {
          const base64 = await fetchImageAsBase64(photo.imageUrl)
          const rows = await callWithRetry(base64, appStore.settings.geminiApiKey, columnNames, photo.fileName)
          ocrStore.updatePhotoStatus(photo.id, 'done', rows)
        } catch (e) {
          ocrStore.updatePhotoStatus(photo.id, 'error', undefined, (e as Error).message)
        }
      })
    )

    await Promise.allSettled(tasks)
    ocrStore.isProcessing = false
  }

  async function retryFailed() {
    const failed = ocrStore.photos.filter(p => p.status === 'error')
    for (const photo of failed) {
      ocrStore.updatePhotoStatus(photo.id, 'pending')
    }
    await processAll()
  }

  return { processAll, retryFailed }
}

async function callWithRetry(
  base64: string,
  apiKey: string,
  columnNames: string[],
  sourceImage: string,
  maxRetries = 3,
) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await extractTableWithGemini(base64, apiKey, columnNames, sourceImage)
    } catch (e) {
      if (e instanceof RateLimitError && attempt < maxRetries - 1) {
        const delay = Math.pow(2, attempt) * 1000 + Math.random() * 500
        await new Promise(resolve => setTimeout(resolve, delay))
        continue
      }
      throw e
    }
  }
  throw new Error('Max retries exceeded')
}
