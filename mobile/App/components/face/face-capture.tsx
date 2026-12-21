// A front-camera capture for one photo of a face, used by Face ID sign-in, Face ID setup and the
// Face Playground. It asks for the camera only when it is shown, and hands back a file on the
// device (a cache URI) that the caller sends as an upload.
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { Button } from '../ui/button';

interface FaceCaptureProps {
  // Shown above the preview, for example "Look at the camera and smile".
  instruction: string;
  captureLabel?: string;
  busy?: boolean;
  onCapture: (uri: string) => void;
  onCancel: () => void;
  facing?: 'front' | 'back';
}

export function FaceCapture({
  instruction,
  captureLabel = 'Take photo',
  busy = false,
  onCapture,
  onCancel,
  facing = 'front',
}: FaceCaptureProps) {
  const { palette } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!permission) {
    return (
      <View className="items-center py-10">
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View
        testID="face-capture-permission"
        className="items-center rounded-2xl border border-edge bg-surface p-6">
        <Ionicons name="camera-outline" size={36} color={palette.inkSubtle} />
        <Text className="mt-3 text-center text-base text-ink">
          Xemora needs the camera to see your face.
        </Text>
        <Text className="mt-1 text-center text-sm text-ink-muted">
          The photo is sent only for this check.
        </Text>
        <Button
          title={permission.canAskAgain ? 'Allow camera' : 'Open settings'}
          className="mt-4 self-stretch"
          onPress={() => {
            if (permission.canAskAgain) void requestPermission();
            else void Linking.openSettings();
          }}
        />
        <Button title="Cancel" variant="outline" className="mt-3 self-stretch" onPress={onCancel} />
      </View>
    );
  }

  const take = async () => {
    if (!cameraRef.current || taking || busy) return;
    setTaking(true);
    setFailed(false);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.7,
        skipProcessing: false,
      });
      if (!photo?.uri) throw new Error('No photo');
      onCapture(photo.uri);
    } catch (error) {
      console.warn('Taking a photo failed:', error);
      setFailed(true);
    } finally {
      setTaking(false);
    }
  };

  const working = taking || busy;

  return (
    <View testID="face-capture">
      <Text className="mb-3 text-center text-base text-ink">{instruction}</Text>
      <View className="aspect-[3/4] overflow-hidden rounded-2xl border border-edge bg-black">
        <CameraView
          ref={cameraRef}
          style={{ flex: 1 }}
          facing={facing}
          mirror={facing === 'front'}
          onCameraReady={() => setReady(true)}
        />
        {working ? (
          <View className="absolute inset-0 items-center justify-center bg-black/40">
            <ActivityIndicator size="large" color="#ffffff" />
            <Text className="mt-2 text-sm text-white">
              {busy ? 'Checking...' : 'Taking photo...'}
            </Text>
          </View>
        ) : null}
      </View>
      {failed ? (
        <Text accessibilityRole="alert" className="mt-2 text-center text-sm text-danger">
          The photo could not be taken. Try again.
        </Text>
      ) : null}
      <Button
        testID="face-capture-take"
        title={captureLabel}
        className="mt-4"
        disabled={!ready || working}
        loading={working}
        onPress={take}
      />
      <TouchableOpacity
        onPress={onCancel}
        disabled={busy}
        accessibilityRole="button"
        className="mt-3 min-h-[44px] items-center justify-center">
        <Text className="text-base font-semibold text-ink-muted">Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}
