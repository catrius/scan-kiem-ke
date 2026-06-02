import { useAppStore } from '../stores/appStore'

const DRIVE_API = 'https://www.googleapis.com/drive/v3'

export function useGooglePhotos() {
  const appStore = useAppStore()

  function extractFolderId(url: string): string | null {
    const folderMatch = url.match(/\/folders\/([a-zA-Z0-9_-]+)/)
    if (folderMatch) return folderMatch[1]
    const idMatch = url.match(/id=([a-zA-Z0-9_-]+)/)
    if (idMatch) return idMatch[1]
    return null
  }

  async function fetchAlbumPhotos(folderUrl: string): Promise<Array<{ id: string; fileName: string; imageUrl: string; thumbnail: string }>> {
    if (!appStore.accessToken) {
      throw new Error('Not authenticated. Please sign in with Google first.')
    }

    const folderId = extractFolderId(folderUrl)
    if (!folderId) {
      throw new Error('Invalid Google Drive folder URL. Use a link like drive.google.com/drive/folders/...')
    }

    const items = await listFolderImages(folderId)
    if (items.length === 0) {
      throw new Error('No images found in this folder')
    }

    return items.map(item => ({
      id: item.id,
      fileName: item.name,
      imageUrl: `https://www.googleapis.com/drive/v3/files/${item.id}?alt=media`,
      thumbnail: item.thumbnailLink || '',
    }))
  }

  async function listFolderImages(folderId: string): Promise<Array<{ id: string; name: string; thumbnailLink?: string }>> {
    const items: Array<{ id: string; name: string; thumbnailLink?: string }> = []
    let pageToken: string | undefined

    do {
      const params = new URLSearchParams({
        q: `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
        fields: 'nextPageToken,files(id,name,thumbnailLink)',
        pageSize: '100',
        orderBy: 'name',
      })
      if (pageToken) params.set('pageToken', pageToken)

      const res = await fetch(`${DRIVE_API}/files?${params}`, {
        headers: { Authorization: `Bearer ${appStore.accessToken}` },
      })

      if (!res.ok) {
        const text = await res.text()
        throw new Error(`Failed to list folder contents (${res.status}): ${text}`)
      }

      const data = await res.json()
      if (data.files) items.push(...data.files)
      pageToken = data.nextPageToken
    } while (pageToken)

    return items
  }

  async function fetchThumbnailBlob(fileId: string): Promise<string> {
    const url = `${DRIVE_API}/files/${fileId}?alt=media`
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${appStore.accessToken}` },
    })
    if (!res.ok) return ''
    const blob = await res.blob()
    return URL.createObjectURL(blob)
  }

  async function fetchImageAsBase64(imageUrl: string): Promise<string> {
    const res = await fetch(imageUrl, {
      headers: { Authorization: `Bearer ${appStore.accessToken}` },
    })
    if (!res.ok) throw new Error(`Failed to fetch image (${res.status})`)
    const blob = await res.blob()
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = reader.result as string
        resolve(result.replace(/^data:[^;]+;base64,/, ''))
      }
      reader.onerror = () => reject(new Error('Failed to read image'))
      reader.readAsDataURL(blob)
    })
  }

  return { fetchAlbumPhotos, fetchThumbnailBlob, fetchImageAsBase64 }
}
