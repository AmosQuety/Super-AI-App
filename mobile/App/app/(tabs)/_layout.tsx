import { Tabs } from 'expo-router';
import { Home, User } from 'lucide-react-native';
import { ProtectedRoute } from '../../components/auth/protected-route';
import { useAppTheme } from '../../hooks/use-app-theme';

export default function TabLayout() {
  const { palette } = useAppTheme();

  return (
    <ProtectedRoute>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: palette.accent,
          tabBarInactiveTintColor: palette.inkSubtle,
          headerShown: false,
          sceneStyle: { backgroundColor: palette.page },
          tabBarStyle: {
            backgroundColor: palette.surface,
            borderTopColor: palette.edge,
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarButtonTestID: 'tab-home',
            tabBarIcon: ({ color, size }) => <Home color={color} size={size || 24} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarButtonTestID: 'tab-profile',
            tabBarIcon: ({ color, size }) => <User color={color} size={size || 24} />,
          }}
        />
      </Tabs>
    </ProtectedRoute>
  );
}
