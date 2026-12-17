import { apiClient } from './apiClient'

export const incidentApi = {
  list(params = {}) {
    return apiClient.get('/incidents', { params }).then(({ data }) => data.data)
  },
  get(id) {
    return apiClient.get(`/incidents/${id}`).then(({ data }) => data.data.incident)
  },
  create(payload) {
    return apiClient.post('/incidents', payload).then(({ data }) => data.data.incident)
  },
  update(id, payload) {
    return apiClient.patch(`/incidents/${id}`, payload).then(({ data }) => data.data.incident)
  },
  assign(id, assignedTo) {
    return apiClient.patch(`/incidents/${id}/assign`, { assignedTo }).then(({ data }) => data.data.incident)
  },
  transition(id, status, note) {
    return apiClient.post(`/incidents/${id}/transition`, { status, ...(note ? { note } : {}) })
      .then(({ data }) => data.data.incident)
  },
  addNote(id, content) {
    return apiClient.post(`/incidents/${id}/notes`, { content }).then(({ data }) => data.data.incident)
  },
  resolve(id, resolution) {
    return apiClient.post(`/incidents/${id}/resolve`, { resolution }).then(({ data }) => data.data.incident)
  },
  close(id, note) {
    return apiClient.post(`/incidents/${id}/close`, note ? { note } : {}).then(({ data }) => data.data.incident)
  },
}
