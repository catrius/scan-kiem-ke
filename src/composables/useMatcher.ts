import type { SheetRow, OcrExtractedRow, MatchedRow } from '../types'

export function useMatcher() {
  function matchAll(
    sheetRows: SheetRow[],
    ocrRows: OcrExtractedRow[],
    headers: string[],
    itemCodeColumns: string[],
    quantityColumns: string[],
  ): MatchedRow[] {
    const numQty = quantityColumns.length
    const itemCodeIndices = itemCodeColumns.map(c => headers.indexOf(c)).filter(i => i >= 0)
    const qtyIndices = quantityColumns.map(c => headers.indexOf(c)).filter(i => i >= 0)

    // Unit column index for each quantity column (the column immediately after)
    const unitIndices = qtyIndices.map(qi => {
      const unitIdx = qi + 1
      return unitIdx < headers.length ? unitIdx : -1
    })

    // Build lookup: normalized item code -> sheet row
    const sheetMap = new Map<string, SheetRow>()
    for (const row of sheetRows) {
      for (const code of row.itemCodes) {
        sheetMap.set(normalize(code), row)
      }
    }

    // Match OCR rows to sheet rows
    const matched = new Map<number, MatchedRow>()

    for (const ocrRow of ocrRows) {
      let matchedSheetRow: SheetRow | undefined

      for (const colIdx of itemCodeIndices) {
        const cellValue = ocrRow.cells[colIdx] ?? ''
        if (!cellValue) continue
        const found = sheetMap.get(normalize(cellValue))
        if (found) {
          matchedSheetRow = found
          break
        }
      }

      if (matchedSheetRow) {
        const existing = matched.get(matchedSheetRow.rowIndex)
        if (!existing) {
          const { quantities: correctedQty, status } = extractQuantities(ocrRow, qtyIndices, unitIndices)

          matched.set(matchedSheetRow.rowIndex, {
            excelRow: matchedSheetRow,
            ocrResult: ocrRow,
            status,
            correctedQuantities: correctedQty,
          })
        }
      }
    }

    const result: MatchedRow[] = []
    for (const row of sheetRows) {
      const m = matched.get(row.rowIndex)
      if (m) {
        result.push(m)
      } else {
        result.push({
          excelRow: row,
          ocrResult: null,
          status: 'unmatched',
          correctedQuantities: new Array(numQty).fill(null),
        })
      }
    }

    return result
  }

  return { matchAll }
}

type MatchStatus = 'matched' | 'empty' | 'parse-error'

function extractQuantities(
  ocrRow: OcrExtractedRow,
  qtyIndices: number[],
  unitIndices: number[],
): { quantities: (number | string | null)[]; status: MatchStatus } {
  const result: (number | string | null)[] = new Array(qtyIndices.length).fill(null)
  let allEmpty = true
  let hasParseFailure = false

  for (let i = 0; i < qtyIndices.length; i++) {
    const val = ocrRow.cells[qtyIndices[i]] ?? ''
    const cleaned = val.trim()
    if (isEmpty(cleaned)) continue

    allEmpty = false

    // Check if it's a mixed-unit expression like "1kg+490g"
    const multiResult = tryParseMixedUnits(cleaned, ocrRow, unitIndices, i)
    if (multiResult) {
      result[multiResult.colIdx] = multiResult.value
      continue
    }

    const parsed = parseQuantityValue(cleaned)
    if (parsed === null) {
      hasParseFailure = true
      continue
    }

    // Convert to final value
    let value: number | string
    if (parsed.value.startsWith('=')) {
      value = parsed.value
    } else {
      const num = Number(parsed.value)
      if (isNaN(num)) {
        value = parsed.value
      } else {
        value = num
      }
    }

    // If value has a unit, try to convert to this column's unit
    if (parsed.unit && typeof value === 'number') {
      const columnUnitIdx = unitIndices[i]
      const columnUnitValue = columnUnitIdx >= 0 ? (ocrRow.cells[columnUnitIdx] ?? '').trim().toLowerCase() : ''
      const columnUnit = columnUnitValue.replace(/[\d,.]+/g, '').trim().split(/\s+/)[0] || ''

      const converted = convertBetweenUnits(value, parsed.unit, columnUnit)
      if (converted !== null) {
        result[i] = converted
        continue
      }

      // If can't convert to own column, route to matching column
      const targetIdx = findMatchingUnitColumn(parsed.unit, ocrRow, unitIndices)
      if (targetIdx >= 0) {
        result[targetIdx] = value
        continue
      }
    }

    result[i] = value
  }

  let status: MatchStatus
  if (result.some(q => q !== null)) {
    status = hasParseFailure ? 'parse-error' : 'matched'
  } else if (allEmpty) {
    status = 'empty'
  } else {
    status = 'parse-error'
  }

  return { quantities: result, status }
}

