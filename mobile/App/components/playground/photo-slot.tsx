// One photo for a Face Playground tool: take it with the camera or pick it from the gallery.
// Photos are sent at reduced quality, as the web compresses them before upload.
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image, Linking, Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { useToast } from '../ui/toast';

interface PhotoSlotProps {
  label: string;
  uri: string | null;
  onChange: (uri: string | null) => void;
  disabled?: boolean;
  testID?: string;
}

const PICK_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.6,
  allowsEditing: false,
};

export function PhotoSlot({ label, uri, onChange, disabled = false, testID }: PhotoSlotProps) {
  const { palette } = useAppTheme();
  const { showError } = useToast();

  const choose = async (source: 'camera' | 'gallery') => {
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showError(
          source === 'camera' ? 'Camera not allowed' : 'Photos not allowed',
          permission.canAskAgain ? 'Allow it to choose a photo.' : 'You can allow it in Settings.'
        );
        if (!permission.canAskAgain) void Linking.openSettings();
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(PICK_OPTIONS)
          : await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS);
      if (!result.canceled && result.assets[0]?.uri) onChange(result.assets[0].uri);
    } catch (error) {
      console.warn('Choosing a photo failed:', error);
      showError('The photo could not be opened');
    }
  };

  return (
    <View testID={testID} className="flex-1">
      <Text className="mb-2 text-sm font-semibold text-ink">{label}</Text>
      <View className="aspect-square overflow-hidden rounded-2xl border-2 border-dashed border-edge bg-field">
        {uri ? (
          <>
            <Image
              source={{ uri }}
              accessibilityLabel={label}
              className="h-full w-full"
              resizeMode="cover"
            />
            <TouchableOpacity
              onPress={() => onChange(null)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${label}`}
              className="absolute right-2 top-2 h-9 w-9 items-center justify-center rounded-full bg-black/60">
              <Ionicons name="close" size={18} color="white" />
            </TouchableOpacity>
          </>
        ) : (
          <View className="flex-1 items-center justify-center">
            <Ionicons name="image-outline" size={30} color={palette.inkSubtle} />
          </View>
        )}
      </View>
      <View className="mt-2 flex-row gap-2">
        <TouchableOpacity
          onPress={() => choose('camera')}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Take ${label} with the camera`}
          className="min-h-[44px] flex-1 flex-row items-center justify-center rounded-xl border border-edge">
          <Ionicons name="camera-outline" size={18} color={palette.ink} />
          <Text className="ml-1 text-sm font-semibold text-ink">Camera</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => choose('gallery')}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Pick ${label} from your photos`}
          className="min-h-[44px] flex-1 flex-row items-center justify-center rounded-xl border border-edge">
          <Ionicons name="images-outline" size={18} color={palette.ink} />
          <Text className="ml-1 text-sm font-semibold text-ink">Photos</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
