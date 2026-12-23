import { t, onLanguageChange } from './i18n.mjs';
export const REPORT_YEAR = 2026;
export const rollout =
  /^rollout-(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)-([\da-f-]{36})(?:_[\da-f-]{36})?\.jsonl(?:\.zst)?$/i;
const transcript = /^(?:[\da-f-]{36}|agent-[\da-f-]+)\.jsonl$/i;
export const roots = ['sessions', 'archived_sessions', 'projects'];
export let labels;
onLanguageChange(() => {
  labels = {
    sessions: t('Codex 会话'),
    archived_sessions: t('Codex 归档'),
    projects: t('Claude Code 项目'),
  };
});

export function identify(name, folder) {
  if (rollout.test(name) && folder !== 'projects') return folder || 'sessions';
  if (transcript.test(name) && (!folder || folder === 'projects')) return 'projects';
}

export function selection(input, folderMode = false) {
  const list = [];
  for (const file of input) {
    const path = file.webkitRelativePath || '';
    const folder = path.split('/')[0];
    if (folderMode && !roots.includes(folder))
      throw Error(
        t('请选择 sessions、archived_sessions 或 projects 文件夹，避免选择整个配置目录。'),
      );
    const kind = identify(file.name, folder);
    if (kind && file.size) list.push({ file, kind });
  }
  return list;
}

// Keep read access only for dropped entries, and only as long as their File is selected.
const droppedEntries = new WeakMap();
export async function reopen(file) {
  const entry = droppedEntries.get(file);
  if (!entry) return null;
  const fresh = await new Promise((ok, fail) => entry.file(ok, fail));
  droppedEntries.set(fresh, entry);
  return fresh;
}

// FileSystemDirectoryReader can return only 100 entries per call in Chromium.
export async function dropFiles(transfer, signal, count) {
  const items = Array.from(transfer.items || []).filter((item) => item.kind === 'file');
  const entries = items.map((item) => item.webkitGetAsEntry?.());
  if (!entries.length || !entries.every(Boolean)) {
    const files = selection(transfer.files);
    if (!files.length) throw Error(t('浏览器无法读取拖入的文件夹。请点击上方区域选择文件夹。'));
    return files;
  }
  const records = [];
  async function walk(entry, folder) {
    signal.throwIfAborted();
    if (entry.isDirectory) {
      if (!folder && !roots.includes(entry.name))
        throw Error(t('请只拖入 sessions、archived_sessions 或 projects 文件夹。'));
      const reader = entry.createReader();
      while (true) {
        const batch = await new Promise((ok, fail) => reader.readEntries(ok, fail));
        if (!batch.length) return;
        for (const child of batch) await walk(child, folder || entry.name);
      }
    } else {
      const kind = identify(entry.name, folder);
      if (!kind) return;
      const file = await new Promise((ok, fail) => entry.file(ok, fail));
      if (file.size) {
        droppedEntries.set(file, entry);
        records.push({ kind, file });
      }
      if (records.length % 100 === 0) count(records.length);
    }
  }
  for (const entry of entries) await walk(entry);
  return records;
}

export function combine(existing, added) {
  const byFile = new Map();
  for (const item of [...existing, ...added]) {
    const { file, kind } = item;
    const key = kind + ':' + file.name;
    const old = byFile.get(key);
    if (!old || file.lastModified >= old.file.lastModified) byFile.set(key, item);
  }
  return [...byFile.values()];
}

// Before scanning we know file counts, not the number of unique conversations.
export function inventory(records) {
  const groups = new Map(roots.map((kind) => [kind, { kind, count: 0, bytes: 0 }]));
  let bytes = 0;
  for (const { kind, file } of records) {
    const group = groups.get(kind);
    group.count++;
    group.bytes += file.size;
    bytes += file.size;
  }
  const rows = [...groups.values()].filter((group) => group.count);
  const codex = !!(groups.get('sessions').count || groups.get('archived_sessions').count);
  const claude = !!groups.get('projects').count;
  return { rows, bytes, codex, claude };
}
