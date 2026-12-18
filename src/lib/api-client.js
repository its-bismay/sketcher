export async function api(path, { method = 'GET', data, ...options } = {}) {
  const response = await fetch(path, {
    method, cache: 'no-store', ...options,
    ...(data !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {}),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || 'Request failed. Please try again.');
  return result;
}
