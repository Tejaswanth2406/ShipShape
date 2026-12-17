import axios from 'axios'
import { validateApiBaseUrl } from './apiBaseUrl'

const TOKEN_KEY = 'shipshape.accessToken'
const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL
  || (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : undefined)

const apiBaseUrl = validateApiBaseUrl(configuredApiBaseUrl, {
  requireHttps: import.meta.env.PROD,
})

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
})

let unauthorizedHandler

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export function storeToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY)
}

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error.config?.url?.endsWith('/auth/login')
    if (error.response?.status === 401 && !isLoginRequest && getStoredToken()) {
      clearStoredToken()
      unauthorizedHandler?.()
    }
    return Promise.reject(error)
  },
)

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error.response?.data?.message || error.message || fallback
}
