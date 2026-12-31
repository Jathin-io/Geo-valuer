export interface ParsedCoords {
  lat: number;
  lng: number;
  source: 'coordinates' | 'google-maps';
}

/**
 * Parses raw coordinates ("15.8281, 78.0373") or common Google Maps URLs:
 * - https://www.google.com/maps/@15.8281,78.0373,16z
 * - https://www.google.com/maps/place/.../@15.8281,78.0373,15z
 * - https://maps.google.com/?q=15.8281,78.0373
 * - ...!3d15.8281!4d78.0373...
 */
export function parseLocationInput(raw: string): ParsedCoords | null {
  const input = raw.trim();
  if (!input) return null;

  // 1. Google Maps !3d<lat>!4d<lng> pattern
  const bangMatch = input.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: 'google-maps' };
    }
  }

  // 2. Google Maps @lat,lng pattern
  const atMatch = input.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: 'google-maps' };
    }
  }

  // 3. Query param ?q=lat,lng or &ll=lat,lng
  const queryMatch = input.match(/[?&](?:q|ll|center)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (queryMatch) {
    const lat = Number(queryMatch[1]);
    const lng = Number(queryMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: 'google-maps' };
    }
  }

  // 4. Plain "lat, lng" or "lat lng"
  const plainMatch = input.match(/^(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)$/);
  if (plainMatch) {
    const lat = Number(plainMatch[1]);
    const lng = Number(plainMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng, source: 'coordinates' };
    }
  }

  return null;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Computes great-circle distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
