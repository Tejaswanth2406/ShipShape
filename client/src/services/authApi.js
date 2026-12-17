import { apiClient } from './apiClient'

export const authApi = {
  register(account) {
    return apiClient.post('/auth/register', account).then(({ data }) => data.data)
  },
  login(credentials) {
    return apiClient.post('/auth/login', credentials).then(({ data }) => data.data)
  },
  me() {
    return apiClient.get('/auth/me').then(({ data }) => data.data.user)
  },
  logout() {
    return apiClient.post('/auth/logout')
  },
}
