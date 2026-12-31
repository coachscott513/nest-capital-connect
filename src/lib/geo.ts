const R_MILES = 3958.7613;
const rad = (d: number) => (d * Math.PI) / 180;
/** Great-circle distance in miles. */
export function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_MILES * Math.asin(Math.sqrt(h));
}
export const validCoordinate = (lat: unknown, lng: unknown) =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
/** Items inside the radius, nearest first; rows without valid coordinates are dropped, never guessed. */
export function withinRadius<T extends { latitude: unknown; longitude: unknown }>(items: T[], center: { lat: number; lng: number }, miles = 3) {
  return items
    .map(item => ({ item, lat: Number(item.latitude), lng: Number(item.longitude) }))
    .filter(x => item_ok(x.item) && validCoordinate(x.lat, x.lng))
    .map(x => ({ ...x.item, distance: milesBetween(center, { lat: x.lat, lng: x.lng }) }))
    .filter(x => x.distance <= miles)
    .sort((a, b) => a.distance - b.distance);
}
const item_ok = (item: { latitude: unknown; longitude: unknown }) => item.latitude !== null && item.longitude !== null && item.latitude !== '' && item.longitude !== '';
