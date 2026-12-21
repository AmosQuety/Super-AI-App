// Pure helpers for Voice ID sign-in, Voice ID setup and voice cloning.

// Shortest and longest recordings the app sends. Speaker checks need a few seconds of speech;
// the web asks for 5 to 10 seconds and refuses samples over 3 MB.
export const MIN_RECORDING_SECONDS = 3;
export const MAX_RECORDING_SECONDS = 20;

// "0:07" for a recording timer.
export function formatSeconds(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

// The sign-in challenge is a code to read aloud; shown with gaps so each digit is read alone.
export function spacedChallenge(code: string): string {
  return code.replace(/\s+/g, '').split('').join(' ');
}

// The same digits read one by one, for screen readers.
export function spokenChallenge(code: string): string {
  return code.replace(/\s+/g, '').split('').join(', ');
}

export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

// A passage for Voice ID setup and cloning samples: about 15 seconds of varied, everyday speech.
export const ENROLMENT_PASSAGE =
  'The quick brown fox jumps over the lazy dog. My voice is my password, and I am setting it up ' +
  'today. Please remember the way I speak: clearly, calmly and at my usual pace.';

export type CloneJobState =
  | { kind: 'working'; message: string }
  | { kind: 'done'; audioUrl: string }
  | { kind: 'failed'; message: string };

export interface VoiceJobStatus {
  status: string;
  success?: boolean | null;
  message?: string | null;
  audioUrl?: string | null;
  error?: string | null;
}

// What a polled clone job means for the screen. A completed job without audio is treated as a
// failure, never as done. The server's own error wording is not shown: it is engine text.
export function cloneJobState(job: VoiceJobStatus): CloneJobState {
  const status = job.status.toUpperCase();
  if (status === 'COMPLETED') {
    if (job.audioUrl) return { kind: 'done', audioUrl: job.audioUrl };
    return { kind: 'failed', message: 'The voice was made but no audio came back. Try again.' };
  }
  if (status === 'FAILED' || status === 'ERROR') {
    return { kind: 'failed', message: 'The voice could not be made this time. Try again.' };
  }
  return { kind: 'working', message: 'Making your voice. This can take a minute or two.' };
}

// Polling stops after this long, so a lost job never keeps the phone busy for ever.
export const CLONE_POLL_INTERVAL_MS = 3000;
export const CLONE_POLL_LIMIT_MS = 6 * 60 * 1000;

export const MAX_CLONE_TEXT_LENGTH = 500;

export function canCloneText(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_CLONE_TEXT_LENGTH;
}

export interface CloneTaskRecord {
  feature: string;
  status: string;
  metadata?: string | null;
  resultReference?: string | null;
}

// What a voice clone task from the AI tasks list gives back: the job to follow and its text.
// Anything that is not a clone task with a job gives nothing to restore.
export function restoreCloneTask(task: CloneTaskRecord | null | undefined): {
  jobId: string;
  text: string;
  failed: boolean;
} | null {
  if (!task || task.feature !== 'voice_clone' || !task.resultReference) return null;
  let text = '';
  try {
    const parsed: unknown = task.metadata ? JSON.parse(task.metadata) : null;
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof (parsed as { text?: unknown }).text === 'string'
    ) {
      text = (parsed as { text: string }).text;
    }
  } catch {
    text = '';
  }
  return { jobId: task.resultReference, text, failed: task.status === 'failed' };
}
