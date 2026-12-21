// Pure helpers for the security center: the account's own security audit events, in plain words.

export interface SecurityEvent {
  id: string;
  event: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  details?: string | null;
  createdAt: string;
}

export type EventTone = 'good' | 'warning' | 'bad' | 'neutral';

interface EventInfo {
  label: string;
  tone: EventTone;
  isSignIn?: boolean;
}

// Every event name the backend writes today (backend/src/auth/accountAudit.ts and the voice
// sign-in resolver). A new name falls back to a readable form of itself, never a guess.
const EVENTS = new Map<string, EventInfo>(
  Object.entries({
    VOICE_LOGIN_SUCCESS: { label: 'Signed in with voice', tone: 'good', isSignIn: true },
    VOICE_LOGIN_FAILED: { label: 'Voice sign-in failed', tone: 'bad' },
    ACCOUNT_LOCKED: { label: 'Voice sign-in locked', tone: 'warning' },
    PASSWORD_CHANGED: { label: 'Password changed', tone: 'neutral' },
    PASSWORD_CHECK_FAILED: { label: 'Wrong password entered', tone: 'bad' },
    PASSWORD_CHECK_LOCKED: { label: 'Password attempts paused', tone: 'warning' },
    LOGIN_REFUSED_DISABLED: { label: 'Sign-in refused, account disabled', tone: 'bad' },
    FACE_LOGIN_LOCKED: { label: 'Face sign-in paused', tone: 'warning' },
    OTHER_SESSIONS_ENDED: { label: 'Other devices signed out', tone: 'neutral' },
    PROFILE_UPDATED: { label: 'Profile updated', tone: 'neutral' },
    EMAIL_CHANGED: { label: 'Email changed', tone: 'warning' },
    PREFERENCES_UPDATED: { label: 'Assistant settings changed', tone: 'neutral' },
  })
);

// "SOME_NEW_EVENT" reads as "Some new event".
function readableName(event: string): string {
  const words = event.toLowerCase().split('_').filter(Boolean).join(' ');
  if (!words) return 'Security event';
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function eventLabel(event: string): string {
  return EVENTS.get(event)?.label ?? readableName(event);
}

export function eventTone(event: string): EventTone {
  return EVENTS.get(event)?.tone ?? 'neutral';
}

export function needsAttention(event: string): boolean {
  const tone = eventTone(event);
  return tone === 'bad' || tone === 'warning';
}

export interface SecurityStats {
  total: number;
  signIns: number;
  needsAttention: number;
}

export function securityStats(events: Pick<SecurityEvent, 'event'>[]): SecurityStats {
  return {
    total: events.length,
    signIns: events.filter((item) => EVENTS.get(item.event)?.isSignIn === true).length,
    needsAttention: events.filter((item) => needsAttention(item.event)).length,
  };
}

// A short, plain name for the client that caused the event. The app itself reaches the server
// through okhttp on Android and CFNetwork on iOS; browsers send their usual user agent.
export function describeClient(userAgent?: string | null): string {
  if (!userAgent) return 'Unknown device';
  const ua = userAgent.toLowerCase();
  if (ua.includes('okhttp')) return 'Android app';
  if (ua.includes('cfnetwork') || ua.includes('darwin')) return 'iPhone app';
  if (ua.includes('android')) return 'Android browser';
  if (ua.includes('iphone') || ua.includes('ipad')) return 'iPhone browser';
  if (ua.includes('windows')) return 'Windows browser';
  if (ua.includes('macintosh') || ua.includes('mac os')) return 'Mac browser';
  if (ua.includes('linux')) return 'Linux browser';
  return 'Unknown device';
}

const ACTIONS = new Map<string, string>(
  Object.entries({
    login: 'during sign-in',
    change_password: 'while changing the password',
    change_email: 'while changing the email',
  })
);

// "defaultModel" reads as "default model".
function fieldName(field: string): string {
  return field.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
}

// One plain sentence from the stored details, or null. Only known keys are read, so internal
// wording such as an engine's error text or a similarity score is never shown.
export function detailSummary(details?: string | null): string | null {
  if (!details) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(details);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;

  const parts: string[] = [];
  if (typeof record.action === 'string' && ACTIONS.has(record.action)) {
    parts.push(`Happened ${ACTIONS.get(record.action)}`);
  }
  if (Array.isArray(record.changed)) {
    const fields = record.changed.filter((item): item is string => typeof item === 'string');
    if (fields.length > 0) parts.push(`Changed: ${fields.map(fieldName).join(', ')}`);
  }
  if (record.knownAccount === false) parts.push('The email had no account');
  if (record.otherSessionsEnded === true) parts.push('Other devices were signed out');
  if (typeof record.attempts === 'number' && Number.isFinite(record.attempts)) {
    parts.push(`After ${record.attempts} attempts`);
  }
  return parts.length > 0 ? `${parts.join('. ')}.` : null;
}

// "21 Dec 2026, 14:05" in the phone's own time zone; empty for a date it cannot read.
export function formatEventTime(isoDate: string, locale = 'en-GB', timeZone?: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const day = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(date);
  const time = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(date);
  return `${day}, ${time}`;
}

// What a screen reader says for one event row.
export function eventSummary(item: SecurityEvent, locale = 'en-GB', timeZone?: string): string {
  const parts = [eventLabel(item.event)];
  const when = formatEventTime(item.createdAt, locale, timeZone);
  if (when) parts.push(when);
  parts.push(describeClient(item.userAgent));
  const detail = detailSummary(item.details);
  if (detail) parts.push(detail);
  return parts.join(', ');
}
