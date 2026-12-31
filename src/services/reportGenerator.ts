import { ValuationPin, formatINR } from './valuationStore';
import { extractRawTextFromReport, parseValuationFields } from './reportScanner';

export interface ReportSection {
  heading: string;
  body: string;
}

export interface ReportTemplate {
  id: string;
  name: string;
  headerTitle: string;
  bankName: string;
  footerDisclaimer: string;
  sections: ReportSection[];
}

export interface SitePhoto {
  id: string;
  dataUrl: string;
  caption: string;
  width: number;
  height: number;
  imageType: 'jpg' | 'png';
}

const TEMPLATES_STORAGE_KEY = 'geovaluer_templates_v1';

export const DEFAULT_BANK_TEMPLATE: ReportTemplate = {
  id: 'default-bank-template',
  name: 'Standard Bank Land Valuation Template',
  headerTitle: 'LAND VALUATION CERTIFICATE FOR BANKING PURPOSE',
  bankName: '{{clientName}}',
  footerDisclaimer:
    'This valuation report is prepared strictly for the banking/lending purpose of {{bankName}} based on physical site inspection, prevailing local market inquiries, and cadastral coordinates ({{coordinates}}).',
  sections: [
    {
      heading: '1. Reference & Assignment Details',
      body:
        'Client / Bank: {{clientName}}\n' +
        'Report Date: {{date}} (Valuation Year: {{year}})\n' +
        'Inspecting Valuer: {{valuerName}}',
    },
    {
      heading: '2. Property Identification & Location',
      body:
        'Survey Number: {{surveyNumber}}\n' +
        'Land Classification: {{landType}}\n' +
        'Situation / Location: {{location}}\n' +
        'Geo-Coordinates: {{coordinates}}',
    },
    {
      heading: '3. Market Rate Assessment',
      body:
        'Adopted Fair Market Rate (Per Cent): {{ratePerCent}}\n' +
        'Equivalent Fair Market Rate (Per Acre): {{ratePerAcre}}\n' +
        'Basis: Comparative market transactions and prevailing neighborhood rates as of {{year}}.',
    },
    {
      heading: '4. Site Inspection & Technical Notes',
      body: '{{notes}}',
    },
    {
      heading: '5. Valuer Declaration & Sign-Off',
      body:
        'I hereby certify that the property at {{surveyNumber}}, {{location}} has been personally inspected and valued fairly.\n\n' +
        'Authorized Signatory: {{valuerName}}\nDate: {{date}}',
    },
  ],
};

export function listTemplates(): ReportTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return [DEFAULT_BANK_TEMPLATE];
    const parsed = JSON.parse(raw) as ReportTemplate[];
    if (!Array.isArray(parsed)) return [DEFAULT_BANK_TEMPLATE];
    const custom = parsed.filter((t) => t.id !== DEFAULT_BANK_TEMPLATE.id);
    return [DEFAULT_BANK_TEMPLATE, ...custom];
  } catch {
    return [DEFAULT_BANK_TEMPLATE];
  }
}

export function saveTemplate(template: ReportTemplate): ReportTemplate[] {
  const existing = listTemplates().filter(
    (t) => t.id !== DEFAULT_BANK_TEMPLATE.id && t.id !== template.id
  );
  const nextCustom = [template, ...existing];
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(nextCustom));
  } catch {
    // Ignore storage quota errors
  }
  return [DEFAULT_BANK_TEMPLATE, ...nextCustom];
}

/**
 * Parses a sample .docx, .pdf, or image report into a reusable ReportTemplate.
 * Replaces ONLY specific labeled fields (never blind global numbers) and strips
 * PDF page footers, embedded-image placeholders, and letter-spaced banners.
 */
