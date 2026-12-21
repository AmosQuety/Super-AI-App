// Records a short voice sample with the microphone for Voice ID sign-in, Voice ID setup and
// voice cloning. The caller gets a file on the device (an .m4a in the app's cache).
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { useEffect, useRef, useState } from 'react';
import { Linking, Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { MAX_RECORDING_SECONDS, MIN_RECORDING_SECONDS, formatSeconds } from '../../libs/voice-id';
import { Button } from '../ui/button';

// Mono speech at 16 kHz in AAC: small uploads, and the rate speaker-recognition models use.
const SPEECH_RECORDING: Audio.RecordingOptions = {
  isMeteringEnabled: false,
  android: {
    extension: '.m4a',
    outputFormat: Audio.AndroidOutputFormat.MPEG_4,
    audioEncoder: Audio.AndroidAudioEncoder.AAC,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 64000,
  },
  ios: {
    extension: '.m4a',
    outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 64000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm', bitsPerSecond: 64000 },
};

type Phase = 'idle' | 'recording' | 'recorded';

interface VoiceRecorderProps {
  submitLabel: string;
  busy?: boolean;
  onSubmit: (uri: string) => void;
  onCancel?: () => void;
  maxSeconds?: number;
  minSeconds?: number;
}

export function VoiceRecorder({
  submitLabel,
  busy = false,
  onSubmit,
  onCancel,
  maxSeconds = MAX_RECORDING_SECONDS,
  minSeconds = MIN_RECORDING_SECONDS,
}: VoiceRecorderProps) {
  const { palette } = useAppTheme();
  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [seconds, setSeconds] = useState(0);
  const [uri, setUri] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Leaving the screen stops the microphone and any preview.
  useEffect(() => {
    return () => {
      recordingRef.current?.stopAndUnloadAsync().catch(() => undefined);
      soundRef.current?.unloadAsync().catch(() => undefined);
      Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => undefined);
    };
  }, []);

  const stop = async () => {
    const recording = recordingRef.current;
    if (!recording) return;
    recordingRef.current = null;
    try {
      await recording.stopAndUnloadAsync();
    } catch {
      // Stopping a recording that already ended throws; the file is still there.
    }
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => undefined);
    const fileUri = recording.getURI();
    const length = (await recording.getStatusAsync().catch(() => null))?.durationMillis;
    const recordedSeconds = length ? length / 1000 : seconds;
    if (!fileUri) {
      setPhase('idle');
      setProblem('Nothing was recorded. Try again.');
      return;
    }
    if (recordedSeconds < minSeconds) {
      setPhase('idle');
      setProblem(`Keep talking for at least ${minSeconds} seconds.`);
      return;
    }
    setUri(fileUri);
    setPhase('recorded');
  };

  const start = async () => {
    setProblem(null);
    setUri(null);
    setSeconds(0);
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        setPermissionBlocked(!permission.canAskAgain);
        setProblem('Xemora needs the microphone to hear your voice.');
        return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        SPEECH_RECORDING,
        (status) => {
          if (!status.isRecording) return;
          const elapsed = status.durationMillis / 1000;
          setSeconds(elapsed);
          if (elapsed >= maxSeconds) void stop();
        },
        250
      );
      recordingRef.current = recording;
      setPhase('recording');
    } catch (error) {
      console.warn('Starting a recording failed:', error);
      setProblem('The microphone could not start. Try again.');
      setPhase('idle');
    }
  };

  const togglePreview = async () => {
    if (!uri) return;
    try {
      if (playing && soundRef.current) {
        await soundRef.current.stopAsync();
        setPlaying(false);
        return;
      }
      await soundRef.current?.unloadAsync();
      const { sound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: true });
      soundRef.current = sound;
      setPlaying(true);
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) setPlaying(false);
      });
    } catch {
      setPlaying(false);
    }
  };

  return (
    <View testID="voice-recorder">
      <View className="items-center rounded-2xl border border-edge bg-field p-5">
        <TouchableOpacity
          testID="voice-recorder-toggle"
          onPress={phase === 'recording' ? stop : start}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={phase === 'recording' ? 'Stop recording' : 'Start recording'}
          className={`h-20 w-20 items-center justify-center rounded-full ${
            phase === 'recording' ? 'bg-danger' : 'bg-action'
          }`}>
          <Ionicons name={phase === 'recording' ? 'stop' : 'mic'} size={34} color="white" />
        </TouchableOpacity>
        <Text accessibilityLiveRegion="polite" className="mt-3 text-base font-semibold text-ink">
          {phase === 'recording'
            ? `Recording ${formatSeconds(seconds)} of ${formatSeconds(maxSeconds)}`
            : phase === 'recorded'
              ? `Recorded ${formatSeconds(seconds)}`
              : 'Tap to record'}
        </Text>
        {phase === 'recorded' ? (
          <TouchableOpacity
            onPress={togglePreview}
            accessibilityRole="button"
            className="mt-2 min-h-[44px] flex-row items-center justify-center px-3">
            <Ionicons
              name={playing ? 'stop-circle' : 'play-circle'}
              size={22}
              color={palette.accent}
            />
            <Text className="ml-2 text-sm font-semibold text-ink">
              {playing ? 'Stop' : 'Listen back'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {problem ? (
        <View className="mt-3">
          <Text accessibilityRole="alert" className="text-center text-sm text-danger">
            {problem}
          </Text>
          {permissionBlocked ? (
            <Button
              title="Open settings"
              variant="outline"
              className="mt-2"
              onPress={() => void Linking.openSettings()}
            />
          ) : null}
        </View>
      ) : null}

      <Button
        testID="voice-recorder-submit"
        title={submitLabel}
        className="mt-4"
        disabled={phase !== 'recorded' || busy}
        loading={busy}
        onPress={() => {
          if (uri) onSubmit(uri);
        }}
      />
      {onCancel ? (
        <TouchableOpacity
          onPress={onCancel}
          disabled={busy}
          accessibilityRole="button"
          className="mt-3 min-h-[44px] items-center justify-center">
          <Text className="text-base font-semibold text-ink-muted">Cancel</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
