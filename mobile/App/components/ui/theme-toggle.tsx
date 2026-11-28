import { Moon, Sun } from 'lucide-react-native';
import { TouchableOpacity } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';

// Sun while dark (tap for light), moon while light, as in the web app's header.
export function ThemeToggle() {
  const { theme, palette, toggleTheme } = useAppTheme();
  const Icon = theme === 'dark' ? Sun : Moon;

  return (
    <TouchableOpacity
      testID="theme-toggle"
      onPress={toggleTheme}
      accessibilityRole="button"
      accessibilityLabel={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="h-12 w-12 items-center justify-center rounded-xl border border-edge bg-surface">
      <Icon size={20} color={palette.inkMuted} />
    </TouchableOpacity>
  );
}
