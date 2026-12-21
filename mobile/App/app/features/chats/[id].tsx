// app/features/chats/[id].tsx - PROFESSIONAL STYLED VERSION
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Pressable,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { gql } from '@apollo/client';
import { useQuery, useMutation } from '@apollo/client/react';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useFilePicker } from '../../../hooks/use-file-picker';
import { FileProcessor } from '../../../services/file-processor';
import {
  claimFirstMessage,
  describeLoadFailure,
  describeSendFailure,
  findSavedExchange,
  isPendingMessage,
  savedContentFor,
  type SendFailure,
} from '../../../libs/chat-start';
import { useAppTheme } from '../../../hooks/use-app-theme';
import { ChatWelcome } from '../../../components/chat/chat-welcome';
import { GradientFill } from '../../../components/brand/gradient-fill';
import { useToast } from '../../../components/ui/toast';
import { KnowledgeSheet } from '../../../components/chat/knowledge-sheet';
import { useKnowledgeDocuments } from '../../../hooks/use-knowledge-documents';

// GraphQL operations
const DELETE_MESSAGE = gql`
  mutation DeleteMessage($messageId: ID!) {
    deleteMessage(messageId: $messageId)
  }
`;

const GET_CHAT_HISTORY = gql`
  query GetChatHistory($chatId: ID!, $limit: Int, $offset: Int) {
    chatHistory(chatId: $chatId, limit: $limit, offset: $offset) {
      messages {
        id
        role
        content
        imageUrl
        fileName
        fileUri
        fileMimeType
        createdAt
      }
      hasMore
    }
  }
`;

const SEND_MESSAGE_WITH_RESPONSE = gql`
  mutation SendMessageWithResponse(
    $chatId: ID!
    $content: String!
    $imageUrl: String
    $fileName: String
    $fileUri: String
    $fileMimeType: String
    $activeDocumentIds: [ID!]
  ) {
    sendMessageWithResponse(
      chatId: $chatId
      content: $content
      imageUrl: $imageUrl
      fileName: $fileName
      fileUri: $fileUri
      fileMimeType: $fileMimeType
      activeDocumentIds: $activeDocumentIds
    ) {
      userMessage {
        id
        role
        content
        imageUrl
        fileName
        fileUri
        fileMimeType
        createdAt
      }
      aiMessage {
        id
        role
        content
        createdAt
      }
      usedCustomResponse
    }
  }
`;

type Message = {
  id: string;
  role: string;
  content: string;
  imageUrl?: string;
  fileName?: string;
  fileUri?: string;
  fileMimeType?: string;
  createdAt: string;
};

interface FileInfo {
  uri: string;
  name: string;
  type: string;
  size: number;
}

interface ProcessedFile {
  type: 'text' | 'image' | 'document';
  content: string;
  fileUrl?: string;
  metadata: any;
  needsBackendProcessing: boolean;
}

