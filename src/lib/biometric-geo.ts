export const SCHOOL_CAMPUS_COORDS = {
  name: "Merlin International School Campus",
  latitude: 17.4326,
  longitude: 78.4071,
  radiusMeters: 40,
} as const;

export const DEFAULT_CHECKIN_TIME = "09:30 AM";
export const DEFAULT_CHECKOUT_TIME = "04:30 PM";

export function computeDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const earthRadiusMeters = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusMeters * c);
}

export function verifyCampusGeofence(
  latitude: number,
  longitude: number,
  campus: { latitude: number; longitude: number; radiusMeters: number } = SCHOOL_CAMPUS_COORDS,
): { withinFence: boolean; distanceMeters: number; radiusMeters: number } {
  const distanceMeters = computeDistanceMeters(
    latitude,
    longitude,
    campus.latitude,
    campus.longitude,
  );
  return {
    withinFence: distanceMeters <= campus.radiusMeters,
    distanceMeters,
    radiusMeters: campus.radiusMeters,
  };
}

export function makeVerificationPhotoSvgDataUrl(label: string, accent = "#1d4ed8"): string {
  const safe = label.replace(/[<>&"']/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90" viewBox="0 0 120 90"><rect width="120" height="90" rx="10" fill="${accent}"/><circle cx="60" cy="34" r="16" fill="#ffffff" opacity="0.9"/><path d="M32 76c0-15 12-24 28-24s28 9 28 24" fill="#ffffff" opacity="0.85"/><rect x="6" y="6" width="108" height="16" rx="4" fill="#000000" opacity="0.35"/><text x="60" y="17" font-family="sans-serif" font-size="8" font-weight="bold" fill="#ffffff" text-anchor="middle">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
