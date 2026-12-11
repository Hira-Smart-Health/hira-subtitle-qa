export const MAX_LINE_LENGTH = 42

export type Severity = 'error' | 'warning' | 'info'

export type Issue =
  | { code: 'timestamp' | 'range' | 'mixed' | 'zwnj' }
  | { code: 'overlap'; otherNumber: string }
  | { code: 'long'; line: number; length: number }
  | { code: 'direction'; line: number; controls: string[] }
  | { code: 'variants'; characters: string[] }

export const severityOf = {
  timestamp: 'error',
  range: 'error',
  overlap: 'error',
  long: 'warning',
  direction: 'warning',
  mixed: 'info',
  zwnj: 'info',
  variants: 'info',
} as const satisfies Record<Issue['code'], Severity>

interface Timing {
  start: number
  end: number
}

export interface Cue {
  number: string
  range: string
  text: string
  timing: Timing | null
  issues: Issue[]
}

interface SourceLine {
  start: number
  end: number
  text: string
}

const timestampPattern = '(\\d{2}):([0-5]\\d):([0-5]\\d),(\\d{3})'
const timingPattern = new RegExp(`^[ \\t]*${timestampPattern}[ \\t]*-->[ \\t]*${timestampPattern}[ \\t]*$`)
const graphemes = new Intl.Segmenter('fa', { granularity: 'grapheme' })

export function decodeSrt(bytes: ArrayBuffer): string {
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
}

function milliseconds([hours, minutes, seconds, fraction]: string[]): number {
  return ((Number(hours) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1_000 + Number(fraction)
}

function inspectText(text: string, issues: Issue[]): void {
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const controls = [...new Set(line.match(/\p{Bidi_Control}/gu))]
    if (controls.length > 0) {
      issues.push({
        code: 'direction',
        line: index + 1,
        controls: controls.map((character) =>
          'U+' + character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')),
      })
    }

    let length = 0
    for (const _segment of graphemes.segment(line.replace(/\p{Bidi_Control}/gu, ''))) length++
    if (length > MAX_LINE_LENGTH) issues.push({ code: 'long', line: index + 1, length })
  }

  if (/\p{Script=Arabic}/u.test(text) && /\p{Script=Latin}/u.test(text)) {
    issues.push({ code: 'mixed' })
  }
  const variants = [...new Set(text.match(/[يك]/g))]
  if (variants.length > 0) issues.push({ code: 'variants', characters: variants })
  if (text.includes('\u200c')) issues.push({ code: 'zwnj' })
}

function readCue(source: string, block: SourceLine[], position: number): Cue {
  const identifier = block[0].text.trim()
  const hasNumber = /^[0-9]+$/.test(identifier)
  const firstLine = block[0].text
  const rangeIndex = hasNumber ? 1 : (/-->|^[ \t]*\d+[:.,]/.test(firstLine) ? 0 : -1)
  const range = block[rangeIndex]?.text ?? ''
  const textStart = block[rangeIndex + 1]?.start
  const text = textStart === undefined ? '' : source.slice(textStart, block.at(-1)!.end)
  const issues: Issue[] = []
  let timing: Timing | null = null
  const match = timingPattern.exec(range)

  if (match) {
    const start = milliseconds(match.slice(1, 5))
    const end = milliseconds(match.slice(5, 9))
    timing = { start, end }
    if (end <= start) issues.push({ code: 'range' })
  } else {
    issues.push({ code: 'timestamp' })
  }
  inspectText(text, issues)
  return { number: hasNumber ? identifier : String(position), range, text, timing, issues }
}

function flagOverlaps(cues: Cue[]): void {
  const ordered = cues
    .flatMap((cue) => {
      const timing = cue.timing
      return timing && timing.start < timing.end ? [{ cue, ...timing }] : []
    })
    .sort((a, b) => a.start - b.start)

  // The interval with the farthest end witnesses an overlap for any incoming interval.
  let farthest: (typeof ordered)[number] | undefined
  const flagged = new Set<Cue>()
  for (const interval of ordered) {
    if (farthest && interval.start < farthest.end) {
      for (const [cue, other] of [[interval.cue, farthest.cue], [farthest.cue, interval.cue]]) {
        if (flagged.has(cue)) continue
        cue.issues.unshift({ code: 'overlap', otherNumber: other.number })
        flagged.add(cue)
      }
    }
    if (!farthest || interval.end > farthest.end) farthest = interval
  }
}

export function parseSrt(source: string): Cue[] {
  const content = source.startsWith('\uFEFF') ? source.slice(1) : source
  const cues: Cue[] = []
  let block: SourceLine[] = []

  for (const match of content.matchAll(/[^\n]*(?:\n|$)/g)) {
    const text = match[0].replace(/\r?\n$/, '')
    if (/^[ \t]*$/.test(text)) {
      if (block.length > 0) {
        cues.push(readCue(content, block, cues.length + 1))
        block = []
      }
    } else {
      block.push({ start: match.index, end: match.index + text.length, text })
    }
  }
  flagOverlaps(cues)
  return cues
}

export function previewSegments(line: string): { text: string; isUrl: boolean }[] {
  const segments = []
  let cursor = 0
  for (const match of line.matchAll(/https?:\/\/[^\s<>"'«»،؛؟\p{Bidi_Control}]+/giu)) {
    let length = match[0].length
    let depth = 0
    for (const [index, character] of match[0].split('').entries()) {
      if (character === '(') depth++
      if (character === ')' && --depth < 0) {
        length = index
        break
      }
    }
    const url = match[0].slice(0, length).replace(/[.,!?;:]+$/, '')
    if (/^https?:\/\/$/i.test(url)) continue
    if (cursor < match.index) segments.push({ text: line.slice(cursor, match.index), isUrl: false })
    segments.push({ text: url, isUrl: true })
    cursor = match.index + url.length
  }
  if (cursor < line.length) segments.push({ text: line.slice(cursor), isUrl: false })
  return segments
}
