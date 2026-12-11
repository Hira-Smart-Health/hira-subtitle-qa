import { decodeSrt, MAX_LINE_LENGTH, parseSrt, previewSegments, severityOf } from './srt.ts'
import type { Cue, Issue, Severity } from './srt.ts'
import sample from './sample.srt?raw'

const fileInput = document.querySelector<HTMLInputElement>('#file-input')!
const chooseFile = document.querySelector<HTMLButtonElement>('#choose-file')!
const loadSample = document.querySelector<HTMLButtonElement>('#load-sample')!
const clearButton = document.querySelector<HTMLButtonElement>('#clear-report')!
const dropzone = document.querySelector<HTMLDivElement>('#dropzone')!
const notice = document.querySelector<HTMLParagraphElement>('#notice')!
const emptyState = document.querySelector<HTMLDivElement>('#empty-state')!
const reportContent = document.querySelector<HTMLDivElement>('#report-content')!
const formatNumber = new Intl.NumberFormat('fa', { useGrouping: false })

const labels: Record<Severity, string> = {
  error: 'خطا',
  warning: 'هشدار',
  info: 'نکتهٔ بازبینی',
}

let selection = 0

function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function issueText(issue: Issue): string {
  switch (issue.code) {
    case 'timestamp':
      return 'زمان‌بندی خوانا نیست. قالب دو زمان و پیکان بین آن‌ها را بررسی کنید.'
    case 'range':
      return 'زمان پایان باید بعد از زمان آغاز باشد.'
    case 'overlap':
      return `زمان نمایش با کپشن ${issue.otherNumber} هم‌پوشانی دارد.`
    case 'long':
      return `خط ${formatNumber.format(issue.line)}، ${formatNumber.format(issue.length)} نویسه دارد. حد پیشنهادی ${formatNumber.format(MAX_LINE_LENGTH)} نویسه است.`
    case 'direction':
      return `خط ${formatNumber.format(issue.line)} نویسهٔ نامرئیِ جهت متن دارد (${issue.controls.join('، ')}). ترتیب نمایش را بررسی کنید.`
    case 'mixed':
      return 'متن فارسی یا عربی و لاتین کنار هم آمده‌اند. ترتیب نمایش را در پیش‌نمایش بررسی کنید.'
    case 'variants':
      return `نویسهٔ عربی «${issue.characters.join('، ')}» دیده شد. در صورت نیاز یکدستی نوشتار را بررسی کنید.`
    case 'zwnj':
      return 'این کپشن نیم‌فاصله دارد. نیم‌فاصله در نوشتار فارسی کاربرد دارد.'
  }
}

function field(label: string, value: HTMLElement): HTMLElement {
  const wrapper = element('div', 'cue-field')
  wrapper.append(element('h4', 'field-title', label), value)
  return wrapper
}

function renderCue(cue: Cue): HTMLLIElement {
  const item = element('li', 'cue')
  const heading = element('div', 'cue-heading')
  const title = element('h3', 'cue-title', 'کپشن ')
  title.append(element('bdi', undefined, cue.number))
  const time = element('bdi', 'cue-time', cue.range || 'زمان‌بندی وارد نشده')
  time.dir = cue.range ? 'ltr' : 'rtl'
  heading.append(title, time)

  const original = element('pre', 'cue-text original-text', cue.text)
  original.dir = 'auto'
  const preview = element('div', 'cue-text preview-text')
  preview.dir = 'rtl'
  for (const line of cue.text.split(/\r?\n/)) {
    const row = element('div', 'preview-line')
    for (const segment of previewSegments(line)) {
      if (segment.isUrl) {
        const url = element('bdi', 'preview-url', segment.text)
        url.dir = 'ltr'
        row.append(url)
      } else {
        row.append(document.createTextNode(segment.text))
      }
    }
    preview.append(row)
  }
  const fields = element('div', 'cue-fields')
  fields.append(field('متن اصلی', original), field('پیش‌نمایش راست‌به‌چپ', preview))
  item.append(heading, fields)

  if (cue.issues.length === 0) {
    const clean = element('span', 'issue-tag clean', 'بدون مورد')
    item.append(clean)
  } else {
    const issues = element('ul', 'cue-issues')
    issues.setAttribute('role', 'list')
    for (const issue of cue.issues) {
      const severity = severityOf[issue.code]
      const entry = element('li', 'cue-issue')
      const description = element('p', 'issue-description', issueText(issue))
      if (issue.code === 'timestamp') {
        const example = element('bdi', 'timestamp-example', '00:00:00,000 --> 00:00:01,000')
        example.dir = 'ltr'
        description.append(' ', example)
      }
      entry.append(element('span', `issue-tag ${severity}`, labels[severity]), description)
      issues.append(entry)
    }
    item.append(issues)
  }
  return item
}

