import { parseLocationInput } from '../utils/geoParser';
import { LandType } from './valuationStore';

let pdfWorkerConfigured = false;
async function loadPdfJs() {
  const pdfjsLib = await import('pdfjs-dist');
  if (!pdfWorkerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
    pdfWorkerConfigured = true;
  }
  return pdfjsLib;
}

export interface ScannedReportFields {
  lat?: number;
  lng?: number;
  clientName?: string;
  bankBranch?: string;
  valuerName?: string;
  location?: string;
  siteValue?: number;
  valueUnit?: 'cent' | 'sqft' | 'acre';
  ratePerCent?: number;
  ratePerAcre?: number;
  year?: number;
  landType?: LandType;
  surveyNumber?: string;
}

export interface UploadedFileMetadata {
  name: string;
  size: number;
  type: string;
}

export async function extractRawTextFromReport(
  file: File,
  onProgress?: (status: string) => void
): Promise<string> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    onProgress?.('Reading document...');
    return extractTextFromPdf(file, onProgress);
  }

  onProgress?.('Extracting text (OCR)...');
  return runOcrOnSource(file);
}

/**
 * Extracts text from a PDF (embedded text layer first, falling back to 2x canvas OCR)
 * or an image (PNG/JPG/WEBP via tesseract.js), then parses only the structured valuation fields.
 */
export async function scanValuationReport(
  file: File,
  onProgress?: (status: string) => void
): Promise<ScannedReportFields> {
  const rawText = await extractRawTextFromReport(file, onProgress);
  return parseValuationFields(rawText);
}

async function extractTextFromPdf(
  file: File,
  onProgress?: (status: string) => void
): Promise<string> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const maxPages = Math.min(pdf.numPages, 6);

  let embeddedText = '';
  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageStr = content.items
      .map((item) => {
        if (!('str' in item)) return '';
        return item.hasEOL ? `${item.str}\n` : `${item.str} `;
      })
      .join('');
    embeddedText += `${pageStr}\n`;
  }

  // If embedded text layer has meaningful content, skip OCR
  if (embeddedText.replace(/\s+/g, '').length >= 60) {
    return embeddedText;
  }

  // Scanned PDF fallback: render each page at 2x scale to canvas & run OCR
  onProgress?.('Extracting text (OCR)...');
  let ocrText = '';
  const ocrPages = Math.min(pdf.numPages, 4);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');

  try {
    for (let pageNum = 1; pageNum <= ocrPages; pageNum++) {
      onProgress?.(`Extracting text (OCR page ${pageNum}/${ocrPages})...`);
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const { data } = await worker.recognize(canvas);
      ocrText += `${data.text}\n`;
    }
  } finally {
    await worker.terminate();
  }

  return ocrText;
}

async function runOcrOnSource(file: File): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(file);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