function tryParseMixedUnits(
  val: string,
  ocrRow: OcrExtractedRow,
  unitIndices: number[],
  targetQtyIdx: number,
): { value: number | string; colIdx: number } | null {
  // Match expressions like "1kg+490g", "2.5l+200ml"
  if (!/[\d,.]+\s*[a-zA-Zàáạảãăắằẵặâấầẩẫậèéẹẻẽêếềểễệìíịỉĩòóọỏõôốồổỗộơớờởỡợùúụủũưứừửữựỳýỵỷỹđ]+\s*\+/.test(val)) {
    return null
  }

  const parts = val.split(/\s*\+\s*/)
  const parsedParts: { num: number; unit: string }[] = []

  for (const p of parts) {
    const m = p.trim().match(/^([\d,.]+)\s*([a-zA-Zàáạảãăắằẵặâấầẩẫậèéẹẻẽêếềểễệìíịỉĩòóọỏõôốồổỗộơớờởỡợùúụủũưứừửữựỳýỵỷỹđ]+)$/i)
    if (!m) return null
    const num = Number(normalizeNumber(m[1]))
    if (isNaN(num)) return null
    parsedParts.push({ num, unit: m[2].toLowerCase() })
  }

  if (parsedParts.length < 2) return null

  // Determine the target unit from the unit column next to this quantity column
  const targetUnitIdx = unitIndices[targetQtyIdx]
  const targetUnitValue = targetUnitIdx >= 0 ? (ocrRow.cells[targetUnitIdx] ?? '').trim().toLowerCase() : ''

  if (!targetUnitValue) return null

  // Convert everything to the target column's unit
  const toBase: Record<string, number> = {
    'g': 1, 'gam': 1, 'gram': 1,
    'kg': 1000,
    'ml': 1, 'mililít': 1,
    'l': 1000, 'lít': 1000, 'lit': 1000,
  }

  // Find what unit the target column uses (check longer units first to avoid "g" matching "kg")
  const unitsByLength = Object.entries(toBase).sort((a, b) => b[0].length - a[0].length)
  let targetMultiplier: number | null = null
  for (const [unit, mult] of unitsByLength) {
    if (targetUnitValue === unit || targetUnitValue.startsWith(unit)) {
      targetMultiplier = mult
      break
    }
  }
  if (targetMultiplier === null) return null

  // Convert all parts to base, then to target unit
  let totalBase = 0
  for (const part of parsedParts) {
    const mult = toBase[part.unit]
    if (mult === undefined) return null
    totalBase += part.num * mult
  }

  const result = totalBase / targetMultiplier
  // Use clean decimal: 1490g in kg = 1.49
  const rounded = Math.round(result * 1000) / 1000

  return { value: rounded, colIdx: targetQtyIdx }
}

interface ParsedQuantity {
  value: string
  unit: string | null
}

function parseQuantityValue(val: string): ParsedQuantity | null {
  const cleaned = val.trim()

  // Check for expressions with units like "1kg+490g", "1479 + 15", "200g + 50g"
  if (/[\d,.]+\s*[a-zA-Zàáạảãăắằẵặâấầẩẫậèéẹẻẽêếềểễệìíịỉĩòóọỏõôốồổỗộơớờởỡợùúụủũưứừửữựỳýỵỷỹđ]*\s*\+/.test(cleaned)) {
    const parts = cleaned.split(/\s*\+\s*/)
    const parsedParts = parts.map(p => {
      const m = p.trim().match(/^([\d,.]+)\s*([a-zA-Zàáạảãăắằẵặâấầẩẫậèéẹẻẽêếềểễệìíịỉĩòóọỏõôốồổỗộơớờởỡợùúụủũưứừửữựỳýỵỷỹđ]*)$/i)
      if (!m) return null
      return { num: normalizeNumber(m[1]), unit: m[2].toLowerCase() || null }
    })

    if (parsedParts.some(p => p === null)) {
      return { value: cleaned, unit: null }
    }

    const validParts = parsedParts as { num: string; unit: string | null }[]
    const allUnits = validParts.map(p => p.unit).filter(Boolean) as string[]
    const uniqueUnits = [...new Set(allUnits)]

    // All same unit or no units: simple sum formula
    if (uniqueUnits.length <= 1) {
      const formula = '=' + validParts.map(p => p.num).join('+')
      return { value: formula, unit: uniqueUnits[0] || null }
    }

    // Mixed units: convert to smallest unit and sum
    const converted = convertToCommonUnit(validParts)
    if (converted) {
      return converted
    }

    // Cannot determine: return raw text
    return { value: cleaned, unit: null }
  }

  const numMatch = cleaned.match(/^[\d,.]+/)
  if (!numMatch) return null
  const unit = extractUnit(cleaned)
  return { value: normalizeNumber(numMatch[0]), unit }
}

