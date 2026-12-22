// app/features/voice/clone.tsx
// Voice cloning, as in the web's Voice Lab: with a saved voice sample (Voice ID), type text and
// get it back spoken in that voice. Without one, the person first records a sample after
// confirming it is their own voice or that they have the speaker's permission.
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Button } from '../../../components/ui/button';
import { PageHeading } from '../../../components/ui/page-heading';
import { useToast } from '../../../components/ui/toast';
import { VoiceRecorder } from '../../../components/voice/voice-recorder';
import { useSaveFailureToast } from '../../../hooks/use-account-save';
import { useAppTheme } from '../../../hooks/use-app-theme';
import { deviceFileUpload } from '../../../libs/uploads';
import {
  CLONE_POLL_INTERVAL_MS,
  CLONE_POLL_LIMIT_MS,
  ENROLMENT_PASSAGE,
  MAX_CLONE_TEXT_LENGTH,
  canCloneText,
  cloneJobState,
  restoreCloneTask,
  type CloneTaskRecord,
  type VoiceJobStatus,
} from '../../../libs/voice-id';
import {
  BIOMETRIC_STATUS,
  CLONE_VOICE,
  GET_VOICE_CLONE_TASK,
  GET_VOICE_JOB_STATUS,
  REGISTER_VOICE,
} from '../../../services/graphql/operations';

type JobView =
  | { kind: 'idle' }
  | { kind: 'working'; message: string }
  | { kind: 'done'; audioUrl: string }
  | { kind: 'failed'; message: string };

