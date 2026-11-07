import {
  graphql, formatMutation, formatPageQueryWithCount, graphqlWithVariables, baseApiUrl,
  decodeId,
} from '@openimis/fe-core';
import { CLEAR, ERROR, REQUEST, SUCCESS } from './utils/action-type';
import { ACTION_TYPE } from './reducer';
import { toISO, toDate } from './utils/dates';

const ACTIVITY_LIST_PROJECTION = () => [
  'id', 'code', 'title', 'status', 'activityType', 'startDatetime', 'endDatetime',
  'venue', 'virtualPlatform', 'plannedAudienceCount', 'actualAudienceCount',
  'eventType', 'mediaHousesInvited', 'mediaHousesReported', 'objectiveSummary', 'targetAudience', 'description',
  'participantCount', 'coverageCount', 'audienceCount',
  'category { id code name }', 'location { id code name }',
  'dateCreated', 'dateUpdated', 'userCreated { username }', 'userUpdated { username }', 'version',
];

const ACTIVITY_CHANNEL_PROJECTION = () => [
  'id', 'target', 'dispatchStatus', 'sentAt', 'channel { id code name channelType }', 'activity { id }',
];
const OBJECTIVE_PROJECTION = () => ['id', 'description', 'indicator', 'unit', 'targetValue', 'achievedValue'];
const AUDIENCE_PROJECTION = () => ['id', 'plannedCount', 'actualCount', 'notes', 'stakeholderType { id code name level }'];
const ASSIGNMENT_PROJECTION = () => ['id', 'role', 'status', 'notes', 'staffUser { id username otherNames lastName }'];
const ATTACHMENT_PROJECTION = () => ['id', 'fileName', 'fileType', 'description', 'fileUrl', 'dateCreated', 'userCreated { username }'];
const FEEDBACK_PROJECTION = () => ['id', 'source', 'respondent', 'rating', 'comment', 'channel { id name }'];
const TEMPLATE_PROJECTION = () => ['id', 'code', 'name', 'channelType', 'subject', 'body', 'isActive'];
const LIBRARY_PROJECTION = () => ['id', 'code', 'name', 'assetType', 'fileName', 'fileType', 'fileUrl', 'description', 'isActive'];
const PARTICIPANT_PROJECTION = () => [
  'id', 'fullName', 'gender', 'organization', 'title', 'phone', 'email',
  'attendanceStatus', 'notes',
  'stakeholderType { id code name level }', 'location { id code name }',
  'individual { id firstName lastName }', 'activity { id }',
];
const ACTIVITY_MEDIA_HOUSE_PROJECTION = () => [
  'id', 'invited', 'attended', 'reported', 'coverageDate', 'coverageType', 'coverageUrl',
  'coverageReference', 'coverageQuality', 'notes',
  'mediaHouse { id code name category { id name medium scope } }', 'activity { id }',
  'journalist { id code firstName lastName isFreelance }',
];
const MEDIA_HOUSE_PROJECTION = () => [
  'id', 'code', 'name', 'avgCoverageQuality', 'coverageCount', 'frequencyOrChannel', 'language', 'contactPerson', 'phone', 'email',
  'website', 'address', 'notes', 'isActive',
  'category { id code name medium scope }', 'location { id code name }',
  'primaryContact { id code firstName lastName role }',
  'dateCreated', 'dateUpdated', 'userCreated { username }', 'userUpdated { username }', 'version',
];
const JOURNALIST_PROJECTION = () => [
  'id', 'code', 'firstName', 'lastName', 'fullName', 'isFreelance', 'role', 'beat',
  'phone', 'altPhone', 'email', 'languages', 'accreditationNo', 'accreditationExpiry',
  'notes', 'isActive',
  'mediaHouse { id code name category { id code name medium scope } }', 'location { id code name }',
  'storiesFiled', 'coverageAttributed', 'avgCoverageQuality', 'lastCoverageDate',
  'dateCreated', 'dateUpdated', 'userCreated { username }', 'userUpdated { username }', 'version',
];
const POST_ATTACHMENT_PROJECTION = () => ['id', 'uuid', 'fileName', 'fileType', 'fileSize', 'description', 'dateCreated', 'userCreated { username }'];
const POST_PROJECTION = () => [
  'id', 'uuid', 'title', 'body', 'postType', 'isPublished', 'isPinned', 'publishedAt', 'approvalStatus', 'rejectionReason', 'canPublish',
  'dateCreated', 'userCreated { username }', 'activity { id code title }',
  `attachments { ${POST_ATTACHMENT_PROJECTION().join(' ')} }`,
];

