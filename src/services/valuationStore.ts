import { supabase } from './supabaseClient';

export type LandType =
  | 'Residential'
  | 'Agricultural'
  | 'Commercial'
  | 'Industrial'
  | 'Open Plot / Layout';

export type PinCategory = 'direct' | 'enquiry' | 'custom';
export type ValueUnit = 'cent' | 'sqft' | 'acre';

export interface ValuationPin {
  id: string;
  lat: number;
  lng: number;
  clientName: string;
  valuerName: string;
  location: string;
  ratePerCent: number;
  ratePerAcre: number;
  siteValue?: number;
  valueUnit?: ValueUnit;
  year: number;
  landType: LandType;
  surveyNumber: string;
  notes: string;
  category?: PinCategory;
  customCategoryLabel?: string;
  customCategoryColor?: string;
  reportUrl?: string;
  reportFilename?: string;
  createdAt: string;
}

export type CreatePinInput = Omit<ValuationPin, 'id' | 'createdAt'>;
export type UpdatePinInput = Partial<Omit<ValuationPin, 'id' | 'createdAt'>>;

export interface UploadedReportResult {
  reportUrl: string;
  reportFilename: string;
}

export interface ValuationRepository {
  listPins(): Promise<ValuationPin[]>;
  searchPinsByLocation(query: string): Promise<ValuationPin[]>;
  createPin(input: CreatePinInput): Promise<ValuationPin>;
  updatePin(id: string, updates: UpdatePinInput): Promise<ValuationPin>;
  deletePin(id: string): Promise<void>;
  uploadReportFile(file: File): Promise<UploadedReportResult | null>;
}

const STORAGE_KEY = 'geovaluer_pins_v1';
const UNIT_META_KEY = 'geovaluer_pin_units_v1';

function readUnitMeta(): Record<string, { siteValue: number; valueUnit: ValueUnit }> {
  try {
    const raw = localStorage.getItem(UNIT_META_KEY);
    return raw ? (JSON.parse(raw) as Record<string, { siteValue: number; valueUnit: ValueUnit }>) : {};
  } catch {
    return {};
  }
}