export default function VoiceCloneScreen() {
  const { palette, gradients } = useAppTheme();
  const client = useApolloClient();
  const { showSuccess, showError } = useToast();
  const showSaveFailure = useSaveFailureToast();
  const { taskId: taskIdParam } = useLocalSearchParams<{ taskId?: string }>();
  const taskId = Array.isArray(taskIdParam) ? taskIdParam[0] : taskIdParam;

  const { data: status, refetch: refetchStatus } = useQuery<{
    me: { id: string; hasVoiceRegistered?: boolean | null };
  }>(BIOMETRIC_STATUS, { fetchPolicy: 'cache-and-network' });
  const hasVoice = status?.me?.hasVoiceRegistered === true;

  const [consent, setConsent] = useState(false);
  const [text, setText] = useState('');
  const [job, setJob] = useState<JobView>({ kind: 'idle' });
  const [playing, setPlaying] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);
  // The job being followed; a newer one (or leaving the screen) stops the older loop.
  const followingRef = useRef<string | null>(null);

  const [registerVoice, { loading: registering }] = useMutation<{
    registerVoice: { success: boolean; error?: string | null };
  }>(REGISTER_VOICE);
  const [cloneVoice, { loading: starting }] = useMutation<{
    cloneVoice: { success: boolean; jobId?: string | null; error?: string | null };
  }>(CLONE_VOICE);

  useEffect(() => {
    return () => {
      followingRef.current = null;
      soundRef.current?.unloadAsync().catch(() => undefined);
    };
  }, []);

  const follow = useCallback(
    async (jobId: string) => {
      followingRef.current = jobId;
      setJob({ kind: 'working', message: 'Making your voice. This can take a minute or two.' });
      const startedAt = Date.now();
      while (followingRef.current === jobId) {
        if (Date.now() - startedAt > CLONE_POLL_LIMIT_MS) {
          setJob({
            kind: 'failed',
            message: 'This is taking too long. It will be on AI tasks when it finishes.',
          });
          return;
        }
        try {
          const { data } = await client.query<{ getVoiceJobStatus: VoiceJobStatus }>({
            query: GET_VOICE_JOB_STATUS,
            variables: { jobId },
            fetchPolicy: 'network-only',
          });
          if (followingRef.current !== jobId) return;
          if (data?.getVoiceJobStatus) {
            const state = cloneJobState(data.getVoiceJobStatus);
            if (state.kind !== 'working') {
              setJob(state);
              if (state.kind === 'done') showSuccess('Your cloned voice is ready');
              return;
            }
            setJob(state);
          }
        } catch {
          // A dropped request is retried on the next round.
        }
        await new Promise((resolve) => setTimeout(resolve, CLONE_POLL_INTERVAL_MS));
      }
    },
    [client, showSuccess]
  );

  // Opened from AI tasks: pick the job up again.
  const { data: taskData } = useQuery<{ task: CloneTaskRecord | null }>(GET_VOICE_CLONE_TASK, {
    variables: { id: taskId },
    skip: !taskId,
    fetchPolicy: 'network-only',
  });
  useEffect(() => {
    const restored = restoreCloneTask(taskData?.task);
    if (!restored) return;
    if (restored.text) setText(restored.text);
    if (restored.failed) {
      setJob({ kind: 'failed', message: 'This voice could not be made. Try again.' });
    } else {
      void follow(restored.jobId);
    }
  }, [taskData, follow]);

  const onSampleRecorded = async (uri: string) => {
    try {
      const { data } = await registerVoice({
        variables: { referenceAudio: deviceFileUpload(uri, 'voice', 'audio/m4a') },
      });
      if (data?.registerVoice.success) {
        showSuccess('Voice sample saved', 'Now type what the voice should say.');
        refetchStatus().catch(() => undefined);
      } else {
        console.log('Voice sample refused:', data?.registerVoice.error);
        showError('The sample was not saved', 'Record again somewhere quiet, speaking clearly.');
      }
    } catch (error) {
      showSaveFailure('The sample was not saved', error);
    }
  };

  const start = async () => {
    if (!canCloneText(text) || starting) return;
    await soundRef.current?.unloadAsync().catch(() => undefined);
    setPlaying(false);
    try {
      const { data } = await cloneVoice({ variables: { text: text.trim() } });
      const jobId = data?.cloneVoice.jobId;
      if (data?.cloneVoice.success && jobId) {
        void follow(jobId);
      } else {
        console.log('Voice clone refused:', data?.cloneVoice.error);
        setJob({ kind: 'failed', message: 'The voice service did not start. Try again shortly.' });
      }
    } catch (error) {
      showSaveFailure('Could not start', error);
    }
  };

  const togglePlay = async () => {
    if (job.kind !== 'done') return;
    try {
      if (playing && soundRef.current) {
        await soundRef.current.stopAsync();
        setPlaying(false);
        return;
      }
      await soundRef.current?.unloadAsync();
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const { sound } = await Audio.Sound.createAsync({ uri: job.audioUrl }, { shouldPlay: true });
      soundRef.current = sound;
      setPlaying(true);
      sound.setOnPlaybackStatusUpdate((playback) => {
        if (playback.isLoaded && playback.didJustFinish) setPlaying(false);
      });
    } catch {
      setPlaying(false);
      showError('Could not play the voice');
    }
  };

  const working = job.kind === 'working' || starting;

  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-4 pb-10">
      <PageHeading
        title="Voice Clone"
        subtitle="Type something and hear it in your own voice."
        colors={gradients.voiceText}
      />

      {!status ? (
        <View className="items-center py-10">
          <ActivityIndicator color={palette.accent} />
        </View>
      ) : !hasVoice ? (
        <View
          testID="voice-clone-sample"
          className="mt-5 rounded-3xl border border-edge bg-surface p-5">
          <Text className="text-lg font-bold text-ink">First, a voice sample</Text>
          <Text className="mt-1 text-sm text-ink-muted">
            Cloning needs about 15 seconds of the voice. The sample is also used for Voice ID
            sign-in, and you can remove it in Profile at any time.
          </Text>
          <View className="mt-4 flex-row items-center rounded-xl border border-edge bg-field p-4">
            <Text className="mr-3 flex-1 text-sm text-ink">
              This is my own voice, or I have the speaker&apos;s permission to clone it.
            </Text>
            <Switch
              testID="voice-clone-consent"
              value={consent}
              onValueChange={setConsent}
              accessibilityLabel="I confirm this is my own voice or I have the speaker's permission"
            />
          </View>
          {consent ? (
            <View className="mt-4">
              <Text className="mb-2 text-sm font-semibold text-ink">Read this aloud:</Text>
              <View className="mb-4 rounded-xl border border-edge bg-field p-4">
                <Text className="text-base leading-6 text-ink">{ENROLMENT_PASSAGE}</Text>
              </View>
              <VoiceRecorder
                submitLabel="Save voice sample"
                busy={registering}
                minSeconds={5}
                onSubmit={onSampleRecorded}
              />
            </View>
          ) : null}
        </View>
      ) : (
        <View className="mt-5 rounded-3xl border border-edge bg-surface p-5">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-xl font-bold text-ink">What should it say?</Text>
            <Text className="text-xs text-ink-muted">
              {text.length}/{MAX_CLONE_TEXT_LENGTH}
            </Text>
          </View>
          <TextInput
            testID="voice-clone-text"
            multiline
            value={text}
            onChangeText={setText}
            maxLength={MAX_CLONE_TEXT_LENGTH}
            editable={!working}
            placeholder="Type the words to hear in your voice..."
            placeholderTextColor={palette.inkSubtle}
            accessibilityLabel="Text to speak in your cloned voice"
            className="min-h-[120px] rounded-2xl border-2 border-edge bg-field p-4 text-base leading-6 text-ink"
            style={{ textAlignVertical: 'top' }}
          />
          <Button
            testID="voice-clone-start"
            title="Speak in my voice"
            className="mt-4"
            loading={working}
            disabled={!canCloneText(text) || working}
            onPress={start}
          />

          {job.kind === 'working' ? (
            <View accessibilityLiveRegion="polite" className="mt-4 flex-row items-center">
              <ActivityIndicator color={palette.accent} />
              <Text className="ml-3 flex-1 text-sm text-ink-muted">{job.message}</Text>
            </View>
          ) : null}
          {job.kind === 'failed' ? (
            <Text accessibilityRole="alert" className="mt-4 text-sm text-danger">
              {job.message}
            </Text>
          ) : null}
          {job.kind === 'done' ? (
            <Button
              testID="voice-clone-play"
              title={playing ? 'Stop' : 'Play'}
              variant="outline"
              className="mt-4"
              onPress={togglePlay}
            />
          ) : null}
        </View>
      )}

      {hasVoice ? (
        <View className="mt-4 flex-row items-start px-1">
          <Ionicons name="information-circle-outline" size={16} color={palette.inkSubtle} />
          <Text className="ml-2 flex-1 text-xs text-ink-subtle">
            The voice comes from your Voice ID sample. To use a different sample, record again in
            Profile, Voice ID.
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}
