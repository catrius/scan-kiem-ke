import { useAppStore } from '../stores/appStore'

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(config: {
            client_id: string
            scope: string
            prompt?: string
            callback: (response: { access_token?: string; error?: string }) => void
          }): { requestAccessToken(): void }
        }
      }
    }
  }
}

let scriptLoaded = false

function loadGisScript(): Promise<void> {
  if (scriptLoaded) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]')
    if (existing) {
      scriptLoaded = true
      resolve()
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => { scriptLoaded = true; resolve() }
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'))
    document.head.appendChild(script)
  })
}

const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.readonly',
].join(' ')

export function useGoogleAuth() {
  const appStore = useAppStore()

  async function signIn(): Promise<void> {
    if (!appStore.settings.clientId) {
      throw new Error('Google OAuth Client ID is not configured. Open Settings to add it.')
    }

    await loadGisScript()

    return new Promise((resolve, reject) => {
      const client = window.google!.accounts.oauth2.initTokenClient({
        client_id: appStore.settings.clientId,
        scope: SCOPES,
        prompt: 'consent',
        callback: (response) => {
          if (response.error) {
            reject(new Error(`Google sign-in failed: ${response.error}`))
          } else if (response.access_token) {
            appStore.accessToken = response.access_token
            resolve()
          }
        },
      })
      client.requestAccessToken()
    })
  }

  function signOut() {
    appStore.accessToken = ''
  }

  return { signIn, signOut }
}
