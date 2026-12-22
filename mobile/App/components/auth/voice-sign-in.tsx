// Voice ID sign-in, as on the web: enter your email, get a six-digit code, read it aloud. The
// server checks both the voice and the spoken digits, and keeps a code for 60 seconds only.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { looksLikeEmail, spacedChallenge, spokenChallenge } from '../../libs/voice-id';
import { apiService } from '../../services/api';
import { Button } from '../ui/button';
import { VoiceRecorder } from '../voice/voice-recorder';

const CHALLENGE_LIFETIME_SECONDS = 60;

interface VoiceSignInProps {
  busy: boolean;
  onRecorded: (email: string, challengeCode: string, recordingUri: string) => Promise<boolean>;
  onCancel: () => void;
}

export function VoiceSignIn({ busy, onRecorded, onCancel }: VoiceSignInProps) {
  const { palette } = useAppTheme();
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [issuedAt, setIssuedAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(CHALLENGE_LIFETIME_SECONDS);
  const [loadingCode, setLoadingCode] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!challenge) return;
    const tick = () =>
      setSecondsLeft(
        Math.max(0, CHALLENGE_LIFETIME_SECONDS - Math.floor((Date.now() - issuedAt) / 1000))
      );
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [challenge, issuedAt]);

  const requestCode = async () => {
    if (!looksLikeEmail(email)) {
      setProblem('Enter the email of your account.');
      return;
    }
    setProblem(null);
    setLoadingCode(true);
    try {
      const code = await apiService.getVoiceLoginChallenge(email);
      setChallenge(code);
      setIssuedAt(Date.now());
    } catch (error: any) {
      setChallenge(null);
      setProblem(error?.message || 'Could not get a code. Check your connection and try again.');
    } finally {
      setLoadingCode(false);
    }
  };

  const submit = async (uri: string) => {
    if (!challenge) return;
    const accepted = await onRecorded(email, challenge, uri);
    // A refused attempt uses up the code on the server, so a new one is needed.
    if (!accepted) void requestCode();
  };

  if (!challenge) {
    return (
      <View testID="voice-sign-in-email">
        <View className="mb-4 items-center">
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-action/15">
            <Ionicons name="mic" size={28} color={palette.accent} />
          </View>
          <Text className="mt-3 text-center text-base text-ink">
            Enter your email, then read a code aloud.
          </Text>
        </View>
        <Text className="mb-2 text-sm font-medium text-ink-muted">Email Address</Text>
        <TextInput
          testID="voice-sign-in-email-input"
          value={email}
          onChangeText={setEmail}
          placeholder="Enter your email"
          placeholderTextColor={palette.inkSubtle}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          accessibilityLabel="Email address"
          className="min-h-[48px] rounded-xl border border-edge bg-field px-4 text-base text-ink"
        />
        {problem ? (
          <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">
            {problem}
          </Text>
        ) : null}
        <Button
          testID="voice-sign-in-get-code"
          title="Get my code"
          className="mt-4"
          loading={loadingCode}
          disabled={loadingCode}
          onPress={requestCode}
        />
        <TouchableOpacity
          onPress={onCancel}
          accessibilityRole="button"
          className="mt-3 min-h-[44px] items-center justify-center">
          <Text className="text-base font-semibold text-ink-muted">Back to password</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const expired = secondsLeft === 0;

  return (
    <View testID="voice-sign-in-challenge">
      <Text className="text-center text-sm text-ink-muted">{email.trim()}</Text>
      <View className="mt-3 items-center rounded-2xl border border-edge bg-field p-5">
        <Text className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          Say these digits clearly
        </Text>
        <Text
          testID="voice-sign-in-code"
          accessibilityLabel={`Code: ${spokenChallenge(challenge)}`}
          className="mt-2 font-mono text-4xl font-bold tracking-widest text-ink">
          {spacedChallenge(challenge)}
        </Text>
        <Text className={`mt-2 text-xs ${expired ? 'text-danger' : 'text-ink-subtle'}`}>
          {expired ? 'This code has run out.' : `Code works for ${secondsLeft} more seconds`}
        </Text>
      </View>

      {loadingCode ? (
        <View className="items-center py-6">
          <ActivityIndicator color={palette.accent} />
        </View>
      ) : expired ? (
        <Button title="Get a new code" className="mt-4" onPress={requestCode} />
      ) : (
        <View className="mt-4">
          <VoiceRecorder
            submitLabel="Sign in"
            busy={busy}
            minSeconds={2}
            maxSeconds={15}
            onSubmit={submit}
            onCancel={onCancel}
          />
        </View>
      )}
      {problem ? (
        <Text accessibilityRole="alert" className="mt-2 text-center text-sm text-danger">
          {problem}
        </Text>
      ) : null}
    </View>
  );
}
