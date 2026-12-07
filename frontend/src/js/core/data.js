// Cached JSON fetch helper
const cache = new Map();

export async function loadJson(path) {
  if (cache.has(path)) {
    return cache.get(path);
  }
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path} (HTTP ${response.status})`);
  }
  const data = await response.json();
  cache.set(path, data);
  return data;
}
