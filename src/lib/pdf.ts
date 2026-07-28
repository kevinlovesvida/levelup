/**
 * Client-side PDF generation for budget reports.
 *
 * Everything runs in the browser — no server, no upload, nothing leaves the device. jsPDF is
 * dynamically imported so it only downloads when someone actually asks for a report.
 *
 * The built-in Helvetica is used rather than the brand faces: embedding Space Grotesk and Inter
 * would mean shipping subsetted TTFs, which is not worth ~300KB for a phase-1 review build.
 */
import type { BudgetReport } from './report'
import { rangeLabel } from './report'
import { formatMoney } from './budget'
import { formatMedium, formatShort } from './date'

type RGB = [number, number, number]

const INK: RGB = [26, 21, 18]
const PAPER: RGB = [251, 247, 244]
const MUTED: RGB = [140, 128, 121]
const MUTED_SOFT: RGB = [181, 173, 166]
const HAIRLINE: RGB = [239, 231, 225]
const EMBER_LIFT: RGB = [255, 145, 82]
const DANGER: RGB = [226, 75, 74]
const DANGER_TEXT: RGB = [163, 45, 45]
const GREEN: RGB = [16, 185, 129]
const WHITE: RGB = [255, 255, 255]

function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '')
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}

const PAGE_W = 612
const PAGE_H = 792
const M = 44
const CONTENT_W = PAGE_W - M * 2