export function parseValuationFields(text: string): ScannedReportFields {
  const fields: ScannedReportFields = {};
  if (!text) return fields;

  // 1. Coordinates or Google Maps URL
  const mapsUrlMatch = text.match(/https?:\/\/(?:www\.)?(?:google\.com\/maps|maps\.google\.com|goo\.gl\/maps)[^\s)]+/i);
  if (mapsUrlMatch) {
    const parsed = parseLocationInput(mapsUrlMatch[0]);
    if (parsed) {
      fields.lat = parsed.lat;
      fields.lng = parsed.lng;
    }
  }

  if (fields.lat === undefined || fields.lng === undefined) {
    const latLngLine = text.match(
      /(?:lat(?:itude)?\s*[:=]?\s*(-?\d{1,2}\.\d{3,8}))[^\d-]+(?:lon(?:g|gitude)?|lng)\s*[:=]?\s*(-?\d{1,3}\.\d{3,8})/i
    );
    if (latLngLine) {
      const parsed = parseLocationInput(`${latLngLine[1]}, ${latLngLine[2]}`);
      if (parsed) {
        fields.lat = parsed.lat;
        fields.lng = parsed.lng;
      }
    }
  }

  if (fields.lat === undefined || fields.lng === undefined) {
    const pairMatch = text.match(/\b(-?\d{1,2}\.\d{4,7})\s*°?\s*[NS]?\s*[,\s]\s*(-?\d{1,3}\.\d{4,7})\s*°?\s*[EW]?\b/);
    if (pairMatch) {
      const parsed = parseLocationInput(`${pairMatch[1]}, ${pairMatch[2]}`);
      if (parsed) {
        fields.lat = parsed.lat;
        fields.lng = parsed.lng;
      }
    }
  }

  // 2. Applicant / Client Name (supports colon/dash OR table-column spacing)
  const clientMatch = text.match(
    /(?:Name\s*of\s*(?:the\s*)?(?:Applicant|Client|Owner|Borrower|Customer)s?|Applicant(?:\s*Name)?|Client(?:\s*Name)?|Borrower(?:\s*Name)?|Owner(?:\s*Name)?|Property\s*belongs\s*to)\s*(?:[:\-–]\s*|\s{2,})([^\n\r]{3,90})/i
  );
  if (clientMatch) {
    const val = cleanFieldValue(clientMatch[1]);
    if (isMeaningfulText(val)) fields.clientName = val;
  }

  // 3. Bank Name & Optional Branch
  const bankMatch = text.match(
    /(?:Name\s*of\s*(?:the\s*)?Bank|Bank(?:\s*Name)?|Lender|Financial\s*Institution)\s*(?:[:\-–]\s*|\s{2,})([^\n\r]{2,90})/i
  );
  const branchMatch = text.match(
    /(?:Branch(?:\s*Name)?)\s*(?:[:\-–]\s*|\s{2,})([^\n\r]{2,70})/i
  );
  let bankStr = bankMatch ? cleanFieldValue(bankMatch[1]) : '';
  if (!isMeaningfulText(bankStr)) {
    const knownBank = text.match(
      /\b(State Bank of India|SBI|HDFC Bank|ICICI Bank|Axis Bank|Union Bank of India|Canara Bank|Bank of Baroda|Punjab National Bank|Indian Bank|Kotak Mahindra Bank|IndusInd Bank|IDBI Bank|Federal Bank|Karur Vysya Bank|Bank of India|Central Bank of India|UCO Bank|Indian Overseas Bank)\b/i
    );
    if (knownBank) bankStr = knownBank[1];
  }

  const branchStr = branchMatch ? cleanFieldValue(branchMatch[1]) : '';
  if (isMeaningfulText(bankStr)) {
    fields.bankBranch =
      isMeaningfulText(branchStr) && !bankStr.toLowerCase().includes(branchStr.toLowerCase())
        ? `${bankStr} — ${branchStr}`
        : bankStr;
  } else if (isMeaningfulText(branchStr)) {
    fields.bankBranch = branchStr;
  }

  // 4. Valuer Name
  const valuerMatch = text.match(
    /(?:Valuer(?:\s*Name)?|Appraiser(?:\s*Name)?|Surveyor(?:\s*Name)?|Prepared\s*by|Inspected\s*by)\s*[:\-–]\s*([^\n\r]{3,65})/i
  );
  if (valuerMatch) {
    fields.valuerName = cleanExtractedLine(valuerMatch[1]);
  }

  // 5. Location / Locality / Colony
  const locationMatch = text.match(
    /(?:Location|Property\s*Address|Situation(?:\s*of\s*Property)?|Locality|Colony|Area|Village\s*\/?\s*Mandal)\s*[:\-–]\s*([^\n\r]{4,90})/i
  );
  if (locationMatch) {
    fields.location = cleanExtractedLine(locationMatch[1]);
  }

  // 6. Plot Number / Survey Number
  const surveyMatch = text.match(
    /(?:Plot\s*No\.?|Sy\.?\s*No\.?|Survey\s*No\.?|S\.?\s*No\.?|T\.?S\.?\s*No\.?)\s*[:\-–#]?\s*([A-Za-z0-9/\-]{1,24}(?:\s*[,&]\s*[A-Za-z0-9/\-]{1,16})?)/i
  );
  if (surveyMatch) {
    fields.surveyNumber = cleanExtractedLine(surveyMatch[1]);
  }

  // 7. Site Value & Unit — STRICTLY target "Value of Land by adopting PMR" / Prevailing Market Rate
  const pmrSectionMatch = text.match(
    /(?:Value\s+of\s+Land\s+by\s+adopting\s+PMR|Prevailing\s+Market\s+Rate(?:\s*\(PMR\))?|Adopting\s+PMR)\s*[:\-–]?\s*([^\n\r]{1,120}(?:\n[^\n\r]{1,100})?)/i
  );
  if (pmrSectionMatch) {
    const pmrSnippet = pmrSectionMatch[1];
    const rateMatch = pmrSnippet.match(
      /(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:Lakhs?|L)?\s*(?:\/-|per\s*(?:sq\.?\s*ft\.?|sft|cent|acre)|\/\s*(?:sq\.?\s*ft\.?|sft|cent|acre))?/i
    );
    if (rateMatch) {
      const parsedRate = parseIndianRate(rateMatch[0], rateMatch[1]);
      if (parsedRate > 0) {
        let unit: 'cent' | 'sqft' | 'acre' = 'cent';
        if (/\b(?:sq\.?\s*ft\.?|sft|sqft)\b/i.test(pmrSnippet)) {
          unit = 'sqft';
          fields.ratePerCent = Math.round(parsedRate * 435.6);
          fields.ratePerAcre = Math.round(parsedRate * 43560);
        } else if (/\bacre\b/i.test(pmrSnippet)) {
          unit = 'acre';
          fields.ratePerAcre = Math.round(parsedRate);
          fields.ratePerCent = Math.round(parsedRate / 100);
        } else {
          unit = 'cent';
          fields.ratePerCent = Math.round(parsedRate);
          fields.ratePerAcre = Math.round(parsedRate * 100);
        }
        fields.siteValue = Math.round(parsedRate);
        fields.valueUnit = unit;
      }
    }
  }

  // 7. Year (2000–2030)
  const yearContextMatch = text.match(
    /(?:Year|Date\s*of\s*Valuation|Inspection\s*Date|Report\s*Date)[^\n\r]{0,30}\b(20(?:0\d|1\d|2\d|30))\b/i
  );
  if (yearContextMatch) {
    fields.year = Number(yearContextMatch[1]);
  } else {
    const anyYearMatch = text.match(/\b(20(?:0\d|1\d|2\d|30))\b/);
    if (anyYearMatch) {
      fields.year = Number(anyYearMatch[1]);
    }
  }

  // 8. Land Type
  if (/\bcommercial\b/i.test(text)) {
    fields.landType = 'Commercial';
  } else if (/\bagricultural\b|\bagri\b|\bfarm\s*land\b/i.test(text)) {
    fields.landType = 'Agricultural';
  } else if (/\bindustrial\b|\bwarehouse\b|\blogistics\b/i.test(text)) {
    fields.landType = 'Industrial';
  } else if (/\bopen\s*plot\b|\blayout\b|\bplot\b/i.test(text)) {
    fields.landType = 'Open Plot / Layout';
  } else if (/\bresidential\b/i.test(text)) {
    fields.landType = 'Residential';
  }

  return fields;
}

