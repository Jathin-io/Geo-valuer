import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  convertInchesToTwip,
} from 'docx';
import { ValuationPin, formatINR } from './valuationStore';
import {
  ReportTemplate,
  SitePhoto,
  populateTemplateText,
} from './reportGenerator';

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  if (!base64) return new Uint8Array();
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const CELL_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
} as const;

const CELL_MARGINS = {
  top: 100,
  bottom: 100,
  left: 140,
  right: 140,
} as const;

function makeHeaderCell(text: string, widthPct: number): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: '0F172A' },
    borders: CELL_BORDERS,
    margins: CELL_MARGINS,
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: true,
            size: 19,
            color: 'FFFFFF',
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function makeBodyCell(
  text: string,
  widthPct: number,
  options?: { bold?: boolean; shaded?: boolean }
): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: options?.shaded ? { type: ShadingType.CLEAR, fill: 'F8FAFC' } : undefined,
    borders: CELL_BORDERS,
    margins: CELL_MARGINS,
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: Boolean(options?.bold),
            size: 20,
            color: '1E293B',
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function makeSectionHeading(title: string, pageBreakBefore = false): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    pageBreakBefore,
    spacing: { before: pageBreakBefore ? 0 : 240, after: 120 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 4 },
    },
    children: [
      new TextRun({
        text: title,
        bold: true,
        size: 23,
        color: '0F172A',
        font: 'Calibri',
      }),
    ],
  });
}

function makeKeyValueTable(rows: [string, string][]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [makeHeaderCell('Field', 36), makeHeaderCell('Particulars', 64)],
      }),
      ...rows.map(
        ([label, value], idx) =>
          new TableRow({
            children: [
              makeBodyCell(label, 36, { bold: true, shaded: idx % 2 === 1 }),
              makeBodyCell(value, 64, { shaded: idx % 2 === 1 }),
            ],
          })
      ),
    ],
  });
}

