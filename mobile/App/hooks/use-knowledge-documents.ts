// The person's knowledge documents for chat: the list, which ones are switched on, adding one,
// and checking every 8 seconds while one is still being read (as the web does).
import { useMutation, useQuery } from '@apollo/client/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  activeDocumentIds,
  anyProcessing,
  documentsSwitchedOff,
  nextSelection,
  seedSelection,
  type KnowledgeDocument,
} from '../libs/documents';
import { fileUpload } from '../libs/uploads';
import { GET_KNOWLEDGE_DOCUMENTS, UPLOAD_DOCUMENT } from '../services/graphql/operations';

const POLL_WHILE_PROCESSING_MS = 8000;

// initialSelection: the documents switched on before the chat existed (the new-chat screen).
// Left out, every ready document starts switched on, as on the web.
export function useKnowledgeDocuments(initialSelection: string[] | null = null) {
  const { data, loading, error, refetch, startPolling, stopPolling } = useQuery<{
    me: { id: string; documents: KnowledgeDocument[] | null };
  }>(GET_KNOWLEDGE_DOCUMENTS, { fetchPolicy: 'cache-and-network' });
  const [uploadMutation, { loading: uploading }] = useMutation<{
    uploadDocument: { success: boolean; message: string; documentId?: string | null };
  }>(UPLOAD_DOCUMENT);

  const documents = useMemo(() => data?.me?.documents ?? [], [data]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [seenReady, setSeenReady] = useState<Set<string>>(new Set());

  // The carried-over choice is applied once, to the first list that has documents in it.
  const seedRef = useRef(initialSelection);

  useEffect(() => {
    if (seedRef.current && documents.length > 0) {
      const seeded = seedSelection(seedRef.current, documents);
      seedRef.current = null;
      setSelected(seeded.selected);
      setSeenReady(seeded.seenReady);
      return;
    }
    const next = nextSelection(selected, seenReady, documents);
    setSelected(next.selected);
    setSeenReady(next.seenReady);
    // Only new server data changes the selection by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents]);

  const processing = anyProcessing(documents);
  useEffect(() => {
    if (processing) startPolling(POLL_WHILE_PROCESSING_MS);
    else stopPolling();
    return () => stopPolling();
  }, [processing, startPolling, stopPolling]);

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Resolves with the server's message; throws when the upload itself failed.
  const upload = useCallback(
    async (file: { uri: string; name: string; type: string }) => {
      const { data: result } = await uploadMutation({
        variables: { file: fileUpload(file.uri, file.name, file.type) },
      });
      if (!result?.uploadDocument.success) {
        throw new Error(result?.uploadDocument.message || 'The document was not added.');
      }
      refetch().catch(() => undefined);
      return result.uploadDocument.message;
    },
    [uploadMutation, refetch]
  );

  return {
    documents,
    loading: loading && !data,
    error,
    selected,
    toggle,
    upload,
    uploading,
    refetch,
    activeIds: activeDocumentIds(selected, documents),
    allSwitchedOff: documentsSwitchedOff(selected, documents),
  };
}
