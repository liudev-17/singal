import axios from 'axios'
import { getToken } from './auth'

interface BackendResponse<T> {
  code: number
  message: string
  data: T
}

const request = axios.create({
  // Dev mode uses Vite proxy with empty baseURL.
  // Electron packaged mode (file://) cannot use Vite proxy, so fallback to backend host directly.
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    (typeof window !== 'undefined' && window.location.protocol === 'file:'
      ? 'http://127.0.0.1:8080'
      : ''),
  timeout: 10000,
})

request.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  console.debug('[renderer][http] request', {
    method: config.method,
    url: config.url,
    hasToken: Boolean(token),
    params: config.params,
  })
  return config
})

request.interceptors.response.use(
  (response) => {
    console.debug('[renderer][http] response', {
      url: response.config.url,
      status: response.status,
    })
    const payload = response.data as BackendResponse<unknown>
    if (payload && typeof payload.code === 'number') {
      if (payload.code === 0) {
        return payload.data
      }
      return Promise.reject(new Error(payload.message || 'backend error'))
    }
    return response.data
  },
  (error) => {
    console.error('[renderer][http] response error', {
      url: error?.config?.url,
      status: error?.response?.status,
      message: error?.message,
      backendMessage: error?.response?.data?.message,
    })
    return Promise.reject(error)
  },
)

export default request