function showNotice(text: string, tone: 'quiet' | 'busy' | 'error' = 'quiet'): void {
  notice.className = `notice notice-${tone}`
  notice.textContent = text
}

function resetReport(): void {
  reportContent.replaceChildren()
  reportContent.hidden = true
  emptyState.hidden = false
  clearButton.hidden = true
}

function showReport(source: string, name: string, isSample = false): void {
  const cues = parseSrt(source)
  if (cues.length === 0) {
    showNotice('در این فایل کپشنی پیدا نشد.', 'error')
    return
  }

  const summary = element('div', 'report-summary')
  const fileName = element('bdi', 'report-filename', name)
  fileName.dir = 'auto'
  summary.append(fileName)
  if (isSample) summary.append(element('span', 'sample-label', 'نمونهٔ ساختگی'))
  summary.append(element('span', 'cue-count', `${formatNumber.format(cues.length)} کپشن`))

  const counts: Record<Severity, number> = { error: 0, warning: 0, info: 0 }
  const list = element('ol', 'cue-list')
  list.setAttribute('role', 'list')
  for (const cue of cues) {
    for (const issue of cue.issues) counts[severityOf[issue.code]]++
    list.append(renderCue(cue))
  }
  const stats = element('div', 'report-stats')
  for (const severity of ['error', 'warning', 'info'] as const) {
    const label = `${formatNumber.format(counts[severity])} ${labels[severity]}`
    stats.append(element('span', `issue-tag ${severity}`, label))
  }

  reportContent.replaceChildren(summary, stats, list)
  reportContent.hidden = false
  emptyState.hidden = true
  clearButton.hidden = false
  showNotice(`گزارش آماده است. ${formatNumber.format(cues.length)} کپشن بررسی شد.`)
}

async function openFiles(files: FileList | null): Promise<void> {
  if (!files?.length) return
  const current = ++selection
  resetReport()
  if (files.length !== 1 || !/\.srt$/i.test(files[0].name)) {
    showNotice('یک فایل با پسوند SRT انتخاب کنید.', 'error')
    return
  }
  const file = files[0]
  showNotice('در حال خواندن فایل…', 'busy')

  let bytes: ArrayBuffer
  try {
    bytes = await file.arrayBuffer()
  } catch {
    if (current === selection) showNotice('خواندن فایل ممکن نبود. فایل را دوباره انتخاب کنید.', 'error')
    return
  }
  if (current !== selection) return

  let source: string
  try {
    source = decodeSrt(bytes)
  } catch {
    showNotice('کدگذاری فایل UTF-8 نیست. نسخهٔ UTF-8 فایل را انتخاب کنید.', 'error')
    return
  }
  showReport(source, file.name)
}

chooseFile.addEventListener('click', () => fileInput.click())
fileInput.addEventListener('change', () => {
  void openFiles(fileInput.files)
  fileInput.value = ''
})
loadSample.addEventListener('click', () => {
  selection++
  resetReport()
  showReport(sample, 'hira-sample.srt', true)
})
clearButton.addEventListener('click', () => {
  selection++
  resetReport()
  showNotice('گزارش پاک شد.')
  chooseFile.focus()
})

dropzone.addEventListener('dragover', (event) => {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  dropzone.classList.add('dragging')
})
dropzone.addEventListener('dragleave', (event) => {
  if (!(event.relatedTarget instanceof Node) || !dropzone.contains(event.relatedTarget)) {
    dropzone.classList.remove('dragging')
  }
})
dropzone.addEventListener('drop', (event) => {
  event.preventDefault()
  dropzone.classList.remove('dragging')
  void openFiles(event.dataTransfer?.files ?? null)
})
window.addEventListener('dragover', (event) => {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
})
window.addEventListener('drop', (event) => {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
})
