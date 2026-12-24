// Calls the API with a timeout. Throws a readable error when the answer is not JSON.
export async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { ...options, signal: controller.signal });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('unexpected server response');
    }

    const body = await response.json();
    if (!response.ok) {
      throw new Error(body.error || 'request failed');
    }
    return body;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('request timed out');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
