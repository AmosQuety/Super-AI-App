// Pure helpers for the Face Playground: Magic Mirror, Twin-O-Meter and Crowd Scanner.

export interface FaceAttributes {
  age?: number | null;
  gender?: string | null;
  emotion?: string | null;
  emotion_score?: number | null;
}

function capitalise(word: string): string {
  return word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : word;
}

// Magic Mirror's result as label and value rows. Missing values are left out, never guessed.
export function analysisRows(
  data: FaceAttributes | null | undefined
): { label: string; value: string }[] {
  if (!data) return [];
  const rows: { label: string; value: string }[] = [];
  if (typeof data.age === 'number' && Number.isFinite(data.age)) {
    rows.push({ label: 'Age (guess)', value: `About ${Math.round(data.age)}` });
  }
  if (data.gender) rows.push({ label: 'Gender (guess)', value: capitalise(data.gender) });
  if (data.emotion) {
    const score =
      typeof data.emotion_score === 'number' && Number.isFinite(data.emotion_score)
        ? ` (${Math.round(data.emotion_score <= 1 ? data.emotion_score * 100 : data.emotion_score)}%)`
        : '';
    rows.push({ label: 'Mood', value: `${capitalise(data.emotion)}${score}` });
  }
  return rows;
}

// The server gives similarity as a percentage (the web shows it as is). A value of 1 or less is
// read as a fraction, and the result is kept between 0 and 100.
export function similarityPercent(score: number | null | undefined): number | null {
  if (typeof score !== 'number' || !Number.isFinite(score)) return null;
  const percent = score <= 1 && score >= 0 ? score * 100 : score;
  return Math.min(100, Math.max(0, Math.round(percent)));
}

export function twinVerdict(verified: boolean | null | undefined): string {
  return verified ? "It's a match" : 'Different people';
}

// The crowd picture comes back as base64, with or without the data: prefix.
export function processedImageUri(image: string | null | undefined): string | null {
  if (!image) return null;
  if (image.startsWith('data:') || image.startsWith('http')) return image;
  return `data:image/jpeg;base64,${image}`;
}

export function crowdSummary(matches: number | null | undefined): string {
  const count = typeof matches === 'number' && matches > 0 ? Math.floor(matches) : 0;
  if (count === 0) return 'The face was not found in the group photo.';
  if (count === 1) return 'Found 1 match in the group photo.';
  return `Found ${count} matches in the group photo.`;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  isDefault?: boolean | null;
}

// The workspace to open with: the one already chosen if it still exists, else the default one,
// else the first.
export function pickWorkspace<T extends WorkspaceSummary>(
  workspaces: T[],
  currentId: string | null
): T | null {
  if (currentId) {
    const current = workspaces.find((workspace) => workspace.id === currentId);
    if (current) return current;
  }
  return workspaces.find((workspace) => workspace.isDefault) ?? workspaces[0] ?? null;
}

// The server reports a match as "Match Found: <name> (<confidence>%)".
export function matchConfidence(message: string | null | undefined): number | null {
  if (!message) return null;
  const found = /\(([\d.]+)%\)/.exec(message);
  if (!found) return null;
  const value = Number.parseFloat(found[1]);
  return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : null;
}
