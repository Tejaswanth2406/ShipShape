import { apiClient } from './apiClient'

export const serviceApi = {
  list(params = {}) {
    return apiClient.get('/services', { params }).then(({ data }) => data.data)
  },
  get(id) {
    return apiClient.get(`/services/${id}`).then(({ data }) => data.data.service)
  },
  create(payload) {
    return apiClient.post('/services', payload).then(({ data }) => data.data.service)
  },
  update(id, payload) {
    return apiClient.patch(`/services/${id}`, payload).then(({ data }) => data.data.service)
  },
  archive(id) {
    return apiClient.delete(`/services/${id}`).then(({ data }) => data.data.service)
  },
}