// fe-core's formatGQLString double-escapes quotes and breaks rich-HTML bodies; JSON.stringify does not.
const str = (k, v) => (v !== undefined && v !== null && v !== '' ? `${k}: ${JSON.stringify(String(v))}` : '');
const raw = (k, v) => (v !== undefined && v !== null && v !== '' ? `${k}: ${v}` : '');
const list = (k, v) => (Array.isArray(v) && v.length ? `${k}: [${v.map((x) => `"${x}"`).join(',')}]` : '');

export const decId = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v);
  if (/^\d+$/.test(s)) return s;
  if (/^[0-9a-f-]{36}$/i.test(s)) return s;
  try { return decodeId(s); } catch (e) { return s; }
};

export const encId = (typeName, v) => {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v);
  if (/^[0-9a-f-]{36}$/i.test(s)) return btoa(`${typeName}:${s}`);
  return s;
};

const graphqlMutation = (payload, type, meta) => graphql(
  payload,
  [REQUEST(ACTION_TYPE.MUTATION), SUCCESS(type), ERROR(ACTION_TYPE.MUTATION)],
  meta,
);

// ---- Activities -----------------------------------------------------------
export function fetchActivities(modulesManager, params) {
  const payload = formatPageQueryWithCount('communicationActivity', params, ACTIVITY_LIST_PROJECTION());
  return graphql(payload, ACTION_TYPE.SEARCH_ACTIVITIES, { gqlField: 'communicationActivity' });
}
export function fetchActivity(modulesManager, params) {
  const payload = formatPageQueryWithCount('communicationActivity', params, ACTIVITY_LIST_PROJECTION());
  return graphql(payload, ACTION_TYPE.GET_ACTIVITY);
}
export const clearActivity = () => (dispatch) => dispatch({ type: CLEAR(ACTION_TYPE.GET_ACTIVITY) });

function formatActivityGQL(a, includeCode = true) {
  return [
    str('id', a?.id),
    includeCode ? str('code', a?.code) : null,
    str('title', a?.title),
    str('description', a?.description),
    str('objectiveSummary', a?.objectiveSummary),
    str('categoryId', decId(a?.categoryId ?? a?.category?.id)),
    raw('activityType', a?.activityType),
    raw('eventType', a?.eventType),
    str('startDatetime', toISO(a?.startDatetime)),
    str('endDatetime', toISO(a?.endDatetime, true)),
    str('venue', a?.venue),
    str('virtualPlatform', a?.virtualPlatform),
    raw('locationId', decId(a?.locationId ?? a?.location?.id)),
    str('targetAudience', a?.targetAudience),
    raw('plannedAudienceCount', a?.plannedAudienceCount),
    raw('actualAudienceCount', a?.actualAudienceCount),
    raw('mediaHousesInvited', a?.mediaHousesInvited),
    raw('mediaHousesReported', a?.mediaHousesReported),
    raw('status', a?.status),
  ].filter(Boolean).join('\n');
}

