// The chat's knowledge documents, as in the web's Context panel: add a PDF, text or Word file,
// see when it is ready, and switch documents on or off for the answers in this chat.
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../hooks/use-app-theme';
import {
  documentProblem,
  documentStatus,
  statusText,
  type KnowledgeDocument,
} from '../../libs/documents';
import { mimeTypeFor } from '../../libs/uploads';
import { Button } from '../ui/button';
import { useToast } from '../ui/toast';

interface KnowledgeSheetProps {
  visible: boolean;
  onClose: () => void;
  documents: KnowledgeDocument[];
  loading: boolean;
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onUpload: (file: { uri: string; name: string; type: string }) => Promise<string>;
  uploading: boolean;
}

export function KnowledgeSheet({
  visible,
  onClose,
  documents,
  loading,
  selected,
  onToggle,
  onUpload,
  uploading,
}: KnowledgeSheetProps) {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { showSuccess, showError } = useToast();
  const [problem, setProblem] = useState<string | null>(null);

  const pick = async () => {
    setProblem(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'text/plain',
          'text/markdown',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const name = asset.name || 'document';
      const file = {
        uri: asset.uri,
        name,
        type: asset.mimeType || mimeTypeFor(name, 'application/octet-stream'),
        size: asset.size ?? null,
      };
      const reason = documentProblem(file);
      if (reason) {
        setProblem(reason);
        return;
      }
      const message = await onUpload({ uri: file.uri, name: file.name, type: file.type });
      showSuccess('Document added', message || 'It is being read now.');
    } catch (error: any) {
      showError('The document was not added', error?.message || 'Try again.');
    }
  };

  const readyCount = documents.filter(
    (doc) => documentStatus(doc.status) === 'ready' && selected.has(doc.id)
  ).length;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        className="flex-1 bg-black/50"
        accessibilityLabel="Close knowledge documents"
        onPress={onClose}
      />
      <View
        testID="knowledge-sheet"
        className="max-h-[75%] rounded-t-3xl border-t border-edge bg-surface px-5 pt-4"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <View className="mb-3 flex-row items-center justify-between">
          <View>
            <Text accessibilityRole="header" className="text-lg font-bold text-ink">
              Knowledge
            </Text>
            <Text className="text-sm text-ink-muted">
              {readyCount === 0
                ? 'Answers use no documents'
                : `Answers use ${readyCount} document${readyCount === 1 ? '' : 's'}`}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="h-11 w-11 items-center justify-center">
            <Ionicons name="close" size={24} color={palette.inkMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView className="mb-3" contentContainerStyle={{ gap: 10 }}>
          {loading ? (
            <ActivityIndicator color={palette.accent} />
          ) : documents.length === 0 ? (
            <Text className="py-6 text-center text-sm text-ink-muted">
              No documents yet. Add one so answers can draw on it.
            </Text>
          ) : (
            documents.map((doc) => {
              const status = documentStatus(doc.status);
              const isReady = status === 'ready';
              return (
                <View
                  key={doc.id}
                  testID="knowledge-document"
                  className="flex-row items-center rounded-2xl border border-edge bg-field p-3">
                  <Ionicons
                    name={
                      status === 'failed'
                        ? 'alert-circle'
                        : status === 'ready'
                          ? 'document-text'
                          : 'time-outline'
                    }
                    size={20}
                    color={status === 'failed' ? palette.danger : palette.accent}
                  />
                  <View className="mx-3 flex-1">
                    <Text numberOfLines={1} className="text-sm font-semibold text-ink">
                      {doc.filename}
                    </Text>
                    <Text
                      className={`text-xs ${status === 'failed' ? 'text-danger' : 'text-ink-subtle'}`}>
                      {statusText(doc.status)}
                    </Text>
                  </View>
                  {isReady ? (
                    <Switch
                      value={selected.has(doc.id)}
                      onValueChange={() => onToggle(doc.id)}
                      accessibilityLabel={`Use ${doc.filename} in answers`}
                    />
                  ) : status === 'processing' ? (
                    <ActivityIndicator size="small" color={palette.inkSubtle} />
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>

        {problem ? (
          <Text accessibilityRole="alert" className="mb-2 text-sm text-danger">
            {problem}
          </Text>
        ) : null}
        <Button
          testID="knowledge-add"
          title={uploading ? 'Adding document...' : 'Add a document'}
          loading={uploading}
          disabled={uploading}
          onPress={pick}
        />
        <Text className="mt-2 text-center text-xs text-ink-subtle">
          PDF, TXT, MD, DOC or DOCX, up to 15 MB. Documents are kept for all your chats.
        </Text>
      </View>
    </Modal>
  );
}
