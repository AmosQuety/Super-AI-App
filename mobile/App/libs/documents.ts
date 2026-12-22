// Pure helpers for chat knowledge documents (the web's Context panel): which files can be added,
// what each status means, and which documents a message is sent with.

export type DocumentStatus = 'processing' | 'ready' | 'failed';

export interface KnowledgeDocument {
  id: string;
  filename: string;
  status: string;
  updatedAt?: string;
}

export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;

const ACCEPTED_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const ACCEPTED_EXTENSIONS = new Set(['pdf', 'txt', 'md', 'doc', 'docx']);

// The same list and size limit as the web uploader. Some phones report Markdown or Word files
// with an empty or generic type, so the file's extension also counts.
export function documentProblem(file: {
  name: string;
  type?: string | null;
  size?: number | null;
}): string | null {
  const extension = (file.name.split('.').pop() ?? '').toLowerCase();
  const typeOk = file.type ? ACCEPTED_TYPES.has(file.type) : false;
  if (!typeOk && !ACCEPTED_EXTENSIONS.has(extension)) {
    return 'Only PDF, TXT, MD, DOC and DOCX files can be added.';
  }
  if (typeof file.size === 'number' && file.size > MAX_DOCUMENT_BYTES) {
    return 'The document must be 15 MB or smaller.';
  }
  return null;
}

export function documentStatus(status: string): DocumentStatus {
  const value = status.toLowerCase();
  if (value === 'ready' || value === 'failed') return value;
  // Anything the server has not finished is shown as still working, never as ready.
  return 'processing';
}

export function statusText(status: string): string {
  const value = documentStatus(status);
  if (value === 'ready') return 'Ready';
  if (value === 'failed') return 'Could not be read';
  return 'Reading...';
}

export function anyProcessing(documents: KnowledgeDocument[]): boolean {
  return documents.some((doc) => documentStatus(doc.status) === 'processing');
}

// As on the web, a document that becomes ready while the chat is open is switched on; the
// person's own choices for documents already seen are kept.
export function nextSelection(
  selected: ReadonlySet<string>,
  seenReady: ReadonlySet<string>,
  documents: KnowledgeDocument[]
): { selected: Set<string>; seenReady: Set<string> } {
  const nextSelected = new Set<string>();
  const nextSeen = new Set(seenReady);
  for (const doc of documents) {
    if (documentStatus(doc.status) !== 'ready') continue;
    if (!seenReady.has(doc.id)) {
      nextSeen.add(doc.id);
      nextSelected.add(doc.id);
    } else if (selected.has(doc.id)) {
      nextSelected.add(doc.id);
    }
  }
  return { selected: nextSelected, seenReady: nextSeen };
}

// The ids a message is sent with: switched on and ready, nothing else.
export function activeDocumentIds(
  selected: ReadonlySet<string>,
  documents: KnowledgeDocument[]
): string[] {
  return documents
    .filter((doc) => selected.has(doc.id) && documentStatus(doc.status) === 'ready')
    .map((doc) => doc.id);
}

// True when the person has ready documents and switched every one of them off. The message is
// then sent with useDocuments: false, so the server searches no documents at all (an empty or
// missing list would otherwise mean "all of them").
export function documentsSwitchedOff(
  selected: ReadonlySet<string>,
  documents: KnowledgeDocument[]
): boolean {
  const ready = documents.filter((doc) => documentStatus(doc.status) === 'ready');
  return ready.length > 0 && activeDocumentIds(selected, documents).length === 0;
}

// The choice made on the new-chat screen travels to the chat as a route value: the ids that are
// on, joined by commas. An empty string means every document was switched off.
export function encodeSelection(ids: readonly string[]): string {
  return ids.join(',');
}

export function decodeSelection(value: string | string[] | undefined): string[] | null {
  const text = Array.isArray(value) ? value[0] : value;
  if (text === undefined) return null;
  return text.split(',').filter((id) => id.length > 0);
}

// Starts a chat with the choice carried over: the ready documents are marked as seen, and only
// those that were on stay on. A document still being read is not seen yet, so it is switched on
// when it becomes ready, as usual.
export function seedSelection(
  initial: readonly string[],
  documents: KnowledgeDocument[]
): { selected: Set<string>; seenReady: Set<string> } {
  const wanted = new Set(initial);
  const selected = new Set<string>();
  const seenReady = new Set<string>();
  for (const doc of documents) {
    if (documentStatus(doc.status) !== 'ready') continue;
    seenReady.add(doc.id);
    if (wanted.has(doc.id)) selected.add(doc.id);
  }
  return { selected, seenReady };
}