export function createActivity(a, label) {
  const m = formatMutation('createCommunicationActivity', formatActivityGQL(a, false), label);
  return graphqlMutation(m.payload, ACTION_TYPE.CREATE_ACTIVITY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, requestedDateTime: new Date() });
}
export function updateActivity(a, label) {
  const m = formatMutation('updateCommunicationActivity', formatActivityGQL(a, true), label);
  return graphqlMutation(m.payload, ACTION_TYPE.UPDATE_ACTIVITY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, requestedDateTime: new Date() });
}
export function deleteActivity(a, label) {
  const m = formatMutation('deleteCommunicationActivity', list('ids', [a.id]), label);
  return graphqlMutation(m.payload, ACTION_TYPE.DELETE_ACTIVITY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, requestedDateTime: new Date() });
}
export function transitionActivity(action, a, label, reason = null) {
  const serviceName = `${action}Activity`;
  const input = [str('id', a.id), str('reason', reason)].filter(Boolean).join('\n');
  const m = formatMutation(serviceName, input, label);
  return graphqlMutation(m.payload, ACTION_TYPE.TRANSITION_ACTIVITY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName, requestedDateTime: new Date() });
}

// ---- reference pickers ----------------------------------------------------
export function fetchCategories(modulesManager, params = ['first: 100', 'isActive: true']) {
  return graphql(formatPageQueryWithCount('activityCategory', params, ['id', 'code', 'name']), ACTION_TYPE.SEARCH_CATEGORIES);
}
export function fetchChannels(modulesManager, params = ['first: 100', 'isActive: true']) {
  return graphql(formatPageQueryWithCount('channel', params, ['id', 'code', 'name', 'channelType']), ACTION_TYPE.SEARCH_CHANNELS);
}
export function fetchStakeholderTypes(modulesManager, params = ['first: 100', 'isActive: true']) {
  return graphql(formatPageQueryWithCount('stakeholderType', params, ['id', 'code', 'name', 'level']), ACTION_TYPE.SEARCH_STAKEHOLDER_TYPES);
}

// ---- generic child collections (per activity) -----------------------------
const PAGE_SIZE = 100;
const childFetch = (field, projection, type, activityId) => async (dispatch) => {
  dispatch({ type: REQUEST(type) });
  const filters = [`activityId: "${encId('CommunicationActivityGQLType', activityId)}"`];
  const edges = [];
  let after = null;
  do {
    const params = [...filters, `first: ${PAGE_SIZE}`, ...(after ? [`after: "${after}"`] : [])];
    // eslint-disable-next-line no-await-in-loop
    const response = await dispatch(graphql(formatPageQueryWithCount(field, params, projection()), `${type}_PAGE`));
    const page = response?.payload?.data?.[field];
    if (!response || response.error || response.payload?.errors || !page) {
      dispatch({ type: ERROR(type), payload: response?.payload });
      return;
    }
    edges.push(...page.edges);
    after = page.pageInfo?.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  dispatch({
    type: SUCCESS(type),
    payload: { data: { [field]: { totalCount: edges.length, pageInfo: { hasNextPage: false }, edges } } },
  });
};
const childSave = (createName, updateName, gql, obj, label) => {
  const serviceName = obj.id ? updateName : createName;
  const m = formatMutation(serviceName, gql(obj), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_CHILD,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName, requestedDateTime: new Date() });
};
const childDelete = (deleteName, item, label) => {
  const m = formatMutation(deleteName, list('ids', [item.id]), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_CHILD,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: deleteName, requestedDateTime: new Date() });
};

export function addParticipantsFromList(activityId, stakeholderListId, label) {
  const m = formatMutation('addActivityParticipantsFromList',
    [str('activityId', decId(activityId)), str('stakeholderListId', decId(stakeholderListId))].join('\n'), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_CHILD, {
    clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'addActivityParticipantsFromList', requestedDateTime: new Date(),
  });
}
export const fetchParticipants = (id) => childFetch('activityParticipant', PARTICIPANT_PROJECTION, ACTION_TYPE.SEARCH_PARTICIPANTS, id);
export const saveParticipant = (o, label) => childSave('createActivityParticipant', 'updateActivityParticipant', (p) => [
  str('id', p?.id),
  str('activityId', decId(p?.activityId)),
  str('fullName', p?.fullName),
  raw('gender', p?.gender),
  str('stakeholderTypeId', decId(p?.stakeholderTypeId)),
  str('organization', p?.organization),
  str('title', p?.title),
  str('phone', p?.phone),
  str('email', p?.email),
  raw('locationId', decId(p?.locationId)),
  raw('attendanceStatus', p?.attendanceStatus),
  str('individualId', decId(p?.individualId)),
  str('notes', p?.notes),
].filter(Boolean).join('\n'), o, label);
export const deleteParticipant = (item, label) => childDelete('deleteActivityParticipant', item, label);

