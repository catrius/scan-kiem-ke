export interface QuantityColumnConfig {
  column: string
  unitColumn: string
}

export interface SheetRow {
  rowIndex: number
  itemCodes: string[]
  quantities: (number | null)[]
  rawData: Record<string, string | number | null>
}

export interface OcrExtractedRow {
  cells: string[]
  confidence: number
  sourceImage: string
}

export interface OcrExtractedPair {
  itemCode: string
  quantity: string
  confidence: number
  sourceImage: string
  rawRowText: string
}

export interface MatchedRow {
  excelRow: SheetRow
  ocrResult: OcrExtractedRow | null
  status: 'matched' | 'unmatched' | 'empty' | 'parse-error'
  correctedQuantities: (number | string | null)[]
}

export interface AppSettings {
  apiKey: string
  geminiApiKey: string
  clientId: string
  concurrencyLimit: number
  itemCodeColumns: string[]
  quantityColumns: string[]
  headerRow: number
  sheetUrl: string
  albumUrl: string
}

export interface PhotoItem {
  id: string
  fileName: string
  imageUrl: string
  thumbnail: string
  status: 'pending' | 'processing' | 'done' | 'error'
  error?: string
  result?: OcrExtractedRow[]
}
