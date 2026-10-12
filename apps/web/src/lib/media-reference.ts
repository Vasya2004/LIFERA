export function mediaPath(value: unknown) {
  if (typeof value !== "string" || !value) return null;
  if (value.startsWith("media:")) {
    const path = value.slice("media:".length);
    return path || null;
  }

  const marker = "/storage/v1/object/";
  const markerIndex = value.indexOf(marker);
  if (markerIndex === -1) return null;

  const rest = value.slice(markerIndex + marker.length);
  const match = rest.match(/^(?:public|sign)\/media\/([^?]+)/);
  if (!match) return null;

  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

export function toStoredMediaReference(value: unknown) {
  const path = mediaPath(value);
  return path ? `media:${path}` : value;
}
