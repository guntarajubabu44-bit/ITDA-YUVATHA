import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { getDashboardOverview } from './analytics.service.js';

function csvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function buildReportSections(overview, reportType = 'overview') {
  const sections = [];

  if (reportType === 'overview' || reportType === 'demographics') {
    sections.push({
      title: 'Registered Youth by ITDA',
      headers: ['ITDA', 'Registered Youth'],
      rows: (overview.demographics.youthByItda || []).map((row) => [row.itdaName, row.count]),
    });
    sections.push({
      title: 'Age Distribution',
      headers: ['Age Group', 'Youth Count'],
      rows: (overview.demographics.ageDistribution || []).map((row) => [row.ageGroup, row.count]),
    });
    sections.push({
      title: 'Gender Distribution',
      headers: ['Gender', 'Youth Count'],
      rows: (overview.demographics.genderDistribution || []).map((row) => [row.gender, row.count]),
    });
    sections.push({
      title: 'Qualification Distribution',
      headers: ['Qualification', 'Youth Count'],
      rows: (overview.demographics.qualificationDistribution || []).map((row) => [
        row.qualification,
        row.count,
      ]),
    });
  }

  if (reportType === 'overview' || reportType === 'funnel') {
    sections.push({
      title: 'Opportunities Summary',
      headers: ['Metric', 'Value'],
      rows: [
        ['Total Opportunities', overview.opportunities.totalOpportunities],
        ['Active Published Opportunities', overview.opportunities.activeOpportunities],
        ['Draft', overview.opportunities.byStatus.draft],
        ['Published', overview.opportunities.byStatus.published],
        ['Closed', overview.opportunities.byStatus.closed],
      ],
    });
    sections.push({
      title: 'Applications Funnel',
      headers: ['Stage', 'Count'],
      rows: [
        ['Total Applications', overview.applicationsFunnel.totalApplications],
        ['Applied', overview.applicationsFunnel.applied],
        ['Shortlisted', overview.applicationsFunnel.shortlisted],
        ['Selected', overview.applicationsFunnel.selected],
        ['Rejected', overview.applicationsFunnel.rejected],
        ['Withdrawn', overview.applicationsFunnel.withdrawn],
        ['Shortlist Rate (%)', overview.applicationsFunnel.shortlistRatePct],
        ['Selection Rate (%)', overview.applicationsFunnel.selectionRatePct],
      ],
    });
    sections.push({
      title: 'Notification Delivery Rates',
      headers: ['Metric', 'Value'],
      rows: [
        ['Total Logs', overview.notificationRates.totalLogs],
        ['Sent', overview.notificationRates.sent],
        ['Delivered', overview.notificationRates.delivered],
        ['Read', overview.notificationRates.read],
        ['Failed', overview.notificationRates.failed],
        ['Dead Lettered', overview.notificationRates.deadLettered],
        ['Delivery Rate (%)', overview.notificationRates.deliveryRatePct],
      ],
    });
  }

  if (reportType === 'overview' || reportType === 'placement') {
    sections.push({
      title: 'ITDA-wise Employment & Placement Statistics',
      headers: [
        'ITDA',
        'Total Applications',
        'Shortlisted',
        'Selected Total',
        'Job Placements',
        'Training Selections',
        'Placement Rate (%)',
      ],
      rows: (overview.placementsByItda || []).map((row) => [
        row.itdaName,
        row.totalApplications,
        row.shortlistedCount,
        row.selectedTotal,
        row.jobPlacements,
        row.trainingSelections,
        row.placementRatePct,
      ]),
    });
  }

  return sections;
}

function generateCsvBuffer(overview, sections) {
  const lines = [
    [
      csvCell('YUVATHA AP Analytics Report'),
      csvCell(`Scope: ${overview.scope}`),
      csvCell(`Generated: ${overview.generatedAt}`),
    ].join(','),
    '',
  ];

  for (const section of sections) {
    lines.push(csvCell(section.title));
    lines.push(section.headers.map(csvCell).join(','));
    if (section.rows.length === 0) {
      lines.push(csvCell('No records'));
    } else {
      for (const row of section.rows) {
        lines.push(row.map(csvCell).join(','));
      }
    }
    lines.push('');
  }

  return Buffer.from(`\uFEFF${lines.join('\n')}`, 'utf8');
}