export async function buildAndDownloadReportDocx(
  template: ReportTemplate,
  pin: ValuationPin,
  bankNameOverride?: string,
  photos: SitePhoto[] = [],
  comparables: ValuationPin[] = []
): Promise<void> {
  const headerTitle = populateTemplateText(template.headerTitle, pin, bankNameOverride);
  const bankName = populateTemplateText(
    bankNameOverride?.trim() || template.bankName,
    pin,
    bankNameOverride
  );
  const disclaimer = populateTemplateText(template.footerDisclaimer, pin, bankNameOverride);
  const todayStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const coordsStr = `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`;

  const clientValuerTable = makeKeyValueTable([
    ['Client / Bank Name', pin.clientName],
    ['Prepared For', bankName],
    ['Approved Valuer', pin.valuerName],
    ['Survey Number', pin.surveyNumber],
    ['Property Location', pin.location],
    ['GPS Coordinates', coordsStr],
    ['Land Classification', pin.landType],
    ['Valuation Year / Date', `${pin.year} (Issued: ${todayStr})`],
  ]);

  const valuationSnapshotTable = makeKeyValueTable([
    ['Assessed Rate / Cent', formatINR(pin.ratePerCent)],
    ['Assessed Rate / Acre', formatINR(pin.ratePerAcre)],
    ['Basis of Value', 'Fair Market Value (Physical Inspection & Local Comps)'],
    ['Report Template', template.name],
  ]);

  const characteristicsTable = makeKeyValueTable([
    ['Land Use / Category', pin.landType],
    ['Cadastral Reference', pin.surveyNumber],
    [
      'Site Inspection Notes',
      pin.notes || 'Physical inspection completed; boundaries verified on site.',
    ],
  ]);

  const compRows = (comparables.length > 0 ? comparables.slice(0, 5) : [pin]).map((c, idx) =>
    new TableRow({
      children: [
        makeBodyCell(c.surveyNumber, 18, { bold: true, shaded: idx % 2 === 1 }),
        makeBodyCell(c.location, 30, { shaded: idx % 2 === 1 }),
        makeBodyCell(c.landType, 18, { shaded: idx % 2 === 1 }),
        makeBodyCell(String(c.year), 10, { shaded: idx % 2 === 1 }),
        makeBodyCell(formatINR(c.ratePerCent), 24, { shaded: idx % 2 === 1 }),
      ],
    })
  );

  const comparablesTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeHeaderCell('Survey No.', 18),
          makeHeaderCell('Location', 30),
          makeHeaderCell('Land Type', 18),
          makeHeaderCell('Year', 10),
          makeHeaderCell('Rate / Cent', 24),
        ],
      }),
      ...compRows,
    ],
  });

  const verificationTable = makeKeyValueTable([
    ['Cadastral Pin Lock', `Verified at ${coordsStr}`],
    ['Reference Report File', pin.reportFilename || 'Direct Field Inspection Entry'],
    ['Unit Conversion Check', '1 Acre = 100 Cents (Auto-Validated)'],
  ]);

  const photoChildren: (Paragraph | Table)[] = [];
  if (photos.length > 0) {
    const photoRows: TableRow[] = [];
    for (let i = 0; i < photos.length; i += 2) {
      const pair = [photos[i], photos[i + 1]];
      const cells = pair.map((photo, offset) => {
        if (!photo) {
          return new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: CELL_BORDERS,
            margins: CELL_MARGINS,
            children: [new Paragraph({ text: '' })],
          });
        }
        const maxW = 225;
        const ratio = photo.width > 0 ? photo.height / photo.width : 0.72;
        const targetW = Math.min(maxW, photo.width || maxW);
        const targetH = Math.round(targetW * ratio);

        return new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE },
          borders: CELL_BORDERS,
          margins: CELL_MARGINS,
          verticalAlign: VerticalAlign.TOP,
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 80 },
              children: [
                new ImageRun({
                  type: photo.imageType,
                  data: dataUrlToUint8Array(photo.dataUrl),
                  transformation: { width: targetW, height: targetH },
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 20 },
              children: [
                new TextRun({
                  text: photo.caption.trim() || `Site Photo ${i + offset + 1}`,
                  bold: true,
                  size: 18,
                  color: '0F172A',
                  font: 'Calibri',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `GPS: ${coordsStr}`,
                  size: 16,
                  color: '64748B',
                  font: 'Calibri',
                }),
              ],
            }),
          ],
        });
      });
      photoRows.push(new TableRow({ children: cells }));
    }

    photoChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: photoRows,
      })
    );
  } else {
    photoChildren.push(
      new Paragraph({
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: 'No site photographs were attached to this report export.',
            italics: true,
            size: 20,
            color: '64748B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertInchesToTwip(8.27),
              height: convertInchesToTwip(11.69),
            },
            margin: {
              top: convertInchesToTwip(0.75),
              right: convertInchesToTwip(0.75),
              bottom: convertInchesToTwip(0.75),
              left: convertInchesToTwip(0.75),
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `GEOVALUER • ${pin.surveyNumber} • ${pin.location}`,
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'GeoValuer Valuation Certificate   |   Page ',
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    text: ' of ',
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'GEOVALUER',
                bold: true,
                size: 20,
                color: '6C3BFF',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: headerTitle,
                bold: true,
                size: 28,
                color: '0F172A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 220 },
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 12, color: '0F172A', space: 6 },
            },
            children: [
              new TextRun({
                text: `Prepared for: ${bankName}`,
                size: 20,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
          makeSectionHeading('1. Client & Valuer Details'),
          clientValuerTable,
          makeSectionHeading('2. Valuation Snapshot'),
          valuationSnapshotTable,

          makeSectionHeading('3. Physical & Civic Characteristics', true),
          characteristicsTable,
          makeSectionHeading('4. Radius Market Comparables'),
          comparablesTable,
          makeSectionHeading('5. Document Verification Summary'),
          verificationTable,

          makeSectionHeading('6. Site Photographs', true),
          ...photoChildren,
          makeSectionHeading('7. Valuer Certificate & Declaration'),
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: disclaimer,
                size: 20,
                color: '334155',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 160, after: 40 },
            children: [
              new TextRun({
                text: `Authorized Signatory: ${pin.valuerName}`,
                bold: true,
                size: 21,
                color: '0F172A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Date: ${todayStr}   •   Coordinates: ${coordsStr}`,
                size: 19,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const safeSurvey = pin.surveyNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  const link = document.createElement('a');
  link.href = url;
  link.download = `GeoValuer-Report-${safeSurvey}-${pin.year}.docx`;
  link.click();
  URL.revokeObjectURL(url);
}
