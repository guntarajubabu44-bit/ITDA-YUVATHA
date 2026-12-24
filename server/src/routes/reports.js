import { Router } from 'express'
import ExcelJS from 'exceljs'
import PDFDocument from 'pdfkit'
import { applicationStatuses } from '../models/Application.js'
import { getApplicationReports } from '../services/reporting.js'
import { publishReportReady } from '../realtime/index.js'

const router = Router()
const reportGroups = [
  ['District', 'district'],
  ['Mandal', 'mandal'],
  ['ITDA', 'itda'],
  ['Scheme', 'scheme'],
]

function csvCell(value) {
  let text = value === undefined || value === null ? '' : String(value)
  if (/^[=+\-@]/.test(text.trimStart())) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

function reportRows(report) {
  return reportGroups.flatMap(([label, key]) =>
    report[key].map((item) => [
      label,
      item.id || '',
      item.name,
      ...applicationStatuses.map((status) => item.byStatus[status] || 0),
      item.total,
    ]),
  )
}

router.get('/', async (request, response) => {
  const report = await getApplicationReports(request.user, request.query)
  response.set('Cache-Control', 'private, no-store')
  return response.json(report)
})

router.get('/export.csv', async (request, response) => {
  const report = await getApplicationReports(request.user, request.query)
  const headers = ['report', 'id', 'name', ...applicationStatuses, 'total']
  const trendRows = report.monthlyTrend.map(({ month, total }) => [
    'Monthly trend',
    '',
    month,
    ...applicationStatuses.map(() => ''),
    total,
  ])
  const csv = [
    ['Status breakdown'],
    headers,
    ...reportRows(report),
    [],
    ['Monthly trend'],
    ['report', 'id', 'month', ...applicationStatuses, 'total'],
    ...trendRows,
  ]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')
  response.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="yuvatha-reports.csv"',
  })
  publishReportReady(request, { userId: request.user._id, report: 'applications', format: 'csv' })
  return response.send(csv)
})

router.get('/export.xlsx', async (request, response) => {
  const report = await getApplicationReports(request.user, request.query)
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Yuvatha'
  const breakdown = workbook.addWorksheet('Status breakdown')
  breakdown.addRow(['Report', 'ID', 'Name', ...applicationStatuses, 'Total'])
  breakdown.addRows(reportRows(report))
  breakdown.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  breakdown.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF14532D' },
  }
  breakdown.views = [{ state: 'frozen', ySplit: 1 }]
  breakdown.columns = [
    { width: 14 },
    { width: 28 },
    { width: 32 },
    ...applicationStatuses.map(() => ({ width: 20 })),
    { width: 14 },
  ]

  const trend = workbook.addWorksheet('Monthly trend')
  trend.addRow(['Month', 'Applications'])
  trend.addRows(report.monthlyTrend.map(({ month, total }) => [month, total]))
  trend.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  trend.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF14532D' },
  }
  trend.views = [{ state: 'frozen', ySplit: 1 }]
  trend.columns = [{ width: 20 }, { width: 20 }]

  const buffer = await workbook.xlsx.writeBuffer()
  response.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="yuvatha-reports.xlsx"',
  })
  publishReportReady(request, { userId: request.user._id, report: 'applications', format: 'xlsx' })
  return response.send(Buffer.from(buffer))
})

router.get('/export.pdf', async (request, response) => {
  const report = await getApplicationReports(request.user, request.query)
  response.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'attachment; filename="yuvatha-reports.pdf"',
  })

  const pdf = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 })
  pdf.pipe(response)
  pdf.fontSize(20).fillColor('#14532d').text('Yuvatha application reports')
  pdf
    .fontSize(9)
    .fillColor('#475569')
    .text(`Applications created ${report.range.from} through ${report.range.to}`)
  pdf.moveDown()

  for (const [label, key] of reportGroups) {
    pdf.fontSize(13).fillColor('#0f172a').text(`${label} breakdown`)
    pdf.moveDown(0.35)
    for (const item of report[key]) {
      if (pdf.y > 520) pdf.addPage({ size: 'A4', layout: 'landscape', margin: 36 })
      const breakdown = applicationStatuses
        .map((status) => `${status.replaceAll('_', ' ')}: ${item.byStatus[status] || 0}`)
        .join('  ·  ')
      pdf
        .fontSize(8)
        .fillColor('#334155')
        .text(`${item.name}  |  Total: ${item.total}  |  ${breakdown}`, { width: 770 })
      pdf.moveDown(0.25)
    }
    pdf.moveDown(0.7)
  }

  pdf.addPage({ size: 'A4', layout: 'landscape', margin: 36 })
  pdf.fontSize(13).fillColor('#0f172a').text('Monthly application trend')
  pdf.moveDown()
  for (const item of report.monthlyTrend) {
    pdf.fontSize(9).fillColor('#334155').text(`${item.month}  |  ${item.total} applications`)
  }
  response.once('finish', () =>
    publishReportReady(request, {
      userId: request.user._id,
      report: 'applications',
      format: 'pdf',
    }),
  )
  pdf.end()
})

export default router
