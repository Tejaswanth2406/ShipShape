import { apiClient } from './apiClient'

export const activityApi = {
  list(params = {}) {
    return apiClient.get('/activity', { params }).then(({ data }) => data.data)
  },
  get(id) {
    return apiClient.get(`/activity/${id}`).then(({ data }) => data.data.activity)
  },
}
