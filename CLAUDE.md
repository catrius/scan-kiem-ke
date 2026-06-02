# CLAUDE.md

## Project Overview

Scan Kiem Ke — a client-side Vue 3 app that OCRs photos of handwritten inventory sheets and writes quantities back to Google Sheets. No backend server.

## Commands

- `npm run dev` — start dev server (port 5173)
- `npm run build` — type-check + production build
- `npm run preview` — preview production build

## Architecture

All logic runs in the browser. Three external services used via API:
- **Google Sheets API** (API key) — read public sheet data
- **Google Drive API** (OAuth token) — list/fetch images from shared folder
- **Gemini 2.5 Flash** (API key from AI Studio) — extract table from photo

### Key directories

- `src/stores/` — Pinia stores (appStore, sheetsStore, ocrStore)
- `src/composables/` — business logic (useGeminiOcr, useMatcher, useBatchProcessor, useGooglePhotos, useGoogleAuth)
- `src/components/steps/` — wizard step components (StepUploadExcel, StepUploadPhotos, StepProcessing, StepReview, StepDownload)
- `src/types/` — TypeScript interfaces and Vision API types

### Data flow

```
Google Sheet → sheetsStore (rows with item codes)
Drive Folder → ocrStore (photos)
Photos → Gemini OCR → OcrExtractedRow[] (cells per row)
useMatcher → match OCR rows to sheet rows by item code columns
Review → user corrects quantities
Write Back → Sheets API batchUpdate
```

### Matching logic (useMatcher.ts)

- Supports multiple item code columns (e.g., "Ma NVL" + "STT")
- Supports multiple quantity columns with unit columns next to them
- Handles Vietnamese decimal notation (comma = decimal: `4,050` = `4.050`)
- Converts units when value unit differs from column unit (e.g., `983g` in kg column → `0.983`)
- Splits mixed-unit expressions into column's unit (e.g., `1kg+490g` in kg column → `1.49`)
- Expressions like `1479 + 15` become Sheets formulas `=1479+15`
- Empty/crossed-out cells (`/`, `\`, `-`) are treated as empty

### Gemini OCR (useGeminiOcr.ts)

Sends photo + column names as prompt. Gemini returns JSON array of row arrays. Each row's cells map 1:1 to sheet columns.

## Conventions

- Vietnamese inventory terminology: SL = so luong (quantity), DVT = don vi tinh (unit), Ma = code/ID, STT = so thu tu (row number)
- The app targets 2K monitors — max-width 1600px
- Settings persist in localStorage
- OAuth token is session-only (not persisted)

## Important context

- Google Photos Library API is blocked for unverified apps — that's why we use Drive folders instead
- Gemini API key must come from AI Studio (separate project) due to org policy restrictions on the Cloud project
- The Cloud project API key is restricted to Google Sheets API only
- Unit conversion supports: g/gam/gram, kg, ml, l/lit, and various Vietnamese units (hop, goi, chai, lon, bao, thung)