export const fetchActivityMediaHouses = (id) => childFetch('activityMediaHouse', ACTIVITY_MEDIA_HOUSE_PROJECTION, ACTION_TYPE.SEARCH_ACTIVITY_MEDIA_HOUSES, id);
export const saveActivityMediaHouse = (c, label) => childSave('createActivityMediaHouse', 'updateActivityMediaHouse', (o) => [
  str('id', o?.id),
  str('activityId', decId(o?.activityId)),
  str('mediaHouseId', decId(o?.mediaHouseId)),
  str('journalistId', decId(o?.journalistId)),
  raw('invited', o?.invited ?? true),
  raw('attended', o?.attended ?? false),
  raw('reported', o?.reported ?? false),
  str('coverageDate', toDate(o?.coverageDate)),
  raw('coverageType', o?.coverageType),
  str('coverageUrl', o?.coverageUrl),
  str('coverageReference', o?.coverageReference),
  raw('coverageQuality', o?.coverageQuality),
  str('notes', o?.notes),
].filter(Boolean).join('\n'), c, label);
export const deleteActivityMediaHouse = (item, label) => childDelete('deleteActivityMediaHouse', item, label);

export const fetchActivityChannels = (id) => childFetch('activityChannel', ACTIVITY_CHANNEL_PROJECTION, ACTION_TYPE.SEARCH_ACTIVITY_CHANNELS, id);
export const fetchObjectives = (id) => childFetch('activityObjective', OBJECTIVE_PROJECTION, ACTION_TYPE.SEARCH_OBJECTIVES, id);
export const fetchAudiences = (id) => childFetch('activityAudience', AUDIENCE_PROJECTION, ACTION_TYPE.SEARCH_AUDIENCES, id);
export const fetchAssignments = (id) => childFetch('activityAssignment', ASSIGNMENT_PROJECTION, ACTION_TYPE.SEARCH_ASSIGNMENTS, id);
export const fetchAttachments = (id) => childFetch('activityAttachment', ATTACHMENT_PROJECTION, ACTION_TYPE.SEARCH_ATTACHMENTS, id);
export const fetchFeedback = (id) => childFetch('activityFeedback', FEEDBACK_PROJECTION, ACTION_TYPE.SEARCH_FEEDBACK, id);

export const saveActivityChannel = (c, label) => childSave('createActivityChannel', 'updateActivityChannel', (x) => [
  str('id', x?.id), str('activityId', x?.activityId), str('channelId', decId(x?.channelId ?? x?.channel?.id)),
  str('target', x?.target), raw('dispatchStatus', x?.dispatchStatus),
].filter(Boolean).join('\n'), c, label);
export const deleteActivityChannel = (c, label) => childDelete('deleteActivityChannel', c, label);
export const dispatchActivityChannel = (c, label) => {
  const m = formatMutation('dispatchActivityChannel', str('id', c.id), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_CHILD,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'dispatchActivityChannel', requestedDateTime: new Date() });
};

export const saveObjective = (o, label) => childSave('createActivityObjective', 'updateActivityObjective', (x) => [
  str('id', x?.id), str('activityId', x?.activityId), str('description', x?.description), str('indicator', x?.indicator),
  str('unit', x?.unit), raw('targetValue', x?.targetValue), raw('achievedValue', x?.achievedValue),
].filter(Boolean).join('\n'), o, label);
export const deleteObjective = (o, label) => childDelete('deleteActivityObjective', o, label);