async function generateExcelBuffer(overview, sections) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'YUVATHA AP Portal';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.addRow(['YUVATHA AP – Tribal Youth Opportunity Portal Analytics']);
  summarySheet.addRow(['Scope', overview.scope]);
  summarySheet.addRow(['Generated At', overview.generatedAt]);
  summarySheet.addRow(['Total Registered Youth', overview.demographics.totalRegisteredYouth]);
  summarySheet.addRow(['Active Opportunities', overview.opportunities.activeOpportunities]);
  summarySheet.addRow(['Total Applications', overview.applicationsFunnel.totalApplications]);
  summarySheet.addRow([
    'Notification Delivery Rate (%)',
    overview.notificationRates.deliveryRatePct,
  ]);
  summarySheet.getRow(1).font = { bold: true, size: 13 };

  for (const section of sections) {
    const sheetName = section.title.replace(/[\\/*?:[\]]/g, '').slice(0, 31);
    const sheet = workbook.addWorksheet(sheetName);
    const headerRow = sheet.addRow(section.headers);
    headerRow.font = { bold: true };

    for (const row of section.rows) {
      sheet.addRow(row);
    }

    sheet.columns.forEach((col) => {
      col.width = 22;
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function generatePdfBuffer(overview, sections) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).text('YUVATHA AP – Tribal Youth Opportunity Portal', { align: 'left' });
    doc
      .fontSize(10)
      .fillColor('#555555')
      .text(`Analytics Report | Scope: ${overview.scope} | Generated: ${overview.generatedAt}`);
    doc.moveDown();

    doc
      .fillColor('#000000')
      .fontSize(11)
      .text(
        `Registered Youth: ${overview.demographics.totalRegisteredYouth}   |   Active Opportunities: ${overview.opportunities.activeOpportunities}   |   Applications: ${overview.applicationsFunnel.totalApplications}   |   Delivery Rate: ${overview.notificationRates.deliveryRatePct}%`
      );
    doc.moveDown();

    for (const section of sections) {
      doc.fontSize(12).fillColor('#1a365d').text(section.title, { underline: true });
      doc.moveDown(0.3);
      doc.fontSize(9.5).fillColor('#000000').text(section.headers.join('  |  '));
      doc.moveDown(0.2);

      if (section.rows.length === 0) {
        doc.fillColor('#666666').text('No data available.');
      } else {
        for (const row of section.rows) {
          doc.fillColor('#222222').text(row.join('  |  '));
        }
      }
      doc.moveDown(0.8);
    }

    doc.end();
  });
}

/**
 * Exports analytics dashboard report in CSV, Excel (.xlsx), or PDF format.
 */
export async function exportAnalyticsReport({
  format = 'csv',
  type = 'overview',
  query = {},
  itdaScope = null,
} = {}) {
  const overview = await getDashboardOverview(query, itdaScope);
  const sections = buildReportSections(overview, type);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const normalizedFormat = format === 'excel' ? 'xlsx' : format;

  if (normalizedFormat === 'xlsx') {
    const buffer = await generateExcelBuffer(overview, sections);
    return {
      filename: `yuvatha-analytics-${type}-${dateStamp}.xlsx`,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer,
    };
  }

  if (normalizedFormat === 'pdf') {
    const buffer = await generatePdfBuffer(overview, sections);
    return {
      filename: `yuvatha-analytics-${type}-${dateStamp}.pdf`,
      contentType: 'application/pdf',
      buffer,
    };
  }

  const buffer = generateCsvBuffer(overview, sections);
  return {
    filename: `yuvatha-analytics-${type}-${dateStamp}.csv`,
    contentType: 'text/csv; charset=utf-8',
    buffer,
  };
}