function ChatDetailScreen() {
  const { palette, gradients } = useAppTheme();
  const { id, firstMessage: firstMessageParam } = useLocalSearchParams();
  const chatId = Array.isArray(id) ? id[0] : id;
  const firstMessage = Array.isArray(firstMessageParam) ? firstMessageParam[0] : firstMessageParam;
  const [message, setMessage] = useState('');
  const [attachedFile, setAttachedFile] = useState<FileInfo | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const [allMessages, setAllMessages] = useState<Message[]>([]);
  // Read inside deliver without making it change on every message.
  const allMessagesRef = useRef<Message[]>([]);
  allMessagesRef.current = allMessages;
  const [isSending, setIsSending] = useState(false);
  // Synchronous twin of isSending: two taps can arrive before a re-render disables the button.
  const isSendingRef = useRef(false);
  const [failedSend, setFailedSend] = useState<{
    text: string;
    file: FileInfo | null;
    failure: SendFailure;
    // Messages already on screen when it was sent, so Retry can tell what the server added.
    knownIds: ReadonlySet<string>;
  } | null>(null);
  const [isProcessingFile, setIsProcessingFile] = useState(false);

  const { pickFile } = useFilePicker();
  const knowledge = useKnowledgeDocuments();
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  // Read when a message is sent, so deliver does not change each time a document is switched.
  const activeDocIdsRef = useRef<string[]>([]);
  activeDocIdsRef.current = knowledge.activeIds;

  // Get initial messages
  const { data, loading, error, refetch, fetchMore } = useQuery<{
    chatHistory: { messages: Message[]; hasMore: boolean };
  }>(GET_CHAT_HISTORY, {
    variables: { chatId, limit: 50, offset: 0 },
    skip: !chatId,
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: false,
  });

  useEffect(() => {
    // History that arrives while a message is in flight would erase it from the screen.
    if (data?.chatHistory?.messages && !isSendingRef.current) {
      setAllMessages(data.chatHistory.messages);
    }
  }, [data?.chatHistory?.messages]);

  const [sendMessageWithResponse] = useMutation<{
    sendMessageWithResponse: {
      userMessage: Message;
      aiMessage: Message;
      usedCustomResponse: boolean;
    };
  }>(SEND_MESSAGE_WITH_RESPONSE);

  const [deleteMessageMutation] = useMutation<{ deleteMessage: boolean }>(DELETE_MESSAGE);
  const { showSuccess, showError } = useToast();
  // Ids being deleted right now, so a second long press cannot send a second delete.
  const deletingIdsRef = useRef(new Set<string>());

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (deletingIdsRef.current.has(messageId)) return;
      deletingIdsRef.current.add(messageId);
      try {
        const { data: result } = await deleteMessageMutation({ variables: { messageId } });
        if (!result?.deleteMessage) throw new Error('The server did not delete the message');
        setAllMessages((prev) => prev.filter((msg) => msg.id !== messageId));
        // History cached for this chat still holds the message; read it again next time.
        refetch().catch(() => undefined);
        showSuccess('Message deleted');
      } catch (error) {
        console.warn('Deleting a message failed:', error);
        showError('Could not delete the message', 'Check your connection and try again.');
      } finally {
        deletingIdsRef.current.delete(messageId);
      }
    },
    [deleteMessageMutation, refetch, showSuccess, showError]
  );

  // Long press on a message: copy its text, or delete it from the chat for good (as on the web,
  // but the web only hides it until the page reloads; here the server deletes it).
  const openMessageActions = useCallback(
    (item: Message) => {
      if (isPendingMessage(item.id)) return;
      const buttons: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] =
        [];
      if (item.content) {
        buttons.push({
          text: 'Copy',
          onPress: () => {
            Clipboard.setStringAsync(item.content)
              .then(() => showSuccess('Copied'))
              .catch(() => showError('Could not copy the message'));
          },
        });
      }
      buttons.push({
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          Alert.alert('Delete this message?', 'It is removed from this chat for good.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => void deleteMessage(item.id),
            },
          ]);
        },
      });
      buttons.push({ text: 'Cancel', style: 'cancel' });
      Alert.alert(item.role === 'user' ? 'Your message' : 'Assistant reply', undefined, buttons);
    },
    [deleteMessage, showSuccess, showError]
  );

  const hasMore = data?.chatHistory?.hasMore || false;

  // Why the chat could not be opened, if it could not. A chat that no longer exists has nothing
  // to send to, so its composer is hidden; any other failure offers Try again.
  const loadFailure = error && allMessages.length === 0 ? describeLoadFailure(error) : null;
  const chatIsGone = loadFailure !== null && !loadFailure.canRetry;

  // Auto-scroll when new messages arrive
  useEffect(() => {
    if (allMessages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [allMessages.length]);

  const handleAttachFile = async () => {
    if (isProcessingFile || isSending) return;

    try {
      setIsProcessingFile(true);
      const fileInfo = await pickFile();

      if (fileInfo) {
        console.log('📎 File selected:', fileInfo);

        const maxSize = 10 * 1024 * 1024;
        if (fileInfo.size > maxSize) {
          Alert.alert('File Too Large', 'Please select a file smaller than 10MB');
          return;
        }

        const allowedTypes = [
          'image/jpeg',
          'image/png',
          'image/jpg',
          'application/pdf',
          'text/plain',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];

        if (!allowedTypes.includes(fileInfo.type)) {
          Alert.alert('Unsupported File Type', 'Please select an image, PDF, or document file');
          return;
        }

        setAttachedFile(fileInfo);
        console.log('✅ File attached successfully');
      }
    } catch (error: any) {
      console.error('❌ File picker error:', error);
      Alert.alert('Error', 'Failed to pick file. Please try again.');
    } finally {
      setIsProcessingFile(false);
    }
  };

  const removeAttachedFile = () => {
    setAttachedFile(null);
    console.log('🗑️ File attachment removed');
  };

  // Sends one message and shows the reply. Used for typed messages, for the first message of a
  // new chat and for Retry, so there is a single place that talks to the server.
  const deliver = useCallback(
    async (userMessage: string, currentFile: FileInfo | null) => {
      if (!chatId || isSendingRef.current) return;
      isSendingRef.current = true;
      setIsSending(true);
      setFailedSend(null);

      const tempId = `temp-${Date.now()}`;
      const knownIds = new Set(allMessagesRef.current.map((msg) => msg.id));
      try {
        const tempUserMessage: Message = {
          id: tempId,
          role: 'user',
          content: userMessage || `📎 ${currentFile?.name}`,
          createdAt: new Date().toISOString(),
          ...(currentFile && {
            fileName: currentFile.name,
            fileMimeType: currentFile.type,
          }),
        };

        setAllMessages((prev) => [...prev, tempUserMessage]);

        let processedFile: ProcessedFile | null = null;

        if (currentFile) {
          try {
            console.log('🔄 Processing file...');
            processedFile = await FileProcessor.processFileForAI(currentFile);
            console.log('✅ File processed:', processedFile);
          } catch (fileError: any) {
            console.error('❌ File processing error:', fileError);
            Alert.alert(
              'File Processing Failed',
              'The file could not be processed, but your message will still be sent.'
            );
          }
        }

        const messagePayload = {
          chatId,
          content: userMessage || '',
          ...(activeDocIdsRef.current.length > 0 && {
            activeDocumentIds: activeDocIdsRef.current,
          }),
          ...(processedFile &&
            processedFile.fileUrl && {
              imageUrl: processedFile.type === 'image' ? processedFile.fileUrl : undefined,
              fileName: processedFile.metadata.fileName,
              fileUri: processedFile.fileUrl,
              fileMimeType: processedFile.metadata.mimeType,
            }),
        };

        const { data: responseData } = await sendMessageWithResponse({
          variables: messagePayload,
        });

        if (responseData?.sendMessageWithResponse) {
          const {
            userMessage: realUserMsg,
            aiMessage,
            usedCustomResponse,
          } = responseData.sendMessageWithResponse;

          console.log(usedCustomResponse ? '✅ Used custom response' : '🤖 Used Gemini AI');

          setAllMessages((prev) => {
            const withoutTemp = prev.filter((msg) => msg.id !== tempId);
            return [...withoutTemp, realUserMsg, aiMessage];
          });
        }
      } catch (error: unknown) {
        // The failure is shown in the chat with a Retry, so the user is told what happened
        // without losing the message. A retry sends it again, which is the only way it is resent.
        console.warn('Sending a message failed:', error);
        setAllMessages((prev) => prev.filter((msg) => msg.id !== tempId));
        setFailedSend({
          text: userMessage,
          file: currentFile,
          failure: describeSendFailure(error),
          knownIds,
        });
      } finally {
        isSendingRef.current = false;
        setIsSending(false);
      }
    },
    [chatId, sendMessageWithResponse]
  );

  const sendMessage = useCallback(async () => {
    const hasMessage = message.trim().length > 0;
    const hasFile = attachedFile !== null;

    if (!hasMessage && !hasFile) {
      Alert.alert('Empty Message', 'Please enter a message or attach a file');
      return;
    }

    if (!chatId || isSendingRef.current) return;

    const userMessage = message.trim();
    const currentFile = attachedFile;

    setMessage('');
    setAttachedFile(null);
    await deliver(userMessage, currentFile);
  }, [message, chatId, attachedFile, deliver]);

  // The send may have failed only on the way back, after the server saved the message and its
  // reply. Retry looks at the fresh history first and shows that exchange instead of sending the
  // message a second time. If the check itself fails, it sends again, as before.
  const retryFailedSend = useCallback(async () => {
    if (!failedSend || isSendingRef.current) return;
    const pending = failedSend;
    isSendingRef.current = true;
    setIsSending(true);
    let alreadySaved = false;
    try {
      const { data: fresh } = await refetch();
      const history = fresh?.chatHistory?.messages ?? [];
      const saved = findSavedExchange(
        history,
        pending.knownIds,
        savedContentFor(pending.text, pending.file?.name)
      );
      if (saved) {
        alreadySaved = true;
        setAllMessages(history);
        setFailedSend(null);
      }
    } catch {
      // Could not check; sending again below is the old behaviour.
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
    if (!alreadySaved) await deliver(pending.text, pending.file);
  }, [failedSend, deliver, refetch]);

  // A new chat arrives with its first message in the route. It is sent here, once.
  const deliverRef = useRef(deliver);
  deliverRef.current = deliver;
  useEffect(() => {
    const text = firstMessage?.trim();
    if (!chatId || !text) return;
    if (!claimFirstMessage(chatId)) return;
    void deliverRef.current(text, null);
  }, [chatId, firstMessage]);

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';
    const isTemp = isPendingMessage(item.id);

    return (
      <View className={`mx-4 my-2 flex-row text-lg ${isUser ? 'justify-end' : 'justify-start'}`}>
        {/* AI Avatar */}
        {!isUser && (
          <View
            testID="chat-avatar-assistant"
            accessible
            accessibilityLabel="Assistant"
            className="mr-2 mt-1 h-8 w-8 items-center justify-center rounded-full bg-action">
            <Ionicons name="sparkles" size={16} color="white" />
          </View>
        )}

        <Pressable
          testID="chat-message"
          onLongPress={isTemp ? undefined : () => openMessageActions(item)}
          delayLongPress={350}
          accessibilityHint={isTemp ? undefined : 'Long press to copy or delete'}
          accessibilityActions={
            isTemp
              ? undefined
              : [
                  { name: 'longpress', label: 'Copy or delete' },
                  { name: 'activate', label: 'Copy or delete' },
                ]
          }
          onAccessibilityAction={() => {
            if (!isTemp) openMessageActions(item);
          }}
          className={`max-w-[75%] rounded-2xl px-4 py-3 ${
            isUser
              ? 'overflow-hidden rounded-br-md bg-action'
              : 'rounded-bl-md border border-edge bg-surface'
          } ${isTemp ? 'opacity-70' : ''}`}>
          {isUser && <GradientFill colors={gradients.action} direction="diagonal" />}

          {/* Image if present */}
          {item.imageUrl && (
            <Image
              source={{ uri: item.imageUrl }}
              className="mb-2 h-48 w-full rounded-xl"
              resizeMode="cover"
              style={{
                borderWidth: 1,
                borderColor: isUser ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.1)',
              }}
            />
          )}

          {/* File attachment */}
          {item.fileName && !item.imageUrl && (
            <View
              className={`mb-2 flex-row items-center rounded-lg p-2 ${
                isUser ? 'bg-white/20' : 'bg-raised'
              }`}>
              <Ionicons
                name="document-attach"
                size={14}
                color={isUser ? 'white' : palette.inkSubtle}
              />
              <Text
                className={`ml-2 flex-1 text-xs font-medium ${
                  isUser ? 'text-white' : 'text-ink-muted'
                }`}
                numberOfLines={1}>
                {item.fileName}
              </Text>
            </View>
          )}

          {/* Message content */}
          {item.content && (
            <Text
              className={`text-[15px] leading-5 ${isUser ? 'text-white' : 'text-ink'}`}
              style={{ fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto' }}>
              {item.content}
            </Text>
          )}

          {/* Timestamp */}
          <View className="mt-1 flex-row items-center justify-end">
            <Text className={`text-[11px] ${isUser ? 'text-white/80' : 'text-ink-subtle'}`}>
              {new Date(item.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>

            {isTemp && (
              <ActivityIndicator
                size="small"
                color={isUser ? 'white' : palette.inkSubtle}
                className="ml-2"
              />
            )}

            {isUser && !isTemp && (
              <Ionicons name="checkmark-done" size={14} color="white" style={{ marginLeft: 4 }} />
            )}
          </View>
        </Pressable>

        {/* User Avatar */}
        {isUser && (
          <View
            testID="chat-avatar-user"
            accessible
            accessibilityLabel="You"
            className="ml-2 mt-1 h-8 w-8 items-center justify-center rounded-full bg-action">
            <Ionicons name="person" size={16} color="white" />
          </View>
        )}
      </View>
    );
  };

  // What fills the list while there are no messages: the reason the chat did not open, a
  // spinner while it loads, or the welcome with its suggested prompts.
  const renderEmptyConversation = () => {
    if (isSending) return null;

    if (loadFailure) {
      return (
        <View className="flex-1 items-center justify-center py-20">
          <Text
            testID="chat-load-error"
            accessibilityRole="alert"
            className="px-8 text-center text-lg font-semibold text-ink-muted">
            {loadFailure.message}
          </Text>
          {loadFailure.canRetry ? (
            <TouchableOpacity
              testID="chat-load-retry"
              accessibilityRole="button"
              accessibilityLabel="Try opening the chat again"
              onPress={() => {
                refetch().catch(() => undefined);
              }}
              className="mt-4 min-h-[44px] items-center justify-center rounded-2xl bg-action px-8">
              <Text className="font-semibold text-white">Try again</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      );
    }

    if (loading) {
      return (
        <View
          accessible
          accessibilityLabel="Loading the conversation"
          className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      );
    }

    return <ChatWelcome onSuggestionPress={(text) => void deliver(text, null)} disabled={false} />;
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-page"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      {/* Messages List */}
      <FlatList
        ref={flatListRef}
        data={allMessages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        onEndReached={() => {
          if (hasMore && allMessages.length > 0 && !loading) {
            fetchMore({
              variables: { offset: allMessages.length },
            });
          }
        }}
        onEndReachedThreshold={0.1}
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: 16,
          flexGrow: 1,
        }}
        ListFooterComponent={
          isSending ? (
            <View
              testID="chat-thinking"
              accessible
              accessibilityLabel="Assistant is thinking"
              className="mx-4 my-2 flex-row items-center">
              <View className="mr-2 h-8 w-8 items-center justify-center rounded-full bg-action">
                <Ionicons name="sparkles" size={16} color="white" />
              </View>
              <View className="flex-row items-center rounded-2xl rounded-bl-md border border-edge bg-raised px-4 py-3">
                <ActivityIndicator size="small" color={palette.inkSubtle} />
                <Text className="ml-2 text-sm text-ink-subtle">Thinking…</Text>
              </View>
            </View>
          ) : null
        }
        ListEmptyComponent={renderEmptyConversation()}
      />

      {/* Failed send: say what happened and offer Retry */}
      {failedSend && (
        <View
          testID="chat-send-error"
          accessibilityRole="alert"
          className="mx-4 mb-2 flex-row items-center rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3">
          <Ionicons name="alert-circle" size={20} color={palette.danger} />
          <Text className="ml-2 flex-1 text-sm text-danger">{failedSend.failure.message}</Text>
          {failedSend.failure.canRetry ? (
            <TouchableOpacity
              testID="chat-retry"
              accessibilityRole="button"
              accessibilityLabel="Retry sending"
              onPress={retryFailedSend}
              disabled={isSending}
              className="ml-2 min-h-[44px] justify-center px-2">
              <Text className="text-sm font-semibold text-danger">Retry</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              onPress={() => setFailedSend(null)}
              className="ml-2 min-h-[44px] justify-center px-2">
              <Text className="text-sm font-semibold text-danger">Dismiss</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* File Attachment Preview */}
      {attachedFile && (
        <View className="mx-4 mb-2 rounded-2xl border border-edge bg-surface">
          {/* Success indicator */}
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <View className="mr-2 h-2 w-2 rounded-full bg-success" />
            <Text className="text-xs font-semibold text-success">Ready to send</Text>
          </View>

          {/* File card */}
          <View className="flex-row items-center px-4 pb-3">
            {/* File icon */}
            <View className="mr-3 rounded-xl bg-success/10 p-3">
              <Ionicons
                name={
                  attachedFile.type.startsWith('image/')
                    ? 'image'
                    : attachedFile.type === 'application/pdf'
                      ? 'document-text'
                      : 'document'
                }
                size={24}
                color={palette.success}
              />
            </View>

            {/* File info */}
            <View className="flex-1">
              <Text className="text-sm font-semibold text-ink" numberOfLines={1}>
                {attachedFile.name}
              </Text>
              <Text className="mt-0.5 text-xs text-ink-subtle">
                {attachedFile.type.split('/')[1].toUpperCase()} •{' '}
                {(attachedFile.size / 1024).toFixed(1)} KB
              </Text>
            </View>

            {/* Remove button */}
            <TouchableOpacity
              onPress={removeAttachedFile}
              disabled={isSending}
              className="ml-2 rounded-full bg-danger/10 p-2"
              activeOpacity={0.7}>
              <Ionicons name="close" size={18} color={palette.danger} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Input Area - FIXED FOR KEYBOARD. Not shown for a chat that no longer exists. */}
      {chatIsGone ? null : (
        <View className="mb-12 border-t border-edge bg-surface px-4 py-3">
          <TouchableOpacity
            testID="chat-knowledge"
            onPress={() => setKnowledgeOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={
              knowledge.activeIds.length > 0
                ? `Knowledge documents, ${knowledge.activeIds.length} in use`
                : 'Knowledge documents, none in use'
            }
            className="mb-2 min-h-[32px] flex-row items-center self-start rounded-full bg-raised px-3">
            <Ionicons name="library-outline" size={14} color={palette.inkMuted} />
            <Text className="ml-1.5 text-xs font-semibold text-ink-muted">
              {knowledge.activeIds.length > 0
                ? `Knowledge: ${knowledge.activeIds.length} on`
                : 'Knowledge'}
            </Text>
          </TouchableOpacity>
          <View className="flex-row items-end">
            {/* Attach Button */}
            <TouchableOpacity
              onPress={handleAttachFile}
              disabled={isSending || isProcessingFile}
              className="mb-2 mr-2">
              {isProcessingFile ? (
                <ActivityIndicator size="small" color={palette.accent} />
              ) : (
                <View className="h-10 w-10 items-center justify-center rounded-full bg-raised">
                  <Ionicons
                    name="add"
                    size={24}
                    color={isSending ? palette.inkSubtle : palette.inkMuted}
                  />
                </View>
              )}
            </TouchableOpacity>

            {/* Text Input */}
            <View className="mr-2 flex-1">
              <TextInput
                className="max-h-24 rounded-3xl bg-raised px-4 py-3 text-ink"
                placeholder={attachedFile ? 'Add a caption...' : 'Message AI...'}
                placeholderTextColor={palette.inkSubtle}
                value={message}
                onChangeText={setMessage}
                multiline
                maxLength={1000}
                editable={!isSending}
                style={{
                  fontSize: 15,
                  fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
                }}
              />
            </View>

            {/* Send Button */}
            <TouchableOpacity
              onPress={sendMessage}
              disabled={(!message.trim() && !attachedFile) || isSending}
              className={`mb-2 h-10 w-10 items-center justify-center rounded-full bg-action ${
                (message.trim() || attachedFile) && !isSending ? '' : 'opacity-50'
              }`}>
              {isSending ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Ionicons name="arrow-up" size={20} color="white" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}
      <KnowledgeSheet
        visible={knowledgeOpen}
        onClose={() => setKnowledgeOpen(false)}
        documents={knowledge.documents}
        loading={knowledge.loading}
        selected={knowledge.selected}
        onToggle={knowledge.toggle}
        onUpload={knowledge.upload}
        uploading={knowledge.uploading}
      />
    </KeyboardAvoidingView>
  );
}

export default ChatDetailScreen;
