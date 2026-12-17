export const ActivityActions = Object.freeze({
  AUTH_REGISTERED: 'auth.registered',
  AUTH_LOGGED_IN: 'auth.logged_in',
  SERVICE_CREATED: 'service.created',
  SERVICE_UPDATED: 'service.updated',
  SERVICE_ARCHIVED: 'service.archived',
  SERVICE_DELETED: 'service.deleted',
  RELEASE_CREATED: 'release.created',
  RELEASE_UPDATED: 'release.updated',
  RELEASE_CHECKLIST_UPDATED: 'release.checklist_updated',
  RELEASE_EVALUATED: 'release.evaluated',
  RELEASE_STATUS_CHANGED: 'release.status_changed',
  RELEASE_DEPLOYED: 'release.deployed',
  INCIDENT_CREATED: 'incident.created',
  INCIDENT_UPDATED: 'incident.updated',
  INCIDENT_ASSIGNED: 'incident.assigned',
  INCIDENT_STATUS_CHANGED: 'incident.status_changed',
  INCIDENT_NOTE_ADDED: 'incident.note_added',
  INCIDENT_RESOLVED: 'incident.resolved',
  INCIDENT_CLOSED: 'incident.closed',
});

export const ActivityEntityTypes = Object.freeze({
  USER: 'user',
  SERVICE: 'service',
  RELEASE: 'release',
  INCIDENT: 'incident',
});

export const ActivityActionEntityTypes = Object.freeze({
  [ActivityActions.AUTH_REGISTERED]: ActivityEntityTypes.USER,
  [ActivityActions.AUTH_LOGGED_IN]: ActivityEntityTypes.USER,
  [ActivityActions.SERVICE_CREATED]: ActivityEntityTypes.SERVICE,
  [ActivityActions.SERVICE_UPDATED]: ActivityEntityTypes.SERVICE,
  [ActivityActions.SERVICE_ARCHIVED]: ActivityEntityTypes.SERVICE,
  [ActivityActions.SERVICE_DELETED]: ActivityEntityTypes.SERVICE,
  [ActivityActions.RELEASE_CREATED]: ActivityEntityTypes.RELEASE,
  [ActivityActions.RELEASE_UPDATED]: ActivityEntityTypes.RELEASE,
  [ActivityActions.RELEASE_CHECKLIST_UPDATED]: ActivityEntityTypes.RELEASE,
  [ActivityActions.RELEASE_EVALUATED]: ActivityEntityTypes.RELEASE,
  [ActivityActions.RELEASE_STATUS_CHANGED]: ActivityEntityTypes.RELEASE,
  [ActivityActions.RELEASE_DEPLOYED]: ActivityEntityTypes.RELEASE,
  [ActivityActions.INCIDENT_CREATED]: ActivityEntityTypes.INCIDENT,
  [ActivityActions.INCIDENT_UPDATED]: ActivityEntityTypes.INCIDENT,
  [ActivityActions.INCIDENT_ASSIGNED]: ActivityEntityTypes.INCIDENT,
  [ActivityActions.INCIDENT_STATUS_CHANGED]: ActivityEntityTypes.INCIDENT,
  [ActivityActions.INCIDENT_NOTE_ADDED]: ActivityEntityTypes.INCIDENT,
  [ActivityActions.INCIDENT_RESOLVED]: ActivityEntityTypes.INCIDENT,
  [ActivityActions.INCIDENT_CLOSED]: ActivityEntityTypes.INCIDENT,
});

export const activityActionValues = Object.freeze(Object.values(ActivityActions));
export const activityEntityTypeValues = Object.freeze(Object.values(ActivityEntityTypes));
