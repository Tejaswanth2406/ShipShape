import { apiClient } from './apiClient'

export const releaseApi = {
  list(params = {}) {
    return apiClient.get('/releases', { params }).then(({ data }) => data.data)
  },
  get(id) {
    return apiClient.get(`/releases/${id}`).then(({ data }) => data.data.release)
  },
  create(payload) {
    return apiClient.post('/releases', payload).then(({ data }) => data.data.release)
  },
  update(id, payload) {
    return apiClient.patch(`/releases/${id}`, payload).then(({ data }) => data.data.release)
  },
  addChecklistItem(id, payload) {
    return apiClient.post(`/releases/${id}/checklist`, payload).then(({ data }) => data.data.release)
  },
  updateChecklistItem(id, itemId, payload) {
    return apiClient.patch(`/releases/${id}/checklist/${itemId}`, payload).then(({ data }) => data.data.release)
  },
  removeChecklistItem(id, itemId) {
    return apiClient.delete(`/releases/${id}/checklist/${itemId}`).then(({ data }) => data.data.release)
  },
  addBlocker(id, payload) {
    return apiClient.post(`/releases/${id}/blockers`, payload).then(({ data }) => data.data.release)
  },
  resolveBlocker(id, blockerId) {
    return apiClient.patch(`/releases/${id}/blockers/${blockerId}/resolve`, {}).then(({ data }) => data.data.release)
  },
  evaluate(id) {
    return apiClient.post(`/releases/${id}/evaluate`, {}).then(({ data }) => data.data.release)
  },
  transition(id, status) {
    return apiClient.post(`/releases/${id}/transition`, { status }).then(({ data }) => data.data.release)
  },
}
