import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeSrt, MAX_LINE_LENGTH, parseSrt, previewSegments, severityOf } from '../src/srt.ts'

test('parses BOM and CRLF while preserving multiline cue text and the displayed range', () => {
  const text = '  خط اول، دقیقاً  \r\nخط دوم می‌آید.  '
  const range = ' 00:00:01,050 --> 00:00:03,010  '
  const source = `\uFEFF07\r\n${range}\r\n${text}\r\n\r\n8\r\n00:00:04,000 --> 00:00:05,000\r\nپایان`
  const decoded = decodeSrt(new TextEncoder().encode(source).buffer)
  assert.equal(decoded, source)
  const [first, second] = parseSrt(decoded)
  assert.equal(first.number, '07')
  assert.equal(first.range, range)
  assert.equal(first.text, text)
  assert.deepEqual(first.timing, { start: 1050, end: 3010 })
  assert.equal(second.text, 'پایان')
})

test('parses LF and treats exactly adjacent cues as non-overlapping', () => {
  const cues = parseSrt('1\n00:00:01,000 --> 00:00:02,000\nاول\n\n2\n00:00:02,000 --> 00:00:03,000\nدوم\n')
  assert.equal(cues.length, 2)
  assert.ok(cues.every((cue) => cue.issues.length === 0))
})

test('flags both cues in genuine overlaps, including nested and unsorted ranges', () => {
  const cues = parseSrt([
    '5\n00:00:04,000 --> 00:00:05,000\nپنجم',
    '2\n00:00:01,000 --> 00:00:04,000\nدوم',
    '8\n00:00:02,000 --> 00:00:03,000\nهشتم',
    '1\n00:00:00,000 --> 00:00:01,001\nاول',
  ].join('\n\n'))
  assert.deepEqual(cues.map((cue) => cue.number), ['5', '2', '8', '1'])
  assert.deepEqual(cues.map((cue) => cue.issues.map((issue) => issue.code)), [[], ['overlap'], ['overlap'], ['overlap']])
  assert.deepEqual(cues[2].issues[0], { code: 'overlap', otherNumber: '2' })
})

test('flags reversed and zero-length ranges without reporting overlaps for them', () => {
  const cues = parseSrt([
    '1\n00:00:02,000 --> 00:00:01,000\nاول',
    '2\n00:00:02,000 --> 00:00:02,000\nدوم',
    '3\n00:00:00,000 --> 00:00:04,000\nسوم',
  ].join('\n\n'))
  assert.deepEqual(cues.map((cue) => cue.issues.map((issue) => issue.code)), [['range'], ['range'], []])
})

test('flags malformed timestamps and preserves their literal value', () => {
  for (const invalid of [
    '00:00:60,000 --> 00:01:02,000',
    '00:60:00,000 --> 01:00:00,000',
    '00:00:00.000 --> 00:00:01,000',
    '00:00:00,000 -> 00:00:01,000',
    '00:00:00,0 --> 00:00:01,000',
    'زمان اشتباه',
  ]) {
    const [cue] = parseSrt(`1\n${invalid}\nمتن`)
    assert.equal(cue.range, invalid)
    assert.equal(cue.text, 'متن')
    assert.equal(cue.timing, null)
    assert.deepEqual(cue.issues, [{ code: 'timestamp' }])
  }
})

test('reports overlong grapheme-based lines and identifies invisible direction controls', () => {
  const text = `${'بِ'.repeat(MAX_LINE_LENGTH)}\n${'م'.repeat(MAX_LINE_LENGTH + 1)}\u202E\u202E\u2066\u2069`
  const [cue] = parseSrt(`1\n00:00:00,000 --> 00:00:01,000\n${text}`)
  assert.equal(cue.text, text)
  assert.deepEqual(cue.issues, [
    { code: 'direction', line: 2, controls: ['U+202E', 'U+2066', 'U+2069'] },
    { code: 'long', line: 2, length: MAX_LINE_LENGTH + 1 },
  ])
  assert.ok(cue.issues.every((issue) => severityOf[issue.code] === 'warning'))
})

test('treats mixed scripts, Arabic variants, and Persian ZWNJ as review information', () => {
  const text = 'نسخهٔ ۲ (Beta)\nبا كليد می‌توانید'
  const [cue] = parseSrt(`1\n00:00:01,000 --> 00:00:02,000\n${text}`)
  assert.equal(cue.text, text)
  assert.deepEqual(cue.issues, [
    { code: 'mixed' },
    { code: 'variants', characters: ['ك', 'ي'] },
    { code: 'zwnj' },
  ])
  assert.ok(cue.issues.every((issue) => severityOf[issue.code] === 'info'))
})

test('isolates a URL while preserving digits, parentheses, query punctuation, and text order', () => {
  const line = 'نسخهٔ ۲ (https://example.test/a(b)?v=12&q=hi)، (Beta) https://example.test/c.'
  const segments = previewSegments(line)
  assert.equal(segments.map((segment) => segment.text).join(''), line)
  assert.deepEqual(segments.filter((segment) => segment.isUrl).map((segment) => segment.text),
    ['https://example.test/a(b)?v=12&q=hi', 'https://example.test/c'])
})

test('rejects non-UTF-8 bytes without substituting characters', () => {
  assert.throws(() => decodeSrt(Uint8Array.from([0xC3, 0x28]).buffer), TypeError)
})
