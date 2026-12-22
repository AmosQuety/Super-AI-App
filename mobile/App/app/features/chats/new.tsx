// app/features/chats/new.tsx
import { gql } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatWelcome } from '../../../components/chat/chat-welcome';
import { KnowledgeButton } from '../../../components/chat/knowledge-button';
import { KnowledgeSheet } from '../../../components/chat/knowledge-sheet';
import { MessageComposer } from '../../../components/chat/message-composer';
import { useAuth } from '../../../hooks/use-auth';
import { useKnowledgeDocuments } from '../../../hooks/use-knowledge-documents';
import { titleFromMessage } from '../../../libs/chat-start';
import { encodeSelection } from '../../../libs/documents';

const CREATE_CHAT = gql`
  mutation CreateChat($userId: ID!, $title: String, $messages: [MessageInput!]!) {
    createChat(userId: $userId, title: $title, messages: $messages) {
      id
      title
      createdAt
      messages {
        id
        role
        content
        createdAt
      }
    }
  }
`;

export default function NewChatScreen() {
  const [message, setMessage] = useState('');
  const { user } = useAuth();
  // Two quick taps can arrive before the button re-renders as disabled; only one chat may be created.
  const isCreatingRef = useRef(false);

  const [createChat, { loading }] = useMutation<{ createChat: { id: string } }>(CREATE_CHAT);
  // Documents can be chosen before the first question; the choice goes with the new chat.
  const knowledge = useKnowledgeDocuments();
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);

  const startChat = async (text: string) => {
    const firstMessage = text.trim();
    if (!firstMessage) return;

    if (!user?.id) {
      Alert.alert('Authentication Required', 'Please sign in to create a chat');
      return;
    }

    if (isCreatingRef.current) return;
    isCreatingRef.current = true;
    // A suggested prompt is put in the box too, so it is not lost if creating the chat fails.
    setMessage(firstMessage);

    try {
      // The chat is created empty on purpose: the chat screen sends the first message through
      // sendMessageWithResponse, which saves it and asks for the reply. Seeding it here as well
      // would store the message twice and show it to the model twice.
      const result = await createChat({
        variables: {
          userId: user.id,
          title: titleFromMessage(firstMessage),
          messages: [],
        },
        refetchQueries: ['GetChats', 'RecentChats'],
      });

      if (result.data?.createChat) {
        router.replace({
          pathname: '/features/chats/[id]',
          params: {
            id: result.data.createChat.id,
            firstMessage,
            // Only when there are documents to choose from; otherwise the chat starts as usual.
            ...(knowledge.documents.length > 0 && {
              documents: encodeSelection(knowledge.activeIds),
            }),
          },
        });
      } else {
        isCreatingRef.current = false;
      }
    } catch (error: any) {
      // Nothing was created, so let the user try again.
      isCreatingRef.current = false;
      console.error('Error creating chat:', error);
      Alert.alert('Error', error.message || 'Failed to create chat');
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} className="flex-1 bg-page">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <ChatWelcome onSuggestionPress={startChat} disabled={loading} />
        </ScrollView>
        <MessageComposer
          accessory={
            <KnowledgeButton
              activeCount={knowledge.activeIds.length}
              onPress={() => setKnowledgeOpen(true)}
            />
          }
          value={message}
          onChangeText={setMessage}
          onSend={() => startChat(message)}
          isSending={loading}
        />
      </KeyboardAvoidingView>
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
    </SafeAreaView>
  );
}
