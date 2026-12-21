// app/features/account/face-id.tsx
// Face ID: set up, update or turn off signing in with your face, as in the web app's settings.
import { useMutation, useQuery } from '@apollo/client/react';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { FaceCapture } from '../../../components/face/face-capture';
import { Button } from '../../../components/ui/button';
import { useToast } from '../../../components/ui/toast';
import { useSaveFailureToast } from '../../../hooks/use-account-save';
import { useAppTheme } from '../../../hooks/use-app-theme';
import { deviceFileUpload } from '../../../libs/uploads';
import {
  BIOMETRIC_STATUS,
  REGISTER_USER_FACE,
  REMOVE_FACE,
} from '../../../services/graphql/operations';

interface BiometricStatus {
  me: { id: string; hasFaceRegistered?: boolean | null; hasVoiceRegistered?: boolean | null };
}

interface GenericResult {
  success: boolean;
  message?: string | null;
}

export default function FaceIdScreen() {
  const { palette } = useAppTheme();
  const { showSuccess, showError } = useToast();
  const showSaveFailure = useSaveFailureToast();
  // Opened right after sign-up: a short welcome, and a way to skip.
  const { welcome } = useLocalSearchParams<{ welcome?: string }>();
  const isWelcome = welcome === '1';
  const [capturing, setCapturing] = useState(isWelcome);

  const { data, loading, refetch } = useQuery<BiometricStatus>(BIOMETRIC_STATUS, {
    fetchPolicy: 'cache-and-network',
  });
  const [registerFace, { loading: saving }] = useMutation<{ registerUserFace: GenericResult }>(
    REGISTER_USER_FACE
  );
  const [removeFace, { loading: removing }] = useMutation<{ removeFace: GenericResult }>(
    REMOVE_FACE
  );

  const hasFace = data?.me?.hasFaceRegistered === true;

  const onCaptured = async (photoUri: string) => {
    try {
      const { data: result } = await registerFace({
        variables: { image: deviceFileUpload(photoUri, 'face', 'image/jpeg') },
      });
      if (result?.registerUserFace.success) {
        setCapturing(false);
        showSuccess(
          hasFace ? 'Face ID updated' : 'Face ID is on',
          'You can sign in with your face.'
        );
        refetch().catch(() => undefined);
        if (isWelcome && router.canGoBack()) router.back();
      } else {
        showError(
          'Face ID was not set up',
          result?.registerUserFace.message || 'Try again with your face in good light.'
        );
      }
    } catch (error) {
      showSaveFailure('Face ID was not set up', error);
    }
  };

  const confirmRemove = () => {
    Alert.alert('Turn off Face ID?', 'You will sign in with your password instead.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Turn off',
        style: 'destructive',
        onPress: async () => {
          try {
            const { data: result } = await removeFace();
            if (result?.removeFace.success) {
              showSuccess('Face ID is off');
              refetch().catch(() => undefined);
            } else {
              showError('Face ID is still on', result?.removeFace.message || 'Try again.');
            }
          } catch (error) {
            showSaveFailure('Face ID is still on', error);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-6">
      {isWelcome ? (
        <View testID="face-id-welcome" className="mb-4">
          <Text className="text-xl font-bold text-ink">One last step</Text>
          <Text className="mt-1 text-sm text-ink-muted">
            Set up Face ID now to sign in by looking at your phone, or skip and do it later in
            Profile.
          </Text>
          <Button
            testID="face-id-skip"
            title="Skip for now"
            variant="outline"
            className="mt-3"
            disabled={saving}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          />
        </View>
      ) : null}
      <View className="rounded-2xl border border-edge bg-surface p-5">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-action/15">
              <Ionicons name="scan" size={22} color={palette.accent} />
            </View>
            <View>
              <Text accessibilityRole="header" className="text-lg font-bold text-ink">
                Face ID sign-in
              </Text>
              <Text className="text-sm text-ink-muted">Sign in by looking at the camera</Text>
            </View>
          </View>
          {loading && !data ? null : (
            <View
              testID="face-id-status"
              className={`rounded-full px-3 py-1 ${hasFace ? 'bg-success/10' : 'bg-raised'}`}>
              <Text
                className={`text-xs font-semibold ${hasFace ? 'text-success' : 'text-ink-muted'}`}>
                {hasFace ? 'On' : 'Off'}
              </Text>
            </View>
          )}
        </View>

        {capturing ? (
          <View className="mt-5">
            <FaceCapture
              instruction="Look straight at the camera in good light, with nothing covering your face."
              captureLabel={hasFace ? 'Save new face' : 'Turn on Face ID'}
              busy={saving}
              onCapture={onCaptured}
              onCancel={() => setCapturing(false)}
            />
          </View>
        ) : (
          <View className="mt-5">
            <View className="flex-row rounded-xl border border-edge bg-field p-4">
              <Ionicons name="shield-checkmark" size={18} color={palette.accent} />
              <Text className="ml-3 flex-1 text-sm text-ink-muted">
                One photo of your face is sent to the face service to make a face print. You can
                turn Face ID off at any time, and your password always works.
              </Text>
            </View>
            {hasFace ? (
              <>
                <Button
                  testID="face-id-update"
                  title="Update Face ID"
                  variant="outline"
                  className="mt-4"
                  disabled={removing}
                  onPress={() => setCapturing(true)}
                />
                <Button
                  testID="face-id-remove"
                  title="Turn off Face ID"
                  variant="destructive"
                  className="mt-3"
                  loading={removing}
                  disabled={removing}
                  onPress={confirmRemove}
                />
              </>
            ) : (
              <Button
                testID="face-id-setup"
                title="Set up Face ID"
                className="mt-4"
                onPress={() => setCapturing(true)}
              />
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
