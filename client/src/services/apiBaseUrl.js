const invalidApiBaseUrlMessage = 'VITE_API_BASE_URL must be an absolute HTTP(S) URL ending in /api/v1 without credentials, query, or fragment'

export function validateApiBaseUrl(value, { requireHttps = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('VITE_API_BASE_URL must be set for production builds')
  }

  const configuredUrl = value.trim()
  let url
  try {
    url = new URL(configuredUrl)
  } catch {
    throw new Error(invalidApiBaseUrlMessage)
  }

  if (!['http:', 'https:'].includes(url.protocol)
    || (requireHttps && url.protocol !== 'https:')
    || !url.hostname
    || url.pathname !== '/api/v1'
    || url.search
    || url.hash
    || url.username
    || url.password) {
    throw new Error(invalidApiBaseUrlMessage)
  }

  return configuredUrl
}