function isMeaningfulText(val: string): boolean {
  if (!val || val.length < 2) return false;
  // Reject pure numbers, punctuation, or row indices like "1", "1.", "2)"
  if (/^[\d.\-/()\s]+$/.test(val)) return false;
  return /[a-zA-Z]{2,}/.test(val);
}

function cleanFieldValue(raw: string): string {
  const nextLabelPattern =
    /\s+\b(?:Bank(?:\s*Name)?|Branch(?:\s*Name)?|Applicant(?:\s*Name)?|Client(?:\s*Name)?|Borrower(?:\s*Name)?|Location|Property\s*Address|Situation|Survey\s*No\.?|Sy\.?\s*No\.?|Plot\s*No\.?|Date|Contact|Phone|Mobile|Email|Ref\.?|IFSC|Valuer|Rate|PMR|Extent|Area)\s*[:\-–]/i;
  const idx = raw.search(nextLabelPattern);
  const sliced = idx >= 0 ? raw.slice(0, idx) : raw;
  return cleanExtractedLine(sliced);
}

function cleanExtractedLine(raw: string): string {
  return raw.replace(/\s+/g, ' ').replace(/[,;:\-|/\s]+$/, '').trim();
}

function parseIndianRate(fullMatch: string, numericPart: string): number {
  const base = Number(numericPart.replace(/,/g, ''));
  if (!Number.isFinite(base) || base <= 0) return 0;
  if (/\b(?:lakh|lakhs|l)\b/i.test(fullMatch)) {
    return base * 100000;
  }
  return base;
}
