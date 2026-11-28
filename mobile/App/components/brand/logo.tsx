import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

// The same mark as web/public/logo.svg, without its blur glow.
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Xemora">
      <Defs>
        <LinearGradient id="logoTile" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#0b1026" />
          <Stop offset="1" stopColor="#161b4a" />
        </LinearGradient>
        <LinearGradient
          id="logoViolet"
          gradientUnits="userSpaceOnUse"
          x1="12"
          y1="44"
          x2="46"
          y2="12">
          <Stop offset="0" stopColor="#8b5cf6" />
          <Stop offset="1" stopColor="#e879f9" />
        </LinearGradient>
        <LinearGradient
          id="logoCyan"
          gradientUnits="userSpaceOnUse"
          x1="52"
          y1="22"
          x2="18"
          y2="54">
          <Stop offset="0" stopColor="#22d3ee" />
          <Stop offset="1" stopColor="#3b82f6" />
        </LinearGradient>
      </Defs>
      <Rect width="64" height="64" rx="14" fill="url(#logoTile)" />
      <Path
        d="M13 41 C12 24 25 12 45 12"
        fill="none"
        stroke="url(#logoViolet)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <Path
        d="M51 23 C52 40 39 52 19 52"
        fill="none"
        stroke="url(#logoCyan)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <Path
        d="M25.5 43 C19.5 37.5 21 28.5 28.5 24.5 L45 16.5 Q46.5 16 46 17.5 L39 33.5 C35 41 30 46 25.5 43 Z"
        fill="#fff"
      />
    </Svg>
  );
}
