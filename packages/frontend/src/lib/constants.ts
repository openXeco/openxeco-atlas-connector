import type { EntityStatus, SyncCode, SyncStatus } from '@/types'
import { LayoutDashboard, Tags, Building2, Settings, Globe } from 'lucide-react'

export const ENTITY_STATUSES = [
  'draft',
  'ready_for_publication',
  'published',
  'to_be_rejected',
  'rejected',
  'revision_requested',
] as const

export const SYNC_STATUSES = ['pending_push', 'synced', 'failed'] as const

export const SYNC_CODES = ['conflict', 'not_found'] as const

export type EntityAction =
  | 'edit'
  | 'push'
  | 'pull'
  | 'retry_push'
  | 'force_push'
  | 'force_pull'
  | 'recover_correspondence'
  | 'select_correspondence'
  | 'force_create'
  | 'check_conflicts'

export const MODERATION_STATUS_LABELS: Record<EntityStatus, string> = {
  draft: 'Draft',
  ready_for_publication: 'Ready for publication',
  published: 'Published',
  to_be_rejected: 'To be rejected',
  rejected: 'Rejected',
  revision_requested: 'Revision requested',
}

type StatusDefinition = {
  label: string
  description: string
  actions: readonly EntityAction[]
}

export const SYNC_STATUS_DEFINITIONS = {
  pending_push: {
    label: 'Pending',
    description: 'Local changes are waiting to be sent to ATLAS.',
    actions: ['push'],
  },
  synced: {
    label: 'Synced',
    description: 'The local entity and its ATLAS version were synchronized successfully.',
    actions: ['edit', 'check_conflicts'],
  },
  failed: {
    label: 'Failed',
    description: 'The last synchronization attempt failed.',
    actions: ['push'],
  },
} as const satisfies Record<SyncStatus, StatusDefinition>

export const SYNC_CODE_DEFINITIONS = {
  conflict: {
    label: 'Conflict',
    description:
      'Both the local entity and its ATLAS version contain changes. Review the conflicts and choose which version should win.',
    actions: ['check_conflicts'],
  },
  not_found: {
    label: 'Not found in ATLAS',
    description: 'The linked ATLAS entity no longer exists. Look for a correspondence or create a new ATLAS entity.',
    actions: ['recover_correspondence'],
  },
} as const satisfies Record<SyncCode, StatusDefinition>

const getStatusLabels = <T extends string>(definitions: Record<T, StatusDefinition>): Record<T, string> => {
  const entries = Object.entries(definitions) as Array<[T, StatusDefinition]>

  return Object.fromEntries(entries.map(([status, definition]) => [status, definition.label])) as Record<T, string>
}
export const SYNC_STATUS_LABELS = getStatusLabels<SyncStatus>(SYNC_STATUS_DEFINITIONS)

type EntitySyncState = {
  atlasId: string | null
  syncStatus: SyncStatus
  syncCode: SyncCode | null
}

export const getEntitySyncActions = ({ atlasId, syncStatus, syncCode }: EntitySyncState): readonly EntityAction[] => {
  if (syncStatus === 'failed' && syncCode) {
    return SYNC_CODE_DEFINITIONS[syncCode].actions
  }

  if (syncStatus === 'synced' && !atlasId) {
    return []
  }

  return SYNC_STATUS_DEFINITIONS[syncStatus].actions
}

export const syncOperationLabels: Record<string, string> = {
  create: 'Create in ATLAS',
  update: 'Update in ATLAS',
  'force-create': 'Force create in ATLAS',
  'force-push': 'Overwrite ATLAS version',
  'force-pull': 'Replace local version',
  sync: 'Synchronize',
  push: 'Push to ATLAS',
  pull: 'Pull from ATLAS',
}

export const atlasErrorLabels: Record<string, string> = {
  '400': 'ATLAS rejected the request',
  '401': 'ATLAS authentication failed',
  '403': 'ATLAS access denied',
  '404': 'ATLAS resource not found',
  '409': 'ATLAS reported a conflict',
  '422': 'ATLAS validation failed',
  '429': 'ATLAS request limit reached',
}

export const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Taxonomies', href: '/taxonomies', icon: Tags },
  { name: 'Entities', href: '/entities', icon: Building2 },
  { name: 'openXeco', href: '/openxeco', icon: Globe },
  { name: 'Settings', href: '/settings', icon: Settings },
] as const
