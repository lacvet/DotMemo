import type { EntrySummary, Project, PropertyDef, Tag } from '../../../src/shared/types'

let n = 0
export const entry = (o: Partial<EntrySummary> = {}): EntrySummary => ({
  id: `e${++n}`, title: '', preview: '', entryDate: '2026-12-22', startTime: null, endTime: null, projectId: null, parentId: null, icon: null, cover: null, status: 'Active', priority: 'Normal',
  isPinned: false, isFavorite: false, isArchived: false, isLocked: false, wordCount: 0, wordGoal: null, sortOrder: 0, tags: [], taskTotal: 0, taskDone: 0,
  firstImage: null, hasAttachment: false, createdAt: `2026-12-22T00:00:${String(n % 60).padStart(2, '0')}.000Z`, updatedAt: '2026-12-22T00:00:00.000Z', deletedAt: null, ...o
})
export const tag = (name: string): Tag => ({ id: `t-${name}`, name, color: '#94A3B8', createdAt: '' })
export const project = (id: string, name: string, parentId: string | null = null): Project => ({
  id, name, parentId, color: '#6C63FF', icon: null, status: 'active', isPinned: false, sortOrder: 0, defaultTemplateId: null, entryCount: 0, createdAt: '', updatedAt: ''
})
export const def = (id: string, type: PropertyDef['type'], options: PropertyDef['options'] = []): PropertyDef => ({ id, projectId: null, name: id, type, options, sortOrder: 0 })
