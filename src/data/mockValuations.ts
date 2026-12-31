export interface ComparableSale {
  id: string;
  address: string;
  distance: string;
  date: string;
  areaSqm: number;
  pricePerSqm: number;
  similarity: number;
}

export interface ParcelRecord {
  id: string;
  code: string;
  title: string;
  location: string;
  coordinates: string;
  zoning: string;
  areaSqm: number;
  estimatedValue: string;
  ratePerSqm: string;
  confidence: number;
  floodRisk: string;
  slope: string;
  roadFrontage: string;
  polygonPoints: string;
  centerPin: { x: number; y: number };
  compPins: { x: number; y: number; label: string }[];
  comparables: ComparableSale[];
}

export const PARCEL_RECORDS: ParcelRecord[] = [
  {
    id: 'parcel-408b',
    code: 'PARCEL #408-B',
    title: 'Commercial Mixed-Use',
    location: '142 Meridian Corridor, Metro North',
    coordinates: '51.5142° N, 0.0931° W',
    zoning: 'C-3 Urban Core (FAR 4.5)',
    areaSqm: 2840,
    estimatedValue: '$6,872,800',
    ratePerSqm: '$2,420 / sqm',
    confidence: 98.4,
    floodRisk: 'Zone X (Minimal)',
    slope: '1.2% Grade',
    roadFrontage: '64.5m Dual Arterial',
    polygonPoints: '185,95 315,78 345,175 235,215 162,165',
    centerPin: { x: 252, y: 145 },
    compPins: [
      { x: 112, y: 82, label: 'C1' },
      { x: 378, y: 118, label: 'C2' },
      { x: 292, y: 248, label: 'C3' },
    ],
    comparables: [
      {
        id: 'C1',
        address: '88 Bishopsgate West',
        distance: '0.42 km',
        date: '14 Nov 2026',
        areaSqm: 2610,
        pricePerSqm: 2390,
        similarity: 96,
      },
      {
        id: 'C2',
        address: '210 Foundry Ave',
        distance: '0.68 km',
        date: '03 Oct 2026',
        areaSqm: 3120,
        pricePerSqm: 2465,
        similarity: 94,
      },
      {
        id: 'C3',
        address: '19 Clerkenwell Sq',
        distance: '0.91 km',
        date: '21 Sep 2026',
        areaSqm: 2450,
        pricePerSqm: 2380,
        similarity: 91,
      },
    ],
  },
  {
    id: 'parcel-112a',
    code: 'PARCEL #112-A',
    title: 'Suburban Residential Infill',
    location: '27 Oakridge Terrace, Westbourne',
    coordinates: '51.5218° N, 0.1944° W',
    zoning: 'R-2 Low-Density Residential',
    areaSqm: 1450,
    estimatedValue: '$1,986,500',
    ratePerSqm: '$1,370 / sqm',
    confidence: 96.9,
    floodRisk: 'Zone X (Minimal)',
    slope: '2.8% Gentle',
    roadFrontage: '31.0m Cul-de-sac',
    polygonPoints: '198,84 322,102 308,205 178,195 168,128',
    centerPin: { x: 246, y: 146 },
    compPins: [
      { x: 118, y: 155, label: 'C1' },
      { x: 368, y: 84, label: 'C2' },
      { x: 225, y: 245, label: 'C3' },
    ],
    comparables: [
      {
        id: 'C1',
        address: '14 Oakridge Terrace',
        distance: '0.18 km',
        date: '02 Dec 2026',
        areaSqm: 1390,
        pricePerSqm: 1355,
        similarity: 98,
      },
      {
        id: 'C2',
        address: '62 Elmwood Rise',
        distance: '0.54 km',
        date: '19 Oct 2026',
        areaSqm: 1580,
        pricePerSqm: 1390,
        similarity: 93,
      },
      {
        id: 'C3',
        address: '9 Laurel Mews',
        distance: '0.77 km',
        date: '29 Aug 2026',
        areaSqm: 1410,
        pricePerSqm: 1345,
        similarity: 90,
      },
    ],
  },
  {
    id: 'parcel-891c',
    code: 'PARCEL #891-C',
    title: 'Industrial Logistics Hub',
    location: 'Lot 9 Harbor Freightway, East Dock',
    coordinates: '51.5034° N, 0.0185° E',
    zoning: 'M-2 Heavy Logistics & Freight',
    areaSqm: 8920,
    estimatedValue: '$10,168,800',
    ratePerSqm: '$1,140 / sqm',
    confidence: 97.6,
    floodRisk: 'Zone AE (Protected)',
    slope: '0.4% Level',
    roadFrontage: '118.0m Highway Access',
    polygonPoints: '145,88 340,72 365,188 188,218 135,152',
    centerPin: { x: 250, y: 146 },
    compPins: [
      { x: 98, y: 105, label: 'C1' },
      { x: 392, y: 158, label: 'C2' },
      { x: 265, y: 248, label: 'C3' },
    ],
    comparables: [
      {
        id: 'C1',
        address: 'Lot 4 Thames Wharf',
        distance: '0.85 km',
        date: '11 Nov 2026',
        areaSqm: 8400,
        pricePerSqm: 1125,
        similarity: 95,
      },
      {
        id: 'C2',
        address: '302 Silvertown Way',
        distance: '1.12 km',
        date: '24 Oct 2026',
        areaSqm: 9350,
        pricePerSqm: 1160,
        similarity: 92,
      },
      {
        id: 'C3',
        address: '18 Creekside Depot',
        distance: '1.45 km',
        date: '07 Sep 2026',
        areaSqm: 8700,
        pricePerSqm: 1130,
        similarity: 89,
      },
    ],
  },
];
