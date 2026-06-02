<script setup lang="ts">
import { useAppStore } from '../stores/appStore'
import { useGoogleAuth } from '../composables/useGoogleAuth'

const appStore = useAppStore()
const { signIn, signOut } = useGoogleAuth()
</script>

<template>
  <div class="modal-overlay" @click.self="appStore.showSettings = false">
    <div class="modal">
      <div class="modal-header">
        <h2>Settings</h2>
        <button class="btn-close" @click="appStore.showSettings = false">&times;</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>Google Cloud API Key</label>
          <input
            type="text"
            v-model="appStore.settings.apiKey"
            placeholder="AIza..."
          />
          <small>Used for reading public Google Sheets. Get one from Google Cloud Console.</small>
        </div>
        <div class="form-group">
          <label>Gemini API Key</label>
          <input
            type="text"
            v-model="appStore.settings.geminiApiKey"
            placeholder="AIza..."
          />
          <small>For OCR. Get one from <a href="https://aistudio.google.com/apikey" target="_blank">AI Studio</a> — click "Create API key in new project".</small>
        </div>
        <div class="form-group">
          <label>Google OAuth Client ID</label>
          <input
            type="text"
            v-model="appStore.settings.clientId"
            placeholder="123456789.apps.googleusercontent.com"
          />
          <small>Required to write back to Google Sheets. Create an OAuth 2.0 Client ID in Cloud Console.</small>
        </div>
        <div class="form-group">
          <label>Concurrent OCR Requests</label>
          <input
            type="number"
            v-model.number="appStore.settings.concurrencyLimit"
            min="1"
            max="10"
          />
          <small>Number of images processed simultaneously (1-10).</small>
        </div>
        <div class="form-group">
          <label>Google Account</label>
          <div v-if="appStore.isAuthenticated" class="auth-status">
            <span class="badge badge-success">Signed in</span>
            <button class="btn btn-secondary btn-sm" @click="signOut">Sign Out</button>
          </div>
          <button v-else class="btn btn-secondary" @click="signIn">
            Sign in with Google
          </button>
          <small>Sign in to allow writing quantities back to the sheet.</small>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal {
  background: var(--bg);
  border-radius: 12px;
  padding: 1.5rem;
  width: 90%;
  max-width: 480px;
  box-shadow: var(--shadow);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.btn-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: var(--text);
  padding: 0.25rem 0.5rem;
}

.modal-body {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.form-group label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-h);
}

.form-group small {
  font-size: 0.75rem;
  color: var(--text);
}

.form-group input {
  width: 100%;
}

.auth-status {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.btn-sm {
  padding: 0.375rem 0.75rem;
  font-size: 0.8125rem;
}
</style>