export async function generateBudgetPdf(report: BudgetReport, rangeName: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true })

  const fill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2])
  const stroke = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2])
  const ink = (c: RGB) => doc.setTextColor(c[0], c[1], c[2])
  const font = (weight: 'normal' | 'bold', size: number) => {
    doc.setFont('helvetica', weight)
    doc.setFontSize(size)
  }

  let y = 0

  const newPage = () => {
    doc.addPage()
    y = M
  }
  const ensure = (needed: number) => {
    if (y + needed > PAGE_H - 56) newPage()
  }

  // ---------------------------------------------------------------- header
  fill(INK)
  doc.rect(0, 0, PAGE_W, 108, 'F')

  ink(EMBER_LIFT)
  font('bold', 8)
  doc.text('LEVEL UP', M, 38, { charSpace: 1.6 })

  ink(WHITE)
  font('bold', 21)
  doc.text('Budget report', M, 64)

  font('normal', 10)
  ink([210, 200, 193])
  doc.text(`${rangeName} · ${rangeLabel(report.from, report.to)} · ${report.days} days`, M, 84)

  font('normal', 8)
  ink(MUTED)
  const stamp = `Generated ${formatMedium(toISO(report.generatedAt))}`
  doc.text(stamp, PAGE_W - M, 84, { align: 'right' })

  y = 108 + 26

  // ------------------------------------------------------------- summary
  const tiles: { label: string; value: string; color: RGB }[] = [
    { label: 'Came in', value: formatMoney(report.incomeTotal), color: GREEN },
    { label: 'Went out', value: formatMoney(report.totalOut), color: INK },
    { label: 'Into savings', value: formatMoney(report.savingPaid), color: GREEN },
    {
      label: report.net >= 0 ? 'Left over' : 'Short by',
      value: formatMoney(Math.abs(report.net)),
      color: report.net >= 0 ? INK : DANGER_TEXT,
    },
  ]
  const tileGap = 10
  const tileW = (CONTENT_W - tileGap * 3) / 4
  tiles.forEach((t, i) => {
    const x = M + i * (tileW + tileGap)
    fill(PAPER)
    stroke(HAIRLINE)
    doc.roundedRect(x, y, tileW, 54, 7, 7, 'FD')
    ink(MUTED)
    font('normal', 7.5)
    doc.text(t.label.toUpperCase(), x + 11, y + 18, { charSpace: 0.6 })
    ink(t.color)
    font('bold', 15)
    doc.text(t.value, x + 11, y + 40)
  })
  y += 54 + 30

  // ------------------------------------------------------- where it goes
  if (report.byCategory.length) {
    ensure(130)
    sectionTitle('Where it went')

    const barY = y
    const barH = 13
    let x = M
    report.byCategory.forEach((row) => {
      const w = (row.spent / Math.max(1, report.totalOut)) * CONTENT_W
      fill(hexToRgb(row.category.base))
      doc.roundedRect(x, barY, Math.max(1.5, w - 1.5), barH, 3, 3, 'F')
      x += w
    })
    y += barH + 20

    // Two-column legend
    const half = Math.ceil(report.byCategory.length / 2)
    const colW = (CONTENT_W - 24) / 2
    report.byCategory.forEach((row, i) => {
      const col = i < half ? 0 : 1
      const rowIdx = i < half ? i : i - half
      const lx = M + col * (colW + 24)
      const ly = y + rowIdx * 19

      fill(hexToRgb(row.category.base))
      doc.circle(lx + 3.5, ly - 3, 3.5, 'F')

      ink(INK)
      font('normal', 9.5)
      doc.text(row.category.name, lx + 14, ly)

      ink(INK)
      font('bold', 9.5)
      doc.text(formatMoney(row.spent), lx + colW - 44, ly, { align: 'right' })

      ink(MUTED_SOFT)
      font('normal', 9)
      doc.text(`${Math.round(row.percent)}%`, lx + colW, ly, { align: 'right' })
    })
    y += half * 19 + 18
  }

  // ----------------------------------------------------------- envelopes
  if (report.envelopes.length) {
    ensure(90)
    sectionTitle('Spending limits', `${formatMoney(report.envelopeSpent)} of ${formatMoney(report.envelopeBudget)}`)

    tableHead(['Limit', 'Budget', 'Spent', 'Difference'], [0.4, 0.2, 0.2, 0.2])

    report.envelopes.forEach((row) => {
      ensure(30)
      const over = row.over
      ink(INK)
      font('normal', 9.5)
      doc.text(row.expense.name, M, y)

      ink(MUTED)
      doc.text(formatMoney(row.budget), M + CONTENT_W * 0.6, y, { align: 'right' })

      ink(over ? DANGER_TEXT : INK)
      font('bold', 9.5)
      doc.text(formatMoney(row.spent), M + CONTENT_W * 0.8, y, { align: 'right' })

      ink(over ? DANGER_TEXT : GREEN)
      doc.text(
        `${over ? '+' : ''}${formatMoney(Math.abs(row.delta))}${over ? ' over' : ' left'}`,
        M + CONTENT_W,
        y,
        { align: 'right' },
      )

      // mini bar
      const bw = CONTENT_W * 0.55
      fill(HAIRLINE)
      doc.roundedRect(M, y + 5, bw, 4, 2, 2, 'F')
      const filled = Math.min(1, row.percent / 100) * bw
      fill(over ? DANGER : hexToRgb(row.category.base))
      doc.roundedRect(M, y + 5, Math.max(1.5, filled), 4, 2, 2, 'F')

      y += 24
    })
    y += 8
  }

  // ------------------------------------------------------ bills & saving
  const committed = [...report.bills, ...report.savings]
  if (committed.length) {
    ensure(90)
    const expected = report.billsExpected + report.savingExpected
    const paid = report.billsPaid + report.savingPaid
    sectionTitle('Bills and saving', `${formatMoney(paid)} of ${formatMoney(expected)} settled`)
    tableHead(['Bill', 'Due', 'Amount', 'Status'], [0.4, 0.2, 0.2, 0.2])

    committed.forEach((row) => {
      ensure(22)
      ink(INK)
      font('normal', 9.5)
      doc.text(row.expense.name, M, y)
      if (row.expense.kind === 'saving') {
        const nameW = doc.getTextWidth(row.expense.name)
        ink(GREEN)
        font('normal', 7.5)
        doc.text('SAVING', M + nameW + 7, y, { charSpace: 0.5 })
      }

      ink(MUTED)
      font('normal', 9.5)
      const due =
        row.dueDates.length > 1
          ? `${row.dueDates.length} times`
          : row.dueDates[0]
            ? formatShort(row.dueDates[0])
            : '—'
      doc.text(due, M + CONTENT_W * 0.6, y, { align: 'right' })

      ink(INK)
      font('bold', 9.5)
      doc.text(formatMoney(row.expected), M + CONTENT_W * 0.8, y, { align: 'right' })

      const settled = row.unpaid <= 0.001
      ink(settled ? GREEN : MUTED)
      font('normal', 9)
      doc.text(settled ? 'Paid' : `${formatMoney(row.unpaid)} due`, M + CONTENT_W, y, { align: 'right' })

      hairline(y + 7)
      y += 19
    })
    y += 14
  }

  // ---------------------------------------------------------- income
  if (report.income.some((r) => r.occurrences > 0)) {
    ensure(80)
    sectionTitle('Income', formatMoney(report.incomeTotal))
    tableHead(['Source', 'Times paid', 'Total'], [0.5, 0.25, 0.25])

    report.income
      .filter((r) => r.occurrences > 0)
      .forEach((row) => {
        ensure(22)
        ink(INK)
        font('normal', 9.5)
        doc.text(row.source.name, M, y)

        ink(MUTED)
        doc.text(`${row.occurrences}`, M + CONTENT_W * 0.75, y, { align: 'right' })

        ink(GREEN)
        font('bold', 9.5)
        doc.text(formatMoney(row.total), M + CONTENT_W, y, { align: 'right' })

        hairline(y + 7)
        y += 19
      })
    y += 14
  }

  // ---------------------------------------------------------- the read
  ensure(90)
  const notes = buildNotes(report)
  if (notes.length) {
    fill(INK)
    doc.roundedRect(M, y, CONTENT_W, 26 + notes.length * 15, 8, 8, 'F')
    ink(EMBER_LIFT)
    font('bold', 8)
    doc.text('THE READ', M + 14, y + 18, { charSpace: 1.2 })
    ink([232, 225, 220])
    font('normal', 9.5)
    notes.forEach((line, i) => {
      doc.text(line, M + 14, y + 34 + i * 15)
    })
    y += 26 + notes.length * 15 + 16
  }

  // ---------------------------------------------------------- footers
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    stroke(HAIRLINE)
    doc.line(M, PAGE_H - 44, PAGE_W - M, PAGE_H - 44)
    ink(MUTED_SOFT)
    font('normal', 8)
    doc.text('Level Up · budget report', M, PAGE_H - 30)
    doc.text(`${p} of ${pages}`, PAGE_W - M, PAGE_H - 30, { align: 'right' })
  }

  return doc.output('blob')

  // ---------------------------------------------------------- local helpers
  function sectionTitle(label: string, right?: string) {
    ink(INK)
    font('bold', 13)
    doc.text(label, M, y)
    if (right) {
      ink(MUTED)
      font('normal', 9.5)
      doc.text(right, M + CONTENT_W, y, { align: 'right' })
    }
    y += 16
  }

  function tableHead(labels: string[], widths: number[]) {
    ink(MUTED_SOFT)
    font('normal', 7.5)
    let acc = 0
    labels.forEach((label, i) => {
      acc += widths[i]
      if (i === 0) doc.text(label.toUpperCase(), M, y, { charSpace: 0.5 })
      else doc.text(label.toUpperCase(), M + CONTENT_W * acc, y, { align: 'right', charSpace: 0.5 })
    })
    y += 6
    stroke(HAIRLINE)
    doc.line(M, y, M + CONTENT_W, y)
    y += 15
  }

  function hairline(atY: number) {
    stroke(HAIRLINE)
    doc.line(M, atY, M + CONTENT_W, atY)
  }
}