function saveUnitMeta(id: string, siteValue?: number, valueUnit?: ValueUnit): void {
  if (!siteValue || !valueUnit) return;
  try {
    const map = readUnitMeta();
    map[id] = { siteValue, valueUnit };
    localStorage.setItem(UNIT_META_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function attachUnitMeta(pin: ValuationPin): ValuationPin {
  if (pin.valueUnit && pin.siteValue) return pin;
  const meta = readUnitMeta()[pin.id];
  if (!meta) return pin;
  return { ...pin, siteValue: meta.siteValue, valueUnit: meta.valueUnit };
}

const SEED_PINS: ValuationPin[] = [
  {
    id: 'seed-1',
    lat: 15.8281,
    lng: 78.0373,
    clientName: 'State Bank of India — Kurnool Main',
    valuerName: 'R. Venkatesh, MRICS',
    location: 'Bellary Road, Kurnool, AP',
    ratePerCent: 185000,
    ratePerAcre: 18500000,
    year: 2025,
    landType: 'Commercial',
    surveyNumber: 'Sy. 408/2B',
    notes:
      'Prime commercial frontage along Bellary Road with 60 ft blacktop access, municipal water connection, and clear 30-year EC. Surrounding plots transacted between 1.75L and 1.95L per cent in Q3.',
    createdAt: '2025-11-12T10:30:00.000Z',
  },
  {
    id: 'seed-2',
    lat: 15.8342,
    lng: 78.0448,
    clientName: 'HDFC Mortgage Panel',
    valuerName: 'S. Anitha Rao',
    location: 'Nandyal Checkpost, Kurnool, AP',
    ratePerCent: 122000,
    ratePerAcre: 12200000,
    year: 2024,
    landType: 'Residential',
    surveyNumber: 'Sy. 119/A1',
    notes:
      'Approved residential layout plot with 40 ft internal CC road, compound wall, and underground power lines. Located 650m from Nandyal highway junction with steady residential demand.',
    createdAt: '2024-08-19T14:15:00.000Z',
  },
  {
    id: 'seed-3',
    lat: 15.8195,
    lng: 78.0291,
    clientName: 'Union Bank Agri Desk',
    valuerName: 'K. Sudhakar Reddy',
    location: 'Kallur Mandal, Kurnool, AP',
    ratePerCent: 48000,
    ratePerAcre: 4800000,
    year: 2022,
    landType: 'Agricultural',
    surveyNumber: 'Sy. 74/3',
    notes:
      'Level red-loam agricultural parcel with active borewell and 3-phase agricultural power supply. Accessible via 20 ft gravel road; canal irrigation seasonal.',
    createdAt: '2022-05-04T09:20:00.000Z',
  },
  {
    id: 'seed-4',
    lat: 15.841,
    lng: 78.0215,
    clientName: 'ICICI Home Finance',
    valuerName: 'M. Praveen Kumar',
    location: 'Joharapuram Road, Kurnool, AP',
    ratePerCent: 96000,
    ratePerAcre: 9600000,
    year: 2023,
    landType: 'Open Plot / Layout',
    surveyNumber: 'Sy. 212/C',
    notes:
      'Corner residential-zone open plot near Joharapuram bridge. Clear marketable title, DTCP layout approval verified, zero flood inundation history.',
    createdAt: '2023-10-22T11:45:00.000Z',
  },
  {
    id: 'seed-5',
    lat: 15.809,
    lng: 78.059,
    clientName: 'Canara Bank SME Branch',
    valuerName: 'V. Lakshmi Narayana',
    location: 'Orvakal Industrial Corridor, AP',
    ratePerCent: 64000,
    ratePerAcre: 6400000,
    year: 2026,
    landType: 'Industrial',
    surveyNumber: 'Sy. 891/1A',
    notes:
      'Logistics and warehousing parcel 4.1 km from NH-40 bypass. High-tension transformer within 200m, flat terrain suitable for heavy vehicle bays.',
    createdAt: '2026-02-14T16:00:00.000Z',
  },
];

interface ValuationRow {
  id: string;
  client_name: string;
  valuer_name: string;
  location: string;
  rate_per_cent: number;
  year: number;
  land_type: string;
  survey_number: string;
  notes: string;
  lat: number;
  lng: number;
  category: string | null;
  custom_category_label: string | null;
  custom_category_color: string | null;
  value_unit?: string | null;
  site_value?: number | null;
  report_url: string | null;
  report_filename: string | null;
  created_at: string;
}

function mapRowToPin(row: ValuationRow): ValuationPin {
  const ratePerCent = Number(row.rate_per_cent);
  const cat =
    row.category === 'enquiry' || row.category === 'custom' ? row.category : 'direct';
  const unit: ValueUnit =
    row.value_unit === 'sqft' || row.value_unit === 'acre' ? row.value_unit : 'cent';
  return {
    id: row.id,
    lat: Number(row.lat),
    lng: Number(row.lng),
    clientName: row.client_name,
    valuerName: row.valuer_name || 'Unassigned Valuer',
    location: row.location,
    ratePerCent,
    ratePerAcre: Math.round(ratePerCent * 100),
    siteValue: row.site_value != null ? Number(row.site_value) : undefined,
    valueUnit: row.value_unit ? unit : undefined,
    year: row.year,
    landType: row.land_type as LandType,
    surveyNumber: row.survey_number,
    notes: row.notes ?? '',
    category: cat,
    customCategoryLabel: row.custom_category_label ?? undefined,
    customCategoryColor: row.custom_category_color ?? undefined,
    reportUrl: row.report_url ?? undefined,
    reportFilename: row.report_filename ?? undefined,
    createdAt: row.created_at,
  };
}

let lastStoreNotice: string | null = null;

export function getStoreNotice(): string | null {
  return lastStoreNotice;
}

class SupabaseValuationRepository implements ValuationRepository {
  private async hasActiveSession(): Promise<boolean> {
    if (!supabase) return false;
    try {
      const { data } = await supabase.auth.getSession();
      return Boolean(data.session);
    } catch {
      return false;
    }
  }

  async listPins(): Promise<ValuationPin[]> {
    if (!supabase) return localFallbackRepo.listPins();

    const hasSession = await this.hasActiveSession();
    if (!hasSession) {
      lastStoreNotice =
        'Using local demo storage. Sign in with a Supabase account to sync pins to the cloud.';
      return localFallbackRepo.listPins();
    }

    const { data, error } = await supabase
      .from('valuations')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase listPins failed:', error.message);
      lastStoreNotice = `Cloud sync unavailable (${error.message}). Showing local demo pins.`;
      return localFallbackRepo.listPins();
    }

    lastStoreNotice = null;
    return (data as ValuationRow[]).map(mapRowToPin).map(attachUnitMeta);
  }

  async searchPinsByLocation(query: string): Promise<ValuationPin[]> {
    const trimmed = query.trim();
    if (!trimmed) return this.listPins();
    if (!supabase) return localFallbackRepo.searchPinsByLocation(trimmed);

    const hasSession = await this.hasActiveSession();
    if (!hasSession) {
      return localFallbackRepo.searchPinsByLocation(trimmed);
    }

    const { data, error } = await supabase
      .from('valuations')
      .select('*')
      .ilike('location', `%${trimmed}%`)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase searchPinsByLocation failed:', error.message);
      return localFallbackRepo.searchPinsByLocation(trimmed);
    }

    return (data as ValuationRow[]).map(mapRowToPin);
  }

  async createPin(input: CreatePinInput): Promise<ValuationPin> {
    if (!supabase) return localFallbackRepo.createPin(input);

    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData.session;
    if (!session) {
      lastStoreNotice =
        'Saved to local demo storage. Sign in with a Supabase account to save to cloud.';
      return localFallbackRepo.createPin(input);
    }

    const basePayload = {
      user_id: session.user.id,
      client_name: input.clientName,
      valuer_name: input.valuerName,
      location: input.location,
      rate_per_cent: input.ratePerCent,
      year: input.year,
      land_type: input.landType,
      survey_number: input.surveyNumber,
      notes: input.notes,
      lat: input.lat,
      lng: input.lng,
      category: input.category ?? 'direct',
      custom_category_label: input.customCategoryLabel ?? null,
      custom_category_color: input.customCategoryColor ?? null,
      report_url: input.reportUrl ?? null,
      report_filename: input.reportFilename ?? null,
    };

    let { data, error } = await supabase
      .from('valuations')
      .insert({
        ...basePayload,
        value_unit: input.valueUnit ?? 'cent',
        site_value: input.siteValue ?? input.ratePerCent,
      })
      .select()
      .single();

    if (error && /value_unit|site_value|schema cache/i.test(error.message)) {
      const retry = await supabase
        .from('valuations')
        .insert(basePayload)
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      const msg = error?.message ?? 'Failed to insert valuation pin into Supabase.';
      console.error('Supabase createPin failed:', msg);
      throw new Error(msg);
    }

    lastStoreNotice = null;
    const created = mapRowToPin(data as ValuationRow);
    saveUnitMeta(created.id, input.siteValue, input.valueUnit);
    return { ...created, siteValue: input.siteValue, valueUnit: input.valueUnit };
  }

  async updatePin(id: string, updates: UpdatePinInput): Promise<ValuationPin> {
    if (!supabase) return localFallbackRepo.updatePin(id, updates);

    const hasSession = await this.hasActiveSession();
    if (!hasSession || id.startsWith('seed-') || id.startsWith('pin-')) {
      lastStoreNotice =
        'Updated in local demo storage. Sign in with a Supabase account to sync cloud pins.';
      return localFallbackRepo.updatePin(id, updates);
    }

    const payload: Record<string, unknown> = {};
    if (updates.clientName !== undefined) payload.client_name = updates.clientName;
    if (updates.valuerName !== undefined) payload.valuer_name = updates.valuerName;
    if (updates.location !== undefined) payload.location = updates.location;
    if (updates.ratePerCent !== undefined) payload.rate_per_cent = updates.ratePerCent;
    if (updates.year !== undefined) payload.year = updates.year;
    if (updates.landType !== undefined) payload.land_type = updates.landType;
    if (updates.surveyNumber !== undefined) payload.survey_number = updates.surveyNumber;
    if (updates.notes !== undefined) payload.notes = updates.notes;
    if (updates.lat !== undefined) payload.lat = updates.lat;
    if (updates.lng !== undefined) payload.lng = updates.lng;
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.customCategoryLabel !== undefined)
      payload.custom_category_label = updates.customCategoryLabel;
    if (updates.customCategoryColor !== undefined)
      payload.custom_category_color = updates.customCategoryColor;
    if (updates.reportUrl !== undefined) payload.report_url = updates.reportUrl;
    if (updates.reportFilename !== undefined) payload.report_filename = updates.reportFilename;

    const unitPayload = {
      ...payload,
      ...(updates.valueUnit !== undefined ? { value_unit: updates.valueUnit } : {}),
      ...(updates.siteValue !== undefined ? { site_value: updates.siteValue } : {}),
    };

    let { data, error } = await supabase
      .from('valuations')
      .update(unitPayload)
      .eq('id', id)
      .select()
      .single();

    if (error && /value_unit|site_value|schema cache/i.test(error.message)) {
      const retry = await supabase
        .from('valuations')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      console.error('Supabase updatePin failed:', error?.message);
      lastStoreNotice = `Cloud update failed (${error?.message ?? 'unknown error'}).`;
      throw new Error(error?.message ?? 'Failed to update valuation pin');
    }

    lastStoreNotice = null;
    const updated = mapRowToPin(data as ValuationRow);
    saveUnitMeta(updated.id, updates.siteValue, updates.valueUnit);
    return attachUnitMeta({
      ...updated,
      ...(updates.siteValue !== undefined ? { siteValue: updates.siteValue } : {}),
      ...(updates.valueUnit !== undefined ? { valueUnit: updates.valueUnit } : {}),
    });
  }

  async deletePin(id: string): Promise<void> {
    if (!supabase) {
      await localFallbackRepo.deletePin(id);
      return;
    }

    const hasSession = await this.hasActiveSession();
    if (!hasSession || id.startsWith('seed-') || id.startsWith('pin-')) {
      await localFallbackRepo.deletePin(id);
      return;
    }

    const { error } = await supabase.from('valuations').delete().eq('id', id);
    if (error) {
      console.error('Supabase deletePin failed:', error.message);
      lastStoreNotice = `Cloud delete failed (${error.message}).`;
    }
  }

  async uploadReportFile(file: File): Promise<UploadedReportResult | null> {
    if (!supabase) return localFallbackRepo.uploadReportFile(file);

    const hasSession = await this.hasActiveSession();
    if (!hasSession) {
      return localFallbackRepo.uploadReportFile(file);
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${Date.now()}-${safeName}`;

    const { error } = await supabase.storage.from('reports').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });

    if (error) {
      console.error('Supabase uploadReportFile failed:', error.message);
      lastStoreNotice = `Cloud upload failed (${error.message}). Attached locally.`;
      return localFallbackRepo.uploadReportFile(file);
    }

    const { data: signedData } = await supabase.storage
      .from('reports')
      .createSignedUrl(path, 60 * 60 * 24 * 365);

    if (signedData?.signedUrl) {
      return {
        reportUrl: signedData.signedUrl,
        reportFilename: file.name,
      };
    }

    const { data: urlData } = supabase.storage.from('reports').getPublicUrl(path);
    return {
      reportUrl: urlData.publicUrl,
      reportFilename: file.name,
    };
  }
}

/**
 * LocalStorage-backed fallback repository when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 * are not configured, so local testing works out of the box.
 */
class LocalValuationRepository implements ValuationRepository {
  private readStorage(): ValuationPin[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PINS));
        return SEED_PINS;
      }
      const parsed = JSON.parse(raw) as ValuationPin[];
      if (!Array.isArray(parsed)) return SEED_PINS;

      const seedMap = new Map(SEED_PINS.map((s) => [s.id, s.valuerName]));
      return parsed.map((p) => ({
        ...p,
        valuerName: p.valuerName || seedMap.get(p.id) || 'Unassigned Valuer',
      }));
    } catch {
      return SEED_PINS;
    }
  }

  private writeStorage(pins: ValuationPin[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pins));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }

  async listPins(): Promise<ValuationPin[]> {
    return this.readStorage();
  }

  async searchPinsByLocation(query: string): Promise<ValuationPin[]> {
    const q = query.trim().toLowerCase();
    const all = this.readStorage();
    if (!q) return all;
    return all.filter((p) => p.location.toLowerCase().includes(q));
  }

  async createPin(input: CreatePinInput): Promise<ValuationPin> {
    const current = this.readStorage();
    const created: ValuationPin = {
      ...input,
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    const next = [created, ...current];
    this.writeStorage(next);
    return created;
  }

  async updatePin(id: string, updates: UpdatePinInput): Promise<ValuationPin> {
    const current = this.readStorage();
    let updatedPin: ValuationPin | null = null;
    const next = current.map((p) => {
      if (p.id !== id) return p;
      const ratePerCent = updates.ratePerCent ?? p.ratePerCent;
      const ratePerAcre =
        updates.ratePerAcre ??
        (updates.ratePerCent !== undefined ? Math.round(ratePerCent * 100) : p.ratePerAcre);
      updatedPin = {
        ...p,
        ...updates,
        ratePerCent,
        ratePerAcre,
      };
      return updatedPin;
    });

    if (!updatedPin) {
      throw new Error(`Valuation pin "${id}" not found`);
    }
    this.writeStorage(next);
    return updatedPin;
  }

  async deletePin(id: string): Promise<void> {
    const current = this.readStorage();
    this.writeStorage(current.filter((p) => p.id !== id));
  }

  async uploadReportFile(file: File): Promise<UploadedReportResult | null> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve({
            reportUrl: reader.result,
            reportFilename: file.name,
          });
        } else {
          resolve(null);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }
}

const localFallbackRepo = new LocalValuationRepository();

export const valuationRepo: ValuationRepository = supabase
  ? new SupabaseValuationRepository()
  : localFallbackRepo;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getPinDisplayRate(pin: ValuationPin): {
  value: number;
  unitLabel: string;
  compact: string;
} {
  const unit: ValueUnit = pin.valueUnit ?? 'cent';
  let value = pin.ratePerCent;
  let unitLabel = 'cent';

  if (unit === 'sqft') {
    value = pin.siteValue ?? Math.round(pin.ratePerCent / 435.6);
    unitLabel = 'sqft';
  } else if (unit === 'acre') {
    value = pin.siteValue ?? pin.ratePerAcre;
    unitLabel = 'acre';
  }

  let compact: string;
  if (value >= 10000000) {
    const cr = value / 10000000;
    compact = `₹${Number.isInteger(cr) ? cr : cr.toFixed(2)}Cr/${unitLabel}`;
  } else if (value >= 100000) {
    const lakhs = value / 100000;
    compact = `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L/${unitLabel}`;
  } else if (value >= 1000) {
    const k = value / 1000;
    compact = `₹${Number.isInteger(k) ? k : k.toFixed(1)}K/${unitLabel}`;
  } else {
    compact = `₹${value}/${unitLabel}`;
  }

  return { value, unitLabel, compact };
}

export function exportPinsToCsv(pins: ValuationPin[]): void {
  const headers = [
    'Client Name',
    'Valuer Name',
    'Location',
    'Latitude',
    'Longitude',
    'Rate Per Cent (INR)',
    'Rate Per Acre (INR)',
    'Year',
    'Land Type',
    'Survey Number',
    'Report Filename',
    'Notes',
  ];
  const escape = (val: string | number) =>
    `"${String(val).replace(/"/g, '""')}"`;

  const rows = pins.map((p) =>
    [
      escape(p.clientName),
      escape(p.valuerName),
      escape(p.location),
      p.lat.toFixed(6),
      p.lng.toFixed(6),
      p.ratePerCent,
      p.ratePerAcre,
      p.year,
      escape(p.landType),
      escape(p.surveyNumber),
      escape(p.reportFilename ?? ''),
      escape(p.notes),
    ].join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `geovaluer-pins-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
