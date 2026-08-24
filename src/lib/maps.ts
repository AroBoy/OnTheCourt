export function createGoogleMapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function resolveMapsUrl(location: string, locationUrl?: string | null) {
  return locationUrl || createGoogleMapsUrl(location);
}