export const saveAudience = (a, label) => childSave('createActivityAudience', 'updateActivityAudience', (x) => [
  str('id', x?.id), str('activityId', x?.activityId), str('stakeholderTypeId', decId(x?.stakeholderTypeId ?? x?.stakeholderType?.id)),
  raw('plannedCount', x?.plannedCount), raw('actualCount', x?.actualCount), str('notes', x?.notes),
].filter(Boolean).join('\n'), a, label);
export const deleteAudience = (a, label) => childDelete('deleteActivityAudience', a, label);

export const saveAssignment = (a, label) => childSave('createActivityAssignment', 'updateActivityAssignment', (x) => [
  str('id', x?.id), str('activityId', x?.activityId), str('staffUserId', decId(x?.staffUserId ?? x?.staffUser?.id)),
  raw('role', x?.role), raw('status', x?.status), str('notes', x?.notes),
].filter(Boolean).join('\n'), a, label);
export const deleteAssignment = (a, label) => childDelete('deleteActivityAssignment', a, label);

export const saveFeedback = (f, label) => childSave('createActivityFeedback', 'updateActivityFeedback', (x) => [
  str('id', x?.id), str('activityId', x?.activityId), str('channelId', decId(x?.channelId ?? x?.channel?.id)),
  str('source', x?.source), str('respondent', x?.respondent), raw('rating', x?.rating), str('comment', x?.comment),
].filter(Boolean).join('\n'), f, label);
export const deleteFeedback = (f, label) => childDelete('deleteActivityFeedback', f, label);

export const deleteAttachment = (a, label) => childDelete('deleteActivityAttachment', a, label);
function uploadFile(path, form) {
  return fetch(`${baseApiUrl}${path}`, { method: 'POST', body: form, credentials: 'include' })
    .then((r) => r.json().catch(() => ({ success: false, error: `HTTP ${r.status}` })))
    .catch((e) => ({ success: false, error: e.message }));
}
export function uploadAttachment({ activityId, file, description }) {
  const f = new FormData();
  f.append('activity_id', activityId); f.append('file', file);
  if (description) f.append('description', description);
  return uploadFile('/communications/attachments/upload/', f);
}

// ---- feed post attachments (binary upload via DRF; delete via GraphQL) -----
export function uploadPostAttachment({ postId, file, description }) {
  const f = new FormData();
  f.append('post_id', postId); f.append('file', file);
  if (description) f.append('description', description);
  return uploadFile('/communications/post-attachments/upload/', f);
}
// Inline image embedded in the post body (no post_id — uploaded while composing).
export function uploadPostInlineImage({ file }) {
  const f = new FormData();
  f.append('is_inline', '1'); f.append('file', file);
  return uploadFile('/communications/post-attachments/upload/', f);
}
export const deletePostAttachment = (a, label) => childDelete('deleteCommunicationPostAttachment', a, label);

// ---- internal feed (posts) ------------------------------------------------
export function fetchPosts(modulesManager, params) {
  return graphql(formatPageQueryWithCount('communicationPost', params, POST_PROJECTION()),
    ACTION_TYPE.SEARCH_POSTS, { gqlField: 'communicationPost' });
}
export function savePost(p, label) {
  const serviceName = p.id ? 'updateCommunicationPost' : 'createCommunicationPost';
  const gql = [
    str('id', p?.id), str('title', p?.title), str('body', p?.body), raw('postType', p?.postType),
    str('activityId', decId(p?.activityId ?? p?.activity?.id)), raw('isPinned', p?.isPinned),
  ].filter(Boolean).join('\n');
  const m = formatMutation(serviceName, gql, label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_POST,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName, requestedDateTime: new Date() });
}
export function deletePost(p, label) {
  const m = formatMutation('deleteCommunicationPost', list('ids', [p.id]), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_POST,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'deleteCommunicationPost', requestedDateTime: new Date() });
}
export function setPostPinned(p, pinned, label) {
  const serviceName = pinned ? 'pinCommunicationPost' : 'unpinCommunicationPost';
  const m = formatMutation(serviceName, str('id', p.id), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_POST,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName, requestedDateTime: new Date() });
}
export function setPostPublished(p, published, label) {
  const serviceName = published ? 'publishCommunicationPost' : 'unpublishCommunicationPost';
  const m = formatMutation(serviceName, str('id', p.id), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_POST,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName, requestedDateTime: new Date() });
}