function convertToCommonUnit(parts: { num: string; unit: string | null }[]): ParsedQuantity | null {
  // Conversion table to grams/ml (base unit)
  const toBase: Record<string, number> = {
    'g': 1, 'gam': 1, 'gram': 1,
    'kg': 1000,
    'ml': 1, 'mililít': 1,
    'l': 1000, 'lít': 1000, 'lit': 1000,
  }

  const baseValues: number[] = []
  let baseUnit: string | null = null

  for (const part of parts) {
    const unit = part.unit || ''
    const multiplier = toBase[unit]
    if (multiplier === undefined) return null
    baseValues.push(Number(part.num) * multiplier)

    // Determine the output unit (use the largest unit present)
    if (baseUnit === null || (toBase[unit] > toBase[baseUnit])) {
      baseUnit = unit
    }
  }

  // Sum in base units, then convert to the largest unit used
  const total = baseValues.reduce((a, b) => a + b, 0)
  const outputMultiplier = toBase[baseUnit!] || 1

  // If result is clean in the larger unit, use it; otherwise use base
  if (total % outputMultiplier === 0) {
    return { value: String(total / outputMultiplier), unit: baseUnit }
  }
  // Return as base unit (g or ml)
  const smallestUnit = parts.find(p => p.unit && toBase[p.unit] === 1)?.unit || 'g'
  return { value: String(total), unit: smallestUnit }
}

function normalizeNumber(numStr: string): string {
  // Vietnamese/European convention: comma is always decimal separator
  // "4,050" -> "4.050", "2,7" -> "2.7"
  if (numStr.includes(',')) {
    numStr = numStr.replace(',', '.')
  }
  // Strip trailing dot: "3." -> "3"
  numStr = numStr.replace(/\.$/, '')
  return numStr
}

function extractUnit(val: string): string | null {
  const match = val.match(/[\d,.]+\s*([a-zA-Zàáạảãăắằẵặâấầẩẫậèéẹẻẽêếềểễệìíịỉĩòóọỏõôốồổỗộơớờởỡợùúụủũưứừửữựỳýỵỷỹđ]+)$/i)
  return match ? match[1].toLowerCase() : null
}

function findMatchingUnitColumn(
  unitSuffix: string,
  ocrRow: OcrExtractedRow,
  unitIndices: number[],
): number {
  const unitAliases: Record<string, string[]> = {
    'g': ['g', 'gam', 'gram'],
    'gam': ['g', 'gam', 'gram'],
    'gram': ['g', 'gam', 'gram'],
    'kg': ['kg', 'kilogram'],
    'ml': ['ml', 'mililít'],
    'l': ['l', 'lít', 'lit'],
    'hop': ['hộp', 'hop'],
    'hộp': ['hộp', 'hop'],
    'goi': ['gói', 'goi'],
    'gói': ['gói', 'goi'],
    'chai': ['chai'],
    'lon': ['lon'],
    'bao': ['bao'],
    'thùng': ['thùng', 'thung'],
  }

  const aliases = unitAliases[unitSuffix] || [unitSuffix]

  for (let i = 0; i < unitIndices.length; i++) {
    if (unitIndices[i] < 0) continue
    const unitCellValue = (ocrRow.cells[unitIndices[i]] ?? '').trim().toLowerCase()
    // Extract just the unit word (strip numbers and extra text like "Hộp 500g" -> "hộp")
    const unitWord = unitCellValue.replace(/[\d,.]+/g, '').trim().split(/\s+/)[0] || unitCellValue
    if (aliases.some(a => unitWord === a)) {
      return i
    }
  }

  return -1
}

function convertBetweenUnits(value: number, fromUnit: string, toUnit: string): number | null {
  if (!fromUnit || !toUnit) return null

  const toBase: Record<string, number> = {
    'g': 1, 'gam': 1, 'gram': 1,
    'kg': 1000,
    'ml': 1, 'mililít': 1,
    'l': 1000, 'lít': 1000, 'lit': 1000,
  }

  const fromMult = toBase[fromUnit]
  const toMult = toBase[toUnit]
  if (fromMult === undefined || toMult === undefined) return null
  if (fromMult === toMult) return value

  const baseValue = value * fromMult
  const result = baseValue / toMult
  return Math.round(result * 1000) / 1000
}

function isEmpty(val: string): boolean {
  return val === '' || val === '/' || val === '\\' || val === '-'
}

function normalize(code: string): string {
  return code.trim().toUpperCase().replace(/[\s\-_.]/g, '')
}
