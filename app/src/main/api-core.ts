import type { Core } from './core'
import { registerApi } from './ipc'
import type { SNotionEvents } from '../shared/api'
import type { EntrySummary } from '../shared/types'
import { mergeEntries, undoMerge } from './repos/merge-entries'
import { savePlace } from './repos/places'
import { applyReplace, previewReplace, undoReplace } from './repos/replace'
import { Parts } from './services/parts'

/** 데이터 코어(저장소)로 바로 연결되는 API */
export function registerCoreApi(core: Core, progress: (p: SNotionEvents['progress']) => void): void {
  const parts = new Parts<EntrySummary>()
  const step = (percent: number): void => progress({ task: 'replace', percent, message: '' })
  registerApi({
    entries: {
      list: (f) => core.entries.list(f),
      listPart: (f) => parts.first(core.entries.list(f)),
      listMore: (more) => parts.next(more),
      titles: () => core.entries.titles(),
      get: (id) => core.entries.get(id),
      findByTitle: (t) => core.entries.findByTitle(t),
      suggest: (q, n) => core.entries.suggest(q, n),
      hasVoice: (id) => core.voices.any(id),
      voiceSize: (ids) => {
        const [list, texts] = [core.voices.sounds(ids), core.voices.transcripts(ids)]
        const sum = (x: { bytes: number }[]): number => x.reduce((n, a) => n + a.bytes, 0)
        return { count: list.length, bytes: sum(list), texts: texts.length, textBytes: sum(texts) }
      },
      keepPlace: (id, place) => savePlace(core, id, place),
      create: (d) => core.entries.create(d),
      update: (id, p) => core.entries.update(id, p),
      updateMany: (ids, p) => core.entries.updateMany(ids, p),
      saveContent: (id, base, content) => core.saveContent(id, base, content),
      duplicate: (id) => core.entries.duplicate(id),
      startMeeting: (o) => core.startMeeting(o),
      remove: (ids) => core.entries.remove(ids),
      restore: (ids) => core.entries.restore(ids),
      purge: (ids) => core.purge(ids),
      emptyTrash: () => core.emptyTrash(),
      ensureToday: () => core.entries.ensureToday(),
      journal: (date, create) => core.entries.journal(date, create),
      reorder: (i) => core.entries.reorder(i),
      calendar: (a, b) => core.entries.calendar(a, b),
      counts: () => core.entries.counts(),
      merge: (ids) => mergeEntries(core, ids),
      undoMerge: (u) => undoMerge(core, u)
    },
    projects: {
      list: () => core.projects.list(),
      create: (d) => core.renaming.create(d),
      update: (id, p) => core.renaming.update(id, p),
      remove: (id) => core.projects.remove(id),
      undoRemove: (u) => core.projects.undoRemove(u),
      reorder: (i) => core.renaming.reorder(i),
      undoMarks: (u) => core.renaming.undo(u),
      checkName: (d) => core.renaming.check(d)
    },
    tags: {
      list: () => core.tags.list(),
      update: (id, p) => core.tags.update(id, p),
      remove: (id) => core.tags.remove(id),
      merge: (a, b) => core.tags.merge(a, b),
      move: (name, into) => core.tags.move(name, into)
    },
    attachments: {
      list: (id) => core.attachments.list(id),
      listAll: () => core.attachments.listAll(),
      addFiles: (id, p) => core.attachments.addFiles(id, p),
      addBytes: (id, b, n, m, layers) => core.attachments.addBytes(id, b, n, m, layers),
      resolve: (r, id) => core.attachments.resolveMany(r, id),
      shared: (id) => core.attachments.shared(id),
      remove: (id) => core.attachments.remove(id),
      undoRemove: (u) => core.attachments.undoRemove(u),
      trash: () => core.attachments.trash(),
      restoreTrash: (p) => core.attachments.restoreTrash(p),
      removeTrash: (p) => core.attachments.removeTrash(p)
    },
    snapshots: {
      list: (id) => core.snapshots.list(id),
      create: (id) => core.snapshots.create(id),
      keep: (id, content) => core.keepVersion(id, content),
      restore: (id) => core.snapshots.restore(id)
    },
    drafts: {
      save: (id, t, c) => core.drafts.save(id, t, c),
      clear: (id) => core.drafts.clear(id),
      pending: () => core.drafts.pending(),
      restore: (id) => core.drafts.restore(id),
      discardAll: () => core.drafts.discardAll()
    },
    templates: {
      list: () => core.templates.list(),
      save: (d) => core.templates.save(d),
      bring: (list) => core.templates.bring(list),
      remove: (id) => core.templates.remove(id),
      render: (id, p) => core.templates.render(id, p)
    },
    snippets: {
      all: () => core.snippets.all(),
      save: (k, b) => core.snippets.save(k, b),
      remove: (k) => core.snippets.remove(k)
    },
    reminders: {
      list: (o) => core.reminders.list(o),
      create: (d) => core.reminders.create(d),
      update: (id, p) => core.reminders.update(id, p),
      remove: (id) => core.reminders.remove(id)
    },
    tasks: {
      list: (o) => core.tasks.list(o),
      toggle: (id, d) => core.toggleTask(id, d),
      undated: () => core.tasks.undated(),
      finished: () => core.tasks.finished(),
      finishedOn: (date) => core.tasks.finishedOn(date),
      add: (items) => core.addTasks(items),
      edit: (t, c) => core.editTask(t, c),
      editMany: (items) => core.editTasks(items),
      undoEdits: (u) => core.undoEdits(u),
      reorder: (t) => core.tasks.reorder(t),
      people: () => core.tasks.people(),
      carryList: () => core.tasks.carryList(),
      carryOver: (t, to) => core.carryOver(t, to),
      undoCarry: (u) => core.undoCarry(u)
    },
    recurring: {
      list: () => core.recurring.list(),
      create: (d) => core.recurring.create(d),
      setEnabled: (id, e) => core.recurring.setEnabled(id, e),
      remove: (id) => core.recurring.remove(id)
    },
    smartFolders: {
      list: () => core.smartFolders.list(),
      save: (d) => core.smartFolders.save(d),
      remove: (id) => core.smartFolders.remove(id),
      entries: (id) => core.smartFolderEntries(id)
    },
    search: {
      query: (q) => core.search.query(q),
      rebuildIndex: () => core.search.rebuild()
    },
    replace: {
      preview: (q, n) => previewReplace(core, q, n),
      apply: (q, ids) => applyReplace(core, q, ids, step),
      undo: (u) => undoReplace(core, u, step)
    },
    links: {
      forEntry: (id) => core.links.forEntry(id),
      graph: () => core.links.graph(),
      targets: () => core.links.targets(),
      resolveBlock: (id) => core.blocks.resolve(id),
      searchBlocks: (q) => core.blocks.search(q),
      renameReferences: (a, b, id) => core.renameReferences(a, b, id),
      undoRename: (u) => core.undoRename(u)
    },
    properties: {
      defs: (p) => core.properties.defs(p),
      saveDef: (d) => core.properties.saveDef(d),
      removeDef: (id) => core.properties.removeDef(id),
      undoRemoveDef: (u) => core.properties.undoRemoveDef(u),
      values: (ids) => core.properties.values(ids),
      setValue: (e, p, v) => core.properties.setValue(e, p, v)
    },
    views: {
      list: (s) => core.views.list(s),
      save: (v) => core.views.save(v),
      remove: (id) => core.views.remove(id)
    },
    settings: {
      all: () => core.settings.all(),
      set: (k, v) => core.settings.setMany({ [k]: v }),
      setMany: (v) => core.settings.setMany(v)
    }
  })
}