// ---- library: templates / stakeholder lists / assets ----------------------
export function fetchTemplates(modulesManager, params) {
  return graphql(formatPageQueryWithCount('communicationTemplate', params, TEMPLATE_PROJECTION()),
    ACTION_TYPE.SEARCH_TEMPLATES, { gqlField: 'communicationTemplate' });
}
export function saveTemplate(t, label) {
  const serviceName = t.id ? 'updateCommunicationTemplate' : 'createCommunicationTemplate';
  const gql = [
    str('id', t?.id), str('code', t?.code), str('name', t?.name), raw('channelType', t?.channelType),
    str('subject', t?.subject), str('body', t?.body), raw('isActive', t?.isActive),
  ].filter(Boolean).join('\n');
  const m = formatMutation(serviceName, gql, label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_LIBRARY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName, requestedDateTime: new Date() });
}
export function deleteTemplate(t, label) {
  const m = formatMutation('deleteCommunicationTemplate', list('ids', [t.id]), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_LIBRARY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'deleteCommunicationTemplate', requestedDateTime: new Date() });
}
const libraryMutation = (serviceName, gql, label) => {
  const m = formatMutation(serviceName, gql, label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_LIBRARY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName, requestedDateTime: new Date() });
};
export const saveStakeholderList = (l, label) => libraryMutation(
  l.id ? 'updateStakeholderList' : 'createStakeholderList',
  [str('id', l.id), str('code', l.code), str('name', l.name), str('description', l.description), raw('isActive', l.isActive)]
    .filter(Boolean).join('\n'),
  label,
);
export const deleteStakeholderList = (l, label) => libraryMutation('deleteStakeholderList', list('ids', [l.id]), label);
export const saveStakeholderEntry = (e, label) => libraryMutation(
  e.id ? 'updateStakeholderEntry' : 'createStakeholderEntry',
  [str('id', e.id), str('stakeholderListId', decId(e.stakeholderListId)), str('name', e.name),
    str('organization', e.organization), str('phone', e.phone), str('email', e.email),
    raw('locationId', decId(e.locationId ?? e.location?.id))]
    .filter(Boolean).join('\n'),
  label,
);
export const deleteStakeholderEntry = (e, label) => libraryMutation('deleteStakeholderEntry', list('ids', [e.id]), label);
export function fetchLibraryAssets(modulesManager, params) {
  return graphql(formatPageQueryWithCount('libraryAsset', params, LIBRARY_PROJECTION()),
    ACTION_TYPE.SEARCH_LIBRARY_ASSETS, { gqlField: 'libraryAsset' });
}
export function deleteLibraryAsset(a, label) {
  const m = formatMutation('deleteLibraryAsset', list('ids', [a.id]), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_LIBRARY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'deleteLibraryAsset', requestedDateTime: new Date() });
}
export function uploadLibraryAsset({
  code, name, assetType, file, description,
}) {
  const f = new FormData();
  f.append('code', code); f.append('name', name); f.append('file', file);
  if (assetType) f.append('asset_type', assetType);
  if (description) f.append('description', description);
  return uploadFile('/communications/library/upload/', f);
}