function toISO(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Plain arithmetic, same as the in-app card. PHASE 5: swap for the model-written read. */
function buildNotes(report: BudgetReport): string[] {
  const out: string[] = []
  if (report.incomeTotal > 0) {
    const rate = Math.round((report.totalOut / report.incomeTotal) * 100)
    out.push(
      `You spent ${rate}% of what you earned over these ${report.days} days${
        report.net >= 0 ? `, keeping ${formatMoney(report.net)}.` : `, ${formatMoney(-report.net)} more than came in.`
      }`,
    )
  }
  const over = report.envelopes.filter((e) => e.over)
  if (over.length) {
    out.push(
      `Over on ${over.map((e) => e.expense.name.toLowerCase()).join(', ')} — ${formatMoney(
        over.reduce((s, e) => s + (e.spent - e.budget), 0),
      )} past the line in total.`,
    )
  } else if (report.envelopes.length) {
    out.push('Every spending limit held.')
  }
  if (report.biggestDay) {
    out.push(
      `The heaviest single day was ${formatShort(report.biggestDay.date)} at ${formatMoney(report.biggestDay.total)}.`,
    )
  }
  const unpaid = report.bills.reduce((s, r) => s + r.unpaid, 0)
  if (unpaid > 0) out.push(`${formatMoney(unpaid)} of bills in this window is still outstanding.`)
  return out
}

export type DeliveryResult = 'shared' | 'downloaded' | 'cancelled'

/**
 * Hand the file to the OS. On iOS and Android the Web Share API opens the native sheet, which is
 * where "Save to Files" / "Save to Drive" live — a plain <a download> on iOS Safari only previews
 * the file. Desktop and anything without file sharing falls back to a normal download.
 */
export async function deliverPdf(blob: Blob, filename: string, title: string): Promise<DeliveryResult> {
  const file = new File([blob], filename, { type: 'application/pdf' })

  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'cancelled'
      // Any other share failure falls through to the download path.
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 20000)
  return 'downloaded'
}
