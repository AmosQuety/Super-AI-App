import type { Href } from 'expo-router';
import { Image, MessageSquare, Mic, ScanFace } from 'lucide-react-native';
import type { ComponentType } from 'react';
import type { Palette } from '../../libs/theme';

export interface Feature {
  category: string;
  title: string;
  summary: string;
  // Spoken by screen readers, and what the saved device flows tap.
  openLabel: string;
  route: Href;
  shortcut: { label: string; route: Href };
  Icon: ComponentType<{ size?: number; color?: string }>;
  hue: keyof Palette;
  // Written out in full: Tailwind only builds the classes it can read as whole words.
  tintClasses: string;
}

// Only what the app can do today. The web's other cards arrive with their features.
export const FEATURES: Feature[] = [
  {
    category: 'Intelligence',
    title: 'Knowledge Brain',
    summary: 'Ask questions and get answers in a conversation.',
    openLabel: 'Open Chat: Text conversations',
    route: '/features/chats',
    shortcut: { label: 'Draft an Email', route: '/features/chats/new' },
    Icon: MessageSquare,
    hue: 'info',
    tintClasses: 'border-info/30 bg-info/10',
  },
  {
    category: 'Creative',
    title: 'Imagine Anything',
    summary: 'Turn a description into four images.',
    openLabel: 'Open Image: Visual AI',
    route: '/features/image',
    shortcut: { label: 'Create Art', route: '/features/image' },
    Icon: Image,
    hue: 'pink',
    tintClasses: 'border-tint-pink/30 bg-tint-pink/10',
  },
  {
    category: 'Creative',
    title: 'Voice Tools',
    summary: 'Listen to, translate and summarize your text.',
    openLabel: 'Open Voice: Spoken conversations',
    route: '/features/voice',
    shortcut: { label: 'Translate Text', route: '/features/voice' },
    Icon: Mic,
    hue: 'amber',
    tintClasses: 'border-tint-amber/30 bg-tint-amber/10',
  },
  {
    category: 'Playground',
    title: 'Face Playground',
    summary: 'Guess an age, compare two faces or find a face in a crowd.',
    openLabel: 'Open Face Playground: face AI experiments',
    route: '/features/playground',
    shortcut: { label: 'Magic Mirror', route: '/features/playground/mirror' },
    Icon: ScanFace,
    hue: 'success',
    tintClasses: 'border-success/30 bg-success/10',
  },
];
