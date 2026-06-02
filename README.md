# Scan Kiem Ke

Inventory check (kiem ke) tool that uses Gemini AI to OCR photos of filled-in inventory sheets and writes quantities back to Google Sheets.

## Flow

1. **Google Sheet** — paste your inventory sheet link, pick the tab, set header row, map item code and quantity columns
2. **Drive Folder** — paste a shared Google Drive folder link containing photos of your filled-in printed sheets
3. **Processing** — Gemini 2.5 Flash extracts table data from each photo
4. **Review** — review matched results, fix any issues, edit quantities
5. **Write Back** — writes quantities directly to the Google Sheet

## Setup

### Prerequisites

- Node.js 18+
- A Google Cloud project with billing enabled
- A Google account

### Google Cloud Setup

1. **Enable APIs**: Google Sheets API, Google Drive API
2. **Create OAuth 2.0 Client ID** (Web application type):
   - Authorized JavaScript origins: `http://localhost:5173`
   - Authorized redirect URIs: `http://localhost:5173`
3. **Gemini API Key**: Get one from [Google AI Studio](https://aistudio.google.com/apikey) — click "Create API key in new project"
4. **Google Sheets API Key**: Create an API key in Cloud Console, restrict to Google Sheets API
5. **OAuth Consent Screen**: Add your email as a test user

### Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173`, click the gear icon to configure:
- **Google Cloud API Key** — for reading public sheets
- **Gemini API Key** — for OCR processing
- **OAuth Client ID** — for Drive access and writing to sheets

### Build

```bash
npm run build
npm run preview
```

## Tech Stack

- Vue 3 + TypeScript + Vite
- Pinia (state management)
- Google Sheets API (read/write inventory data)
- Google Drive API (fetch photos from shared folder)
- Gemini 2.5 Flash (table extraction from photos)
- Google Identity Services (OAuth2)
