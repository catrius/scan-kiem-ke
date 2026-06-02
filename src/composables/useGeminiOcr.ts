import type { OcrExtractedRow } from '../types'

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'

export class RateLimitError extends Error {
  constructor() {
    super('Rate limit exceeded')
    this.name = 'RateLimitError'
  }
}

export async function extractTableWithGemini(
  imageBase64: string,
  apiKey: string,
  columnNames: string[],
  sourceImage: string,
): Promise<OcrExtractedRow[]> {
  const prompt = buildPrompt(columnNames)

  const body = {
    contents: [{
      parts: [
        { text: prompt },
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: imageBase64,
          },
        },
      ],
    }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
    },
  }

  const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    if (response.status === 429) throw new RateLimitError()
    const text = await response.text()
    throw new Error(`Gemini API error (${response.status}): ${text}`)
  }

  const result = await response.json()
  return parseGeminiResponse(result, sourceImage)
}

function buildPrompt(columnNames: string[]): string {
  const colList = columnNames.map((c, i) => `${i + 1}. "${c}"`).join('\n')
  return `You are looking at a photo of a printed inventory spreadsheet that has been filled in by hand.

Extract ALL data rows from the table. The table columns are:
${colList}

Return a JSON array where each element is an array of cell values in the exact column order above.
- Read handwritten numbers carefully
- If a cell is empty, crossed out, has "/" or "\\", or "-", return ""
- Return numbers as strings (e.g. "125" not 125)
- Include every row, even if some cells are empty
- Do NOT include the header row

Example: [["CN006", "1", "13110031", "Item name", "100", "kg", "", "gam"], ...]`
}

function parseGeminiResponse(result: unknown, sourceImage: string): OcrExtractedRow[] {
  try {
    const data = result as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) return []

    const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    const rows = JSON.parse(cleaned) as string[][]

    return rows.map(cells => ({
      cells: cells.map(c => String(c ?? '').trim()),
      confidence: 0.95,
      sourceImage,
    }))
  } catch {
    return []
  }
}
