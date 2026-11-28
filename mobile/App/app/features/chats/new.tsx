// app/features/chats/new.tsx - PROFESSIONAL STYLED VERSION
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { gql } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../hooks/use-auth';
import { Ionicons } from '@expo/vector-icons';
import { titleFromMessage } from '../../../libs/chat-start';
import { Button } from '../../../components/ui/button';
import { useAppTheme } from '../../../hooks/use-app-theme';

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
  const { palette } = useAppTheme();
  const [title, setTitle] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  const { user } = useAuth();
  // Two quick taps can arrive before the button re-renders as disabled; only one chat may be created.
  const isCreatingRef = useRef(false);

  const [createChat, { loading }] = useMutation<{ createChat: { id: string } }>(CREATE_CHAT);

  const handleCreateChat = async () => {
    if (!initialMessage.trim()) {
      Alert.alert('Empty Message', 'Please enter a message to start the conversation');
      return;
    }

    if (!user?.id) {
      Alert.alert('Authentication Required', 'Please sign in to create a chat');
      return;
    }

    if (isCreatingRef.current) return;
    isCreatingRef.current = true;
    const firstMessage = initialMessage.trim();

    try {
      // The chat is created empty on purpose: the chat screen sends the first message through
      // sendMessageWithResponse, which saves it and asks for the reply. Seeding it here as well
      // would store the message twice and show it to the model twice.
      const result = await createChat({
        variables: {
          userId: user.id,
          title: title.trim() || titleFromMessage(firstMessage),
          messages: [],
        },
        refetchQueries: ['GetChats', 'RecentChats'],
      });

      if (result.data?.createChat) {
        router.replace({
          pathname: '/features/chats/[id]',
          params: { id: result.data.createChat.id, firstMessage },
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
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 24 }}
          showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View className="mb-8">
            <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-accent/10">
              <Ionicons name="sparkles" size={32} color={palette.accent} />
            </View>
            <Text className="mb-2 text-3xl font-bold text-ink">New Conversation</Text>
            <Text className="text-base text-ink-subtle">Start chatting with AI assistant</Text>
          </View>

          {/* Title Input */}
          <View className="mb-6">
            <View className="mb-3 flex-row items-center">
              <Ionicons name="pricetag-outline" size={20} color={palette.inkSubtle} />
              <Text className="ml-2 text-base font-semibold text-ink-muted">Title (Optional)</Text>
            </View>
            <View className="overflow-hidden rounded-2xl border border-edge bg-field">
              <TextInput
                className="px-4 py-4 text-base text-ink"
                placeholder="e.g., Project Ideas, Daily Chat..."
                placeholderTextColor={palette.inkSubtle}
                value={title}
                onChangeText={setTitle}
                maxLength={100}
              />
            </View>
            <View className="mt-2 flex-row items-center justify-between px-1">
              <Text className="text-xs text-ink-subtle">
                Give your conversation a memorable name
              </Text>
              <Text className="text-xs text-ink-subtle">{title.length}/100</Text>
            </View>
          </View>

          {/* Message Input */}
          <View className="mb-6">
            <View className="mb-3 flex-row items-center">
              <Ionicons name="chatbubble-ellipses-outline" size={20} color={palette.inkSubtle} />
              <Text className="ml-2 text-base font-semibold text-ink-muted">
                Your Message <Text className="text-danger">*</Text>
              </Text>
            </View>
            <View className="overflow-hidden rounded-2xl border border-edge bg-field">
              <TextInput
                className="px-4 py-4 text-base text-ink"
                style={{
                  minHeight: 120,
                  textAlignVertical: 'top',
                }}
                placeholder="What would you like to discuss?&#10;&#10;Ask questions, share ideas, or request help with anything..."
                placeholderTextColor={palette.inkSubtle}
                value={initialMessage}
                onChangeText={setInitialMessage}
                multiline
                maxLength={1000}
              />
            </View>
            <View className="mt-2 flex-row items-center justify-between px-1">
              <Text className="text-xs text-ink-subtle">
                {initialMessage.trim() ? '✓ Ready to send' : 'Required to start'}
              </Text>
              <Text
                className={`text-xs ${
                  initialMessage.length > 900 ? 'text-tint-amber' : 'text-ink-subtle'
                }`}>
                {initialMessage.length}/1000
              </Text>
            </View>
          </View>

          {/* Suggestions */}
          <View className="mb-6">
            <Text className="mb-3 text-sm font-medium text-ink-muted">💡 Try asking about:</Text>
            <View className="flex-row flex-wrap">
              {['Code help', 'Writing tips', 'Learning topics', 'Creative ideas'].map(
                (suggestion, index) => (
                  <TouchableOpacity
                    key={index}
                    className="mb-2 mr-2 rounded-full bg-accent/10 px-4 py-2"
                    onPress={() => setInitialMessage(suggestion)}
                    activeOpacity={0.7}>
                    <Text className="text-sm font-medium text-accent">{suggestion}</Text>
                  </TouchableOpacity>
                )
              )}
            </View>
          </View>

          <View className="mt-4 gap-3">
            <Button
              title={loading ? 'Creating' : 'Start Conversation'}
              loading={loading}
              disabled={!initialMessage.trim() || loading}
              onPress={handleCreateChat}
            />
            <Button
              title="Cancel"
              variant="outline"
              disabled={loading}
              onPress={() => router.back()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
