import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { SheetRow } from '../types'
import { useAppStore } from './appStore'

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets'

export interface MergeInfo {
  startRowIndex: number
  endRowIndex: number
  startColumnIndex: number
  endColumnIndex: number
}

export interface SheetTab {
  title: string
  sheetId: number
}

export const useSheetsStore = defineStore('sheets', () => {
  const spreadsheetId = ref('')
  const sheetName = ref('')
  const availableTabs = ref<SheetTab[]>([])
  const headers = ref<string[]>([])
  const rows = ref<SheetRow[]>([])
  const itemCodeColumns = ref<string[]>([])
  const quantityColumns = ref<string[]>([])
  const headerRowIndex = ref(0)
  const loading = ref(false)
  const error = ref('')
  const merges = ref<MergeInfo[]>([])

  const previewRows = computed(() => rows.value.slice(0, 10))

  const quantityUnitPairs = computed(() =>
    quantityColumns.value.map(col => {
      const idx = headers.value.indexOf(col)
      const unitCol = idx >= 0 && idx + 1 < headers.value.length ? headers.value[idx + 1] : ''
      return { column: col, unitColumn: unitCol }
    })
  )

  function parseSheetUrl(url: string): { id: string; gid?: string } | null {
    const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
    if (!match) return null
    const gidMatch = url.match(/gid=(\d+)/)
    return { id: match[1], gid: gidMatch?.[1] }
  }

  const rawValues = ref<string[][]>([])

  let sheetsMetaCache: Array<{ properties: { title: string; sheetId: number; hidden?: boolean }; merges?: MergeInfo[] }> = []

  async function loadFromUrl(url: string) {
    const parsed = parseSheetUrl(url)
    if (!parsed) {
      error.value = 'Invalid Google Sheets URL'
      return
    }

    const appStore = useAppStore()
    spreadsheetId.value = parsed.id
    loading.value = true
    error.value = ''

    try {
      const metaRes = await fetch(
        `${SHEETS_API}/${parsed.id}?key=${appStore.settings.apiKey}&fields=sheets(properties,merges)`
      )
      if (!metaRes.ok) throw new Error(`Failed to access sheet (${metaRes.status}). Make sure the sheet is shared publicly and the API key is valid.`)

      const meta = await metaRes.json()
      sheetsMetaCache = meta.sheets as typeof sheetsMetaCache

      availableTabs.value = sheetsMetaCache
        .filter(s => !s.properties.hidden)
        .map(s => ({
          title: s.properties.title,
          sheetId: s.properties.sheetId,
        }))

      let targetSheet: typeof sheetsMetaCache[0]
      if (parsed.gid) {
        targetSheet = sheetsMetaCache.find(s => String(s.properties.sheetId) === parsed.gid) ?? sheetsMetaCache[0]
      } else {
        targetSheet = sheetsMetaCache[0]
      }

      await loadTab(targetSheet.properties.title)

    } catch (e) {
      error.value = (e as Error).message
    } finally {
      loading.value = false
    }
  }

  async function loadTab(tabName: string) {
    const appStore = useAppStore()
    sheetName.value = tabName
    loading.value = true
    error.value = ''

    const tabMeta = sheetsMetaCache.find(s => s.properties.title === tabName)
    merges.value = tabMeta?.merges ?? []

    try {
      const range = `'${sheetName.value}'`
      const dataRes = await fetch(
        `${SHEETS_API}/${spreadsheetId.value}/values/${encodeURIComponent(range)}?key=${appStore.settings.apiKey}`
      )
      if (!dataRes.ok) throw new Error(`Failed to read sheet data (${dataRes.status})`)

      const data = await dataRes.json()
      rawValues.value = data.values ?? []

      if (rawValues.value.length === 0) {
        throw new Error('Sheet is empty')
      }

      headerRowIndex.value = autoDetectHeaderRow(rawValues.value)
      processRawValues()

    } catch (e) {
      error.value = (e as Error).message
    } finally {
      loading.value = false
    }
  }

  function processRawValues() {
    const values = rawValues.value
    if (values.length === 0) return

    if (headerRowIndex.value >= values.length) {
      error.value = `Header row ${headerRowIndex.value + 1} is beyond the sheet data (${values.length} rows)`
      return
    }

    error.value = ''
    const headerRow = values[headerRowIndex.value]
    headers.value = deduplicateHeaders(headerRow.map(h => String(h ?? '').trim()))

    autoDetectColumns(headers.value)
    rebuildRows()
  }

  function rebuildRows() {
    const values = rawValues.value
    if (values.length === 0) return

    const dataRows = values.slice(headerRowIndex.value + 1)
    rows.value = dataRows.map((row, idx) => {
      const rawData: Record<string, string | number | null> = {}
      headers.value.forEach((h, i) => {
        rawData[h] = row[i] != null ? row[i] : null
      })

      const itemCodes = itemCodeColumns.value.map(col => {
        const colIdx = headers.value.indexOf(col)
        return colIdx >= 0 ? String(row[colIdx] ?? '').trim() : ''
      }).filter(Boolean)

      const quantities = quantityColumns.value.map(col => {
        const qtyIdx = headers.value.indexOf(col)
        return qtyIdx >= 0 && row[qtyIdx] != null && row[qtyIdx] !== ''
          ? Number(row[qtyIdx])
          : null
      })

      return {
        rowIndex: idx + headerRowIndex.value + 2,
        itemCodes,
        quantities,
        rawData,
      }
    }).filter(r => r.itemCodes.length > 0)
  }

  function setHeaderRow(row: number) {
    headerRowIndex.value = row
    if (rawValues.value.length > 0) {
      processRawValues()
    }
  }

  function autoDetectColumns(hdrs: string[]) {
    const codeKeywords = ['ma', 'mã', 'code', 'id', 'ma_ts', 'mats', 'asset', 'stt']
    const qtyKeywords = ['so luong', 'số lượng', 'sl', 'quantity', 'qty', 'so_luong', 'soluong']

    const detectedCodeCols: string[] = []
    const detectedQtyCols: string[] = []

    for (const h of hdrs) {
      const lower = h.toLowerCase().replace(/[_\s]+/g, ' ').trim()
      if (codeKeywords.some(k => lower.includes(k))) {
        detectedCodeCols.push(h)
      }
      if (qtyKeywords.some(k => lower.includes(k))) {
        detectedQtyCols.push(h)
      }
    }

    if (detectedCodeCols.length > 0) {
      itemCodeColumns.value = detectedCodeCols
    } else if (hdrs.length > 0) {
      itemCodeColumns.value = [hdrs[0]]
    }
    if (detectedQtyCols.length > 0) {
      quantityColumns.value = detectedQtyCols
    } else if (hdrs.length > 1) {
      quantityColumns.value = [hdrs[hdrs.length - 1]]
    }
  }

  function setItemCodeColumns(cols: string[]) {
    itemCodeColumns.value = cols
    if (rawValues.value.length > 0) {
      rebuildRows()
    }
  }

  function addItemCodeColumn() {
    const unused = headers.value.find(h => !itemCodeColumns.value.includes(h) && !quantityColumns.value.includes(h))
    if (unused) {
      itemCodeColumns.value.push(unused)
      rebuildRows()
    }
  }

  function removeItemCodeColumn(idx: number) {
    if (itemCodeColumns.value.length > 1) {
      itemCodeColumns.value.splice(idx, 1)
      rebuildRows()
    }
  }

  function updateItemCodeColumn(idx: number, col: string) {
    itemCodeColumns.value[idx] = col
    rebuildRows()
  }

  function addQuantityColumn() {
    const unused = headers.value.find(h => !itemCodeColumns.value.includes(h) && !quantityColumns.value.includes(h))
    if (unused) {
      quantityColumns.value.push(unused)
      rebuildRows()
    }
  }

  function removeQuantityColumn(idx: number) {
    if (quantityColumns.value.length > 1) {
      quantityColumns.value.splice(idx, 1)
      rebuildRows()
    }
  }

  function updateQuantityColumn(idx: number, col: string) {
    quantityColumns.value[idx] = col
    rebuildRows()
  }

  async function writeBackQuantities(updatedQuantities: Map<number, (number | string)[]>): Promise<void> {
    const appStore = useAppStore()
    if (!appStore.accessToken) {
      throw new Error('Not authenticated. Please sign in with Google first.')
    }

    const requests: Array<{ range: string; values: (string | number)[][] }> = []

    for (const [rowIndex, quantities] of updatedQuantities) {
      for (let i = 0; i < quantities.length; i++) {
        const col = quantityColumns.value[i]
        if (col == null) continue
        const colIdx = headers.value.indexOf(col)
        if (colIdx < 0) continue
        const colLetter = indexToColumnLetter(colIdx)
        const range = `'${sheetName.value}'!${colLetter}${rowIndex}`
        requests.push({ range, values: [[quantities[i]]] })
      }
    }

    const batchSize = 100
    for (let i = 0; i < requests.length; i += batchSize) {
      const batch = requests.slice(i, i + batchSize)
      const res = await fetch(
        `${SHEETS_API}/${spreadsheetId.value}/values:batchUpdate`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${appStore.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            valueInputOption: 'USER_ENTERED',
            data: batch,
          }),
        }
      )

      if (!res.ok) {
        const text = await res.text()
        throw new Error(`Failed to write to sheet (${res.status}): ${text}`)
      }
    }
  }

  function reset() {
    spreadsheetId.value = ''
    sheetName.value = ''
    headers.value = []
    rows.value = []
    itemCodeColumns.value = []
    quantityColumns.value = []
    error.value = ''
  }

  return {
    spreadsheetId,
    sheetName,
    availableTabs,
    headers,
    rows,
    itemCodeColumns,
    quantityColumns,
    quantityUnitPairs,
    headerRowIndex,
    rawValues,
    merges,
    loading,
    error,
    previewRows,
    parseSheetUrl,
    loadFromUrl,
    loadTab,
    setHeaderRow,
    setItemCodeColumns,
    addItemCodeColumn,
    removeItemCodeColumn,
    updateItemCodeColumn,
    addQuantityColumn,
    removeQuantityColumn,
    updateQuantityColumn,
    writeBackQuantities,
    reset,
  }
})

function autoDetectHeaderRow(values: string[][]): number {
  for (let i = 0; i < Math.min(values.length, 20); i++) {
    const row = values[i]
    const nonEmpty = row.filter(cell => cell != null && String(cell).trim() !== '')
    // Header row: has 3+ non-empty cells, and most are short text (not long sentences)
    if (nonEmpty.length >= 3) {
      const mostAreShort = nonEmpty.filter(c => String(c).length <= 30).length >= nonEmpty.length * 0.6
      if (mostAreShort) return i
    }
  }
  return 0
}

function deduplicateHeaders(hdrs: string[]): string[] {
  const counts = new Map<string, number>()
  return hdrs.map(h => {
    const count = counts.get(h) ?? 0
    counts.set(h, count + 1)
    return count === 0 ? h : `${h} (${count + 1})`
  })
}

function indexToColumnLetter(idx: number): string {
  let result = ''
  let n = idx
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result
    n = Math.floor(n / 26) - 1
  }
  return result
}
