import { vi } from 'vitest'
import type * as common from '@/actions/entities/common.js'

export const canEntityBePushed = vi.fn<typeof common.canEntityBePushed>()
export const markEntityAsPendingPush = vi.fn<typeof common.markEntityAsPendingPush>()
export const isAtlasIdLinkedToEntity = vi.fn<typeof common.isAtlasIdLinkedToEntity>()
export const getEntitiesIdWithAtlasId = vi.fn<typeof common.getEntitiesIdWithAtlasId>()