export async function parseSampleReportToTemplate(
  file: File,
  onProgress?: (status: string) => void
): Promise<ReportTemplate> {
  const lower = file.name.toLowerCase();
  let rawText = '';

  if (
    lower.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    onProgress?.('Reading .docx sample...');
    const arrayBuffer = await file.arrayBuffer();
    const mammoth = (await import('mammoth')).default;
    const result = await mammoth.extractRawText({ arrayBuffer });
    rawText = result.value;
  } else {
    rawText = await withTimeout(
      extractRawTextFromReport(file, onProgress),
      25000,
      'Document OCR timed out. Please try a .docx or text-based .pdf.'
    );
  }

  const extracted = parseValuationFields(rawText);

  // Strip PDF artifacts line-by-line before replacing labeled fields
  const cleanedLines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\bG\s+E\s+O\s+V\s*A?\s*L\s+U\s+E\s+R\b/gi, '').trim())
    .filter((line) => {
      if (!line) return false;
      if (/^Page\s+\d+\s+of\s+\d+$/i.test(line)) return false;
      if (/EMBEDDED\s+IMAGE/i.test(line)) return false;
      return true;
    });

  // Replace ONLY explicitly labeled field values on their matching lines
  const templatedLines = cleanedLines.map((line) => {
    let updated = line;
    updated = replaceLabeledValue(
      updated,
      /^(Client(?:\s*\/\s*Applicant)?(?:\s*Name)?|Applicant(?:\s*Name)?|Borrower(?:\s*Name)?|Bank\s*\/?\s*Branch)\s*([:\-–])\s*(.+)$/i,
      '{{clientName}}'
    );
    updated = replaceLabeledValue(
      updated,
      /^(Approved\s*Valuer|Valuer(?:\s*Name)?|Appraiser(?:\s*Name)?|Surveyor(?:\s*Name)?|Prepared\s*by|Inspected\s*by)\s*([:\-–])\s*(.+)$/i,
      '{{valuerName}}'
    );
    updated = replaceLabeledValue(
      updated,
      /^(Survey\s*No\.?|Sy\.?\s*No\.?|S\.?\s*No\.?|T\.?S\.?\s*No\.?)\s*([:\-–#])\s*(.+)$/i,
      '{{surveyNumber}}'
    );
    updated = replaceLabeledValue(
      updated,
      /^(GPS\s*Coordinates|Geo-?Coordinates|Coordinates)\s*([:\-–])\s*(.+)$/i,
      '{{coordinates}}'
    );
    updated = replaceLabeledValue(
      updated,
      /^(Assessed\s*Rate\s*\/\s*Cent|Adopted\s*Rate\s*\/\s*Cent|Rate\s*\/\s*Cent|Market\s*Rate\s*\(Per\s*Cent\))\s*([:\-–])\s*(.+)$/i,
      '{{ratePerCent}}'
    );
    updated = replaceLabeledValue(
      updated,
      /^(Assessed\s*Rate\s*\/\s*Acre|Equivalent\s*Rate\s*\/\s*Acre|Rate\s*\/\s*Acre|Market\s*Rate\s*\(Per\s*Acre\))\s*([:\-–])\s*(.+)$/i,
      '{{ratePerAcre}}'
    );
    updated = replaceLabeledValue(
      updated,
      /^(Location|Property\s*Address|Situation(?:\s*of\s*Property)?|Locality)\s*([:\-–])\s*(.+)$/i,
      '{{location}}'
    );
    return updated;
  });

  const sections = splitTextIntoSections(templatedLines.join('\n'));
  const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

  const template: ReportTemplate = {
    id: `tpl-${Date.now()}`,
    name: `${cleanName || 'Custom Sample'} Template`,
    headerTitle: 'LAND VALUATION REPORT',
    bankName: extracted.clientName ? '{{clientName}}' : 'Institutional Banking Panel',
    footerDisclaimer: DEFAULT_BANK_TEMPLATE.footerDisclaimer,
    sections: sections.length > 0 ? sections : DEFAULT_BANK_TEMPLATE.sections,
  };

  saveTemplate(template);
  return template;
}

function replaceLabeledValue(line: string, pattern: RegExp, token: string): string {
  const match = line.match(pattern);
  if (!match) return line;
  return `${match[1]}${match[2]} ${token}`;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function splitTextIntoSections(text: string): ReportSection[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const sections: ReportSection[] = [];
  let currentHeading = 'Valuation Details';
  let currentBody: string[] = [];

  const isHeadingLine = (line: string) =>
    /^(?:\d+[\.\)]\s+[A-Z]|[A-Z][A-Z\s\/&-]{4,45}:?$)/.test(line) && line.length <= 65;

  for (const line of lines) {
    if (isHeadingLine(line)) {
      if (currentBody.length > 0) {
        sections.push({ heading: currentHeading, body: currentBody.join('\n') });
        currentBody = [];
      }
      currentHeading = line.replace(/:$/, '');
    } else {
      currentBody.push(line);
    }
  }

  if (currentBody.length > 0) {
    sections.push({ heading: currentHeading, body: currentBody.join('\n') });
  }

  return sections.slice(0, 10);
}

export function populateTemplateText(
  text: string,
  pin: ValuationPin,
  bankNameOverride?: string
): string {
  const todayStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const coordsStr = `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`;
  const effectiveBank = bankNameOverride?.trim() || pin.clientName;

  const replacements: Record<string, string> = {
    '{{clientName}}': pin.clientName,
    '{{bankName}}': effectiveBank,
    '{{valuerName}}': pin.valuerName,
    '{{location}}': pin.location,
    '{{surveyNumber}}': pin.surveyNumber,
    '{{landType}}': pin.landType,
    '{{year}}': String(pin.year),
    '{{ratePerCent}}': formatINR(pin.ratePerCent),
    '{{ratePerAcre}}': formatINR(pin.ratePerAcre),
    '{{coordinates}}': coordsStr,
    '{{notes}}': pin.notes || 'Physical inspection completed; boundaries verified on site.',
    '{{date}}': todayStr,
  };

  let output = text;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  // Guard against accidental double rupee symbols from sample templates
  output = output.replace(/₹\s*₹/g, '₹');
  return output;
}

export function renderReportHtml(
  template: ReportTemplate,
  pin: ValuationPin,
  bankNameOverride?: string,
  photos: SitePhoto[] = []
): string {
  const headerTitle = populateTemplateText(template.headerTitle, pin, bankNameOverride);
  const bankName = populateTemplateText(
    bankNameOverride?.trim() || template.bankName,
    pin,
    bankNameOverride
  );
  const disclaimer = populateTemplateText(template.footerDisclaimer, pin, bankNameOverride);

  const sectionsHtml = template.sections
    .map((sec) => {
      const heading = escapeHtml(populateTemplateText(sec.heading, pin, bankNameOverride));
      const body = escapeHtml(populateTemplateText(sec.body, pin, bankNameOverride)).replace(
        /\n/g,
        '<br/>'
      );
      return `<section><h3>${heading}</h3><p>${body}</p></section>`;
    })
    .join('\n');

  const photosHtml =
    photos.length > 0
      ? `<section>
  <h3>Site Photographs</h3>
  <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;">
    ${photos
      .map(
        (photo, idx) => `<figure style="break-inside:avoid;margin:0;border:1px solid #e5e7eb;border-radius:6px;padding:6px;">
      <img src="${photo.dataUrl}" alt="${escapeHtml(photo.caption || `Site Photo ${idx + 1}`)}" style="width:100%;height:150px;object-fit:cover;border-radius:4px;" />
      <figcaption style="margin-top:4px;font-size:11px;color:#374151;text-align:center;">${escapeHtml(photo.caption || `Site Photo ${idx + 1}`)}</figcaption>
    </figure>`
      )
      .join('\n')}
  </div>
</section>`
      : '';

  return `<article>
  <header>
    <h1>${escapeHtml(headerTitle)}</h1>
    <p>${escapeHtml(bankName)}</p>
  </header>
  ${sectionsHtml}
  ${photosHtml}
  <footer><p>${escapeHtml(disclaimer)}</p></footer>
</article>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function downloadReportDocx(
  template: ReportTemplate,
  pin: ValuationPin,
  bankNameOverride?: string,
  photos: SitePhoto[] = [],
  comparables: ValuationPin[] = []
): Promise<void> {
  const { buildAndDownloadReportDocx } = await import('./docxExport');
  await buildAndDownloadReportDocx(template, pin, bankNameOverride, photos, comparables);
}
