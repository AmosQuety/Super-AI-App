// app/features/account/change-email.tsx
// Change the account's email, as in the web's Settings: the new address and the current password.
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput } from 'react-native';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { useToast } from '../../../components/ui/toast';
import { useSaveFailureToast, useScreenFocusRef } from '../../../hooks/use-account-save';
import { useAppTheme } from '../../../hooks/use-app-theme';
import { useAuth } from '../../../hooks/use-auth';
import { useScreenCaptureBlock } from '../../../hooks/use-screen-capture-block';
import { emailChangeProblem } from '../../../libs/profile';

export default function ChangeEmailScreen() {
  const { palette } = useAppTheme();
  const { user, updateProfile } = useAuth();
  useScreenCaptureBlock('change-email');
  const { showSuccess } = useToast();
  const showSaveFailure = useSaveFailureToast();
  const isScreenFocused = useScreenFocusRef();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Two quick taps can arrive before the button re-renders as disabled; only one save may run.
  const savingRef = useRef(false);

  const save = async () => {
    if (savingRef.current) return;
    const found = emailChangeProblem(email, user?.email, password);
    setProblem(found);
    if (found) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const applied = await updateProfile({
        email: email.trim().toLowerCase(),
        currentPassword: password,
      });
      if (!applied) return;
      setPassword('');
      showSuccess('Email changed', 'Sign in with your new email from now on.');
      if (isScreenFocused.current && router.canGoBack()) router.back();
    } catch (error) {
      // A wrong password or a taken address: the server says which; retype the password either way.
      setPassword('');
      showSaveFailure('Could not change your email', error);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-page"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerClassName="p-6" keyboardShouldPersistTaps="handled">
        <Card className="p-6">
          <Text className="mb-1 text-sm text-ink-muted">Current email</Text>
          <Text className="mb-5 text-base text-ink">{user?.email ?? ''}</Text>

          <Text className="mb-2 text-sm font-medium text-ink-muted">New email</Text>
          <TextInput
            testID="change-email-input"
            accessibilityLabel="New email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setProblem(null);
            }}
            placeholder="name@example.com"
            placeholderTextColor={palette.inkSubtle}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            className="mb-4 rounded-xl border border-edge bg-surface px-4 py-3 text-base text-ink"
          />

          <Text className="mb-2 text-sm font-medium text-ink-muted">Current password</Text>
          <TextInput
            testID="change-email-password"
            accessibilityLabel="Current password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              setProblem(null);
            }}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            returnKeyType="done"
            onSubmitEditing={save}
            className="rounded-xl border border-edge bg-surface px-4 py-3 text-base text-ink"
          />

          {problem ? (
            <Text accessibilityLiveRegion="polite" className="mt-2 text-xs text-danger">
              {problem}
            </Text>
          ) : null}

          <Button
            testID="change-email-save"
            title="Change email"
            className="mt-6"
            loading={saving}
            disabled={saving || !email.trim() || !password}
            onPress={save}
          />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
