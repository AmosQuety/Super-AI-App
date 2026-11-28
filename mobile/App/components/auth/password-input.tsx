import { Eye, EyeOff } from 'lucide-react-native';
import { useState, type ComponentProps } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { FormField } from '../ui/form';

// A password field with its own show and hide button.
export function PasswordInput(props: ComponentProps<typeof FormField>) {
  const { palette } = useAppTheme();
  const [isShown, setIsShown] = useState(false);
  const Icon = isShown ? EyeOff : Eye;

  return (
    <View className="relative">
      <FormField autoCapitalize="none" autoCorrect={false} secureTextEntry={!isShown} {...props} />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={isShown ? 'Hide password' : 'Show password'}
        className="absolute right-1 top-0 h-12 w-12 items-center justify-center"
        onPress={() => setIsShown((shown) => !shown)}>
        <Icon size={20} color={palette.inkSubtle} />
      </TouchableOpacity>
    </View>
  );
}
