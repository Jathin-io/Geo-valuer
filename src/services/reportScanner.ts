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
  valuerName?: string;
  location?: string;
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
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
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

  // 2. Client Name
  const clientMatch = text.match(
    /(?:Client(?:\s*Name)?|Applicant(?:\s*Name)?|Borrower(?:\s*Name)?|Name\s*of\s*Client|Bank\s*\/?\s*Branch)\s*[:\-–]\s*([^\n\r]{3,70})/i
  );
  if (clientMatch) {
    fields.clientName = cleanExtractedLine(clientMatch[1]);
  }

  // 3. Valuer Name
  const valuerMatch = text.match(
    /(?:Valuer(?:\s*Name)?|Appraiser(?:\s*Name)?|Surveyor(?:\s*Name)?|Prepared\s*by|Inspected\s*by)\s*[:\-–]\s*([^\n\r]{3,65})/i
  );
  if (valuerMatch) {
    fields.valuerName = cleanExtractedLine(valuerMatch[1]);
  }

  // 4. Location / Situation
  const locationMatch = text.match(
    /(?:Location|Property\s*Address|Situation\s*of\s*Property|Locality|Village\s*\/?\s*Mandal)\s*[:\-–]\s*([^\n\r]{4,90})/i
  );
  if (locationMatch) {
    fields.location = cleanExtractedLine(locationMatch[1]);
  }

  // 5. Survey Number (Sy.No, Survey No, S.No)
  const surveyMatch = text.match(
    /(?:Sy\.?\s*No\.?|Survey\s*No\.?|S\.?\s*No\.?|T\.?S\.?\s*No\.?)\s*[:\-–#]?\s*([A-Za-z0-9/\-]{1,24}(?:\s*[,&]\s*[A-Za-z0-9/\-]{1,16})?)/i
  );
  if (surveyMatch) {
    fields.surveyNumber = `Sy. ${cleanExtractedLine(surveyMatch[1])}`.replace(/^Sy\.\s*Sy\.?\s*/i, 'Sy. ');
  }

  // 6. Rate (detect per-cent vs per-acre)
  const centRateMatch = text.match(
    /(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:Lakhs?|L)?\s*(?:\/-|per\s*cent|\/\s*cent)/i
  );
  const acreRateMatch = text.match(
    /(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:Lakhs?|L)?\s*(?:\/-|per\s*acre|\/\s*acre)/i
  );

  if (centRateMatch) {
    const parsedRate = parseIndianRate(centRateMatch[0], centRateMatch[1]);
    if (parsedRate > 0) {
      fields.ratePerCent = Math.round(parsedRate);
      fields.ratePerAcre = Math.round(parsedRate * 100);
    }
  } else if (acreRateMatch) {
    const parsedRate = parseIndianRate(acreRateMatch[0], acreRateMatch[1]);
    if (parsedRate > 0) {
      fields.ratePerAcre = Math.round(parsedRate);
      fields.ratePerCent = Math.round(parsedRate / 100);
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

function cleanExtractedLine(raw: string): string {
  return raw.replace(/\s+/g, ' ').replace(/[,;:\s]+$/, '').trim();
}

function parseIndianRate(fullMatch: string, numericPart: string): number {
  const base = Number(numericPart.replace(/,/g, ''));
  if (!Number.isFinite(base) || base <= 0) return 0;
  if (/\b(?:lakh|lakhs|l)\b/i.test(fullMatch)) {
    return base * 100000;
  }
  return base;
}