// ---- dashboard / calendar / conflicts -------------------------------------
export function fetchSummary(variables = {}) {
  return graphqlWithVariables(
    `query ($dateFrom: DateTime, $dateTo: DateTime, $locationId: Int) {
      activitySummary(dateFrom: $dateFrom, dateTo: $dateTo, locationId: $locationId) {
        totalActivities activitiesThisWeek upcomingActivities ongoingActivities completedActivities cancelledActivities
        plannedAudienceTotal actualAudienceTotal mediaHousesInvited mediaHousesReported
        participantsTotal participantsAttended attendanceRate
        participantsByGender { gender count }
        participantsByStakeholder { stakeholderTypeId stakeholderName planned attended }
        coverageInvited coverageReported coverageRate avgCoverageQuality
        coverageByMedium { medium count } coverageByScope { scope count }
        byStatus { status count } byType { activityType count }
        byCategory { categoryId categoryName count } byChannel { channelType count }
        reachByLevel { level planned actual }
      }
    }`, variables, ACTION_TYPE.GET_SUMMARY,
  );
}
export function fetchUnifiedCalendar(variables) {
  return graphqlWithVariables(
    `query ($dateFrom: DateTime!, $dateTo: DateTime!, $status: String, $sources: [String]) {
      coordinationUnifiedCalendar(dateFrom: $dateFrom, dateTo: $dateTo, status: $status, sources: $sources) {
        id code title status startDatetime endDatetime source department
      }
    }`,
    variables,
    ACTION_TYPE.GET_UNIFIED_CALENDAR,
  );
}

export function fetchCalendar(variables) {
  return graphqlWithVariables(
    `query ($dateFrom: DateTime!, $dateTo: DateTime!, $status: String, $categoryId: UUID, $locationId: Int) {
      activityCalendar(dateFrom: $dateFrom, dateTo: $dateTo, status: $status, categoryId: $categoryId, locationId: $locationId) {
        id code title status startDatetime endDatetime venue activityType
      }
    }`, variables, ACTION_TYPE.GET_CALENDAR,
  );
}
export function fetchConflicts(variables) {
  return graphqlWithVariables(
    `query ($startDatetime: DateTime!, $endDatetime: DateTime!, $activityId: UUID, $locationId: Int, $staffUserIds: [UUID]) {
      activityConflicts(startDatetime: $startDatetime, endDatetime: $endDatetime, activityId: $activityId, locationId: $locationId, staffUserIds: $staffUserIds) {
        type hard message conflictingActivityId conflictingActivityCode subjectLabel
      }
    }`, variables, ACTION_TYPE.GET_CONFLICTS,
  );
}
export const clearConflicts = () => (dispatch) => dispatch({ type: CLEAR(ACTION_TYPE.GET_CONFLICTS) });

// Announcements (login modal)
export function fetchAnnouncements(modulesManager) {
  const query = `query { communicationPostsUnread { id uuid title body postType isPublished isPinned publishedAt dateCreated userCreated { username } attachments { id uuid fileName fileType fileSize } } }`;
  return graphql(query, ACTION_TYPE.SEARCH_ANNOUNCEMENTS, { gqlField: 'communicationPostsUnread' });
}

export function dismissAnnouncement(postId, label) {
  const m = formatMutation('dismissAnnouncement', str('postId', postId), label);
  return graphqlMutation(m.payload, ACTION_TYPE.DISMISS_ANNOUNCEMENT,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'dismissAnnouncement', requestedDateTime: new Date() });
}

export function submitPostForApproval(postId, label) {
  const m = formatMutation('submitPostForApproval', str('postId', postId), label);
  return graphqlMutation(m.payload, ACTION_TYPE.SUBMIT_POST_FOR_APPROVAL,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'submitPostForApproval', requestedDateTime: new Date() });
}

// ---- media-house / journalist registries -----------------------------------

export function fetchMediaHouses(modulesManager, params) {
  return graphql(formatPageQueryWithCount('mediaHouse', params, MEDIA_HOUSE_PROJECTION()),
    ACTION_TYPE.SEARCH_MEDIA_HOUSES, { gqlField: 'mediaHouse' });
}
export function fetchMediaHouse(modulesManager, params) {
  return graphql(formatPageQueryWithCount('mediaHouse', params, MEDIA_HOUSE_PROJECTION()), ACTION_TYPE.GET_MEDIA_HOUSE);
}
export const clearMediaHouse = () => (dispatch) => dispatch({ type: CLEAR(ACTION_TYPE.GET_MEDIA_HOUSE) });

