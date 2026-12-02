export async function apiRequest(path, { method = 'GET', body } = {}) {
  let response
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body ? { Accept: 'application/json', 'Content-Type': 'application/json' } : { Accept: 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Unable to connect to SpendWise. Check that the backend is running and try again.')
  }

  let data = {}
  try { data = await response.json() } catch { /* The response may not contain JSON. */ }
  if (!response.ok) {
    const error = new Error(data.error || 'The request could not be completed. Please try again.')
    error.status = response.status
    throw error
  }
  return data
}

export function apiGet(path) {
  return apiRequest(path)
}
