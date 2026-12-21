// app/features/account/voice-id.tsx
// Voice ID: record a voice sample to sign in with your voice (and to clone it in Voice tools),
// re-record it, or remove it, as in the web app's settings.
import { useMutation, useQuery } from '@apollo/client/react';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Button } from '../../../components/ui/button';
import { useToast } from '../../../components/ui/toast';
import { VoiceRecorder } from '../../../components/voice/voice-recorder';
import { useSaveFailureToast } from '../../../hooks/use-account-save';
import { useAppTheme } from '../../../hooks/use-app-theme';
import { deviceFileUpload } from '../../../libs/uploads';
import { ENROLMENT_PASSAGE } from '../../../libs/voice-id';
import {
  BIOMETRIC_STATUS,
  REGISTER_VOICE,
  REMOVE_VOICE,
} from '../../../services/graphql/operations';

interface BiometricStatus {
  me: { id: string; hasFaceRegistered?: boolean | null; hasVoiceRegistered?: boolean | null };
}

interface VoiceResult {
  success: boolean;
  message?: string | null;
  error?: string | null;
}

export default function VoiceIdScreen() {
  const { palette } = useAppTheme();
  const { showSuccess, showError } = useToast();
  const showSaveFailure = useSaveFailureToast();
  const [recording, setRecording] = useState(false);

  const { data, loading, refetch } = useQuery<BiometricStatus>(BIOMETRIC_STATUS, {
    fetchPolicy: 'cache-and-network',
  });
  const [registerVoice, { loading: saving }] = useMutation<{ registerVoice: VoiceResult }>(
    REGISTER_VOICE
  );
  const [removeVoice, { loading: removing }] = useMutation<{ removeVoice: VoiceResult }>(
    REMOVE_VOICE
  );

  const hasVoice = data?.me?.hasVoiceRegistered === true;

  const onRecorded = async (uri: string) => {
    try {
      const { data: result } = await registerVoice({
        variables: { referenceAudio: deviceFileUpload(uri, 'voice', 'audio/m4a') },
      });
      if (result?.registerVoice.success) {
        setRecording(false);
        showSuccess(
          hasVoice ? 'Voice ID updated' : 'Voice ID is on',
          'You can sign in with your voice.'
        );
        refetch().catch(() => undefined);
      } else {
        // The server's own text here is the voice engine's; keep it out of the message.
        console.log('Voice ID setup refused:', result?.registerVoice.error);
        showError('Voice ID was not set up', 'Record again somewhere quiet, speaking clearly.');
      }
    } catch (error) {
      showSaveFailure('Voice ID was not set up', error);
    }
  };

  const confirmRemove = () => {
    Alert.alert(
      'Remove Voice ID?',
      'Your voice sample is deleted. You will sign in with your password instead, and voice cloning will need a new sample.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const { data: result } = await removeVoice();
              if (result?.removeVoice.success) {
                showSuccess('Voice ID removed');
                refetch().catch(() => undefined);
              } else {
                showError('Voice ID is still on', result?.removeVoice.message || 'Try again.');
              }
            } catch (error) {
              showSaveFailure('Voice ID is still on', error);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-6">
      <View className="rounded-2xl border border-edge bg-surface p-5">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center">
            <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-action/15">
              <Ionicons name="mic" size={22} color={palette.accent} />
            </View>
            <View className="flex-1">
              <Text accessibilityRole="header" className="text-lg font-bold text-ink">
                Voice ID
              </Text>
              <Text className="text-sm text-ink-muted">Sign in by reading a code aloud</Text>
            </View>
          </View>
          {loading && !data ? null : (
            <View
              testID="voice-id-status"
              className={`rounded-full px-3 py-1 ${hasVoice ? 'bg-success/10' : 'bg-raised'}`}>
              <Text
                className={`text-xs font-semibold ${hasVoice ? 'text-success' : 'text-ink-muted'}`}>
                {hasVoice ? 'On' : 'Off'}
              </Text>
            </View>
          )}
        </View>

        {recording ? (
          <View className="mt-5">
            <Text className="mb-2 text-sm font-semibold text-ink">Read this aloud:</Text>
            <View className="mb-4 rounded-xl border border-edge bg-field p-4">
              <Text testID="voice-id-passage" className="text-base leading-6 text-ink">
                {ENROLMENT_PASSAGE}
              </Text>
            </View>
            <VoiceRecorder
              submitLabel={hasVoice ? 'Save new voice' : 'Turn on Voice ID'}
              busy={saving}
              minSeconds={5}
              onSubmit={onRecorded}
              onCancel={() => setRecording(false)}
            />
          </View>
        ) : (
          <View className="mt-5">
            <View className="flex-row rounded-xl border border-edge bg-field p-4">
              <Ionicons name="shield-checkmark" size={18} color={palette.accent} />
              <Text className="ml-3 flex-1 text-sm text-ink-muted">
                A short recording of you reading a passage is sent to the voice service to make a
                voice print. It is also the voice Voice tools uses for cloning. Your password always
                works.
              </Text>
            </View>
            {hasVoice ? (
              <>
                <Button
                  testID="voice-id-update"
                  title="Record again"
                  variant="outline"
                  className="mt-4"
                  disabled={removing}
                  onPress={() => setRecording(true)}
                />
                <Button
                  testID="voice-id-remove"
                  title="Remove Voice ID"
                  variant="destructive"
                  className="mt-3"
                  loading={removing}
                  disabled={removing}
                  onPress={confirmRemove}
                />
              </>
            ) : (
              <Button
                testID="voice-id-setup"
                title="Set up Voice ID"
                className="mt-4"
                onPress={() => setRecording(true)}
              />
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