// `code` is server-generated on create, so it is sent only on update.
function formatMediaHouseGQL(h, includeCode = true) {
  return [
    str('id', h?.id),
    includeCode ? str('code', h?.code) : null,
    str('name', h?.name),
    str('categoryId', decId(h?.categoryId ?? h?.category?.id)),
    raw('locationId', decId(h?.locationId ?? h?.location?.id)),
    str('frequencyOrChannel', h?.frequencyOrChannel), str('language', h?.language),
    str('contactPerson', h?.contactPerson), str('phone', h?.phone), str('email', h?.email),
    str('primaryContactId', decId(h?.primaryContactId ?? h?.primaryContact?.id)),
    str('website', h?.website), str('address', h?.address), str('notes', h?.notes),
    raw('isActive', h?.isActive ?? true),
  ].filter(Boolean).join('\n');
}
export function createMediaHouse(h, label) {
  const m = formatMutation('createMediaHouse', formatMediaHouseGQL(h, false), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_REGISTRY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'createMediaHouse', requestedDateTime: new Date() });
}
export function updateMediaHouse(h, label) {
  const m = formatMutation('updateMediaHouse', formatMediaHouseGQL(h), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_REGISTRY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'updateMediaHouse', requestedDateTime: new Date() });
}
export function deleteMediaHouse(h, label) {
  const m = formatMutation('deleteMediaHouse', list('ids', [h.id]), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_REGISTRY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'deleteMediaHouse', requestedDateTime: new Date() });
}

export function fetchJournalists(modulesManager, params) {
  return graphql(formatPageQueryWithCount('journalist', params, JOURNALIST_PROJECTION()),
    ACTION_TYPE.SEARCH_JOURNALISTS, { gqlField: 'journalist' });
}
export function fetchJournalist(modulesManager, params) {
  return graphql(formatPageQueryWithCount('journalist', params, JOURNALIST_PROJECTION()), ACTION_TYPE.GET_JOURNALIST);
}
export const clearJournalist = () => (dispatch) => dispatch({ type: CLEAR(ACTION_TYPE.GET_JOURNALIST) });

// `code` is server-generated on create, so it is sent only on update.
function formatJournalistGQL(j, includeCode = true) {
  return [
    str('id', j?.id),
    includeCode ? str('code', j?.code) : null,
    str('firstName', j?.firstName), str('lastName', j?.lastName),
    str('mediaHouseId', decId(j?.mediaHouseId ?? j?.mediaHouse?.id)),
    raw('isFreelance', j?.isFreelance ?? false),
    raw('role', j?.role), str('beat', j?.beat),
    str('phone', j?.phone), str('altPhone', j?.altPhone), str('email', j?.email),
    raw('locationId', decId(j?.locationId ?? j?.location?.id)),
    str('languages', j?.languages), str('accreditationNo', j?.accreditationNo),
    str('accreditationExpiry', toDate(j?.accreditationExpiry)),
    str('notes', j?.notes), raw('isActive', j?.isActive ?? true),
  ].filter(Boolean).join('\n');
}
export function createJournalist(j, label) {
  const m = formatMutation('createJournalist', formatJournalistGQL(j, false), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_REGISTRY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'createJournalist', requestedDateTime: new Date() });
}
export function updateJournalist(j, label) {
  const m = formatMutation('updateJournalist', formatJournalistGQL(j, true), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_REGISTRY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'updateJournalist', requestedDateTime: new Date() });
}
export function deleteJournalist(j, label) {
  const m = formatMutation('deleteJournalist', list('ids', [j.id]), label);
  return graphqlMutation(m.payload, ACTION_TYPE.MANAGE_REGISTRY,
    { clientMutationId: m.clientMutationId, clientMutationLabel: label, serviceName: 'deleteJournalist', requestedDateTime: new Date() });
}
