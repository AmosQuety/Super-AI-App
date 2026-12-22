// File uploads for GraphQL mutations that take an `Upload!` (face, voice, documents, playground).
//
// A file is passed as an ordinary variable made with `fileUpload(...)`. Apollo turns variables
// into JSON as usual; the app's fetch (libs/apollo-client.ts) then sees the marker and sends the
// request as a GraphQL multipart request instead, the format the server's graphql-upload-minimal
// expects (https://github.com/jaydenseric/graphql-multipart-request-spec). React Native's
// FormData accepts `{ uri, name, type }` for a file on the device.

export interface FileUpload {
  __upload: true;
  uri: string;
  name: string;
  type: string;
}

export function fileUpload(uri: string, name: string, type: string): FileUpload {
  return { __upload: true, uri, name, type };
}

export function isFileUpload(value: unknown): value is FileUpload {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    record.__upload === true &&
    typeof record.uri === 'string' &&
    typeof record.name === 'string' &&
    typeof record.type === 'string'
  );
}

export interface ExtractedUploads {
  // The request with every file replaced by null, as the spec requires.
  operations: unknown;
  // Which variable path each numbered file part fills, e.g. { "0": ["variables.image"] }.
  map: Record<string, string[]>;
  files: { uri: string; name: string; type: string }[];
}

// Walks the request, takes the files out and records where each one was.
export function extractUploads(operations: unknown): ExtractedUploads {
  const map: Record<string, string[]> = {};
  const files: ExtractedUploads['files'] = [];

  const walk = (value: unknown, path: string): unknown => {
    if (isFileUpload(value)) {
      const key = String(files.length);
      files.push({ uri: value.uri, name: value.name, type: value.type });
      map[key] = [path];
      return null;
    }
    if (Array.isArray(value)) {
      return value.map((item, index) => walk(item, path ? `${path}.${index}` : String(index)));
    }
    if (value && typeof value === 'object') {
      const copy: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        copy[key] = walk(item, path ? `${path}.${key}` : key);
      }
      return copy;
    }
    return value;
  };

  return { operations: walk(operations, ''), map, files };
}

// Cheap test on the JSON text Apollo is about to send, so ordinary requests are never parsed twice.
export function bodyHasUploads(body: unknown): body is string {
  return typeof body === 'string' && body.includes('"__upload":true');
}

// Headers for the multipart request: the JSON content type is dropped so fetch sets the
// multipart boundary itself, and a non-simple header is added because the server's Apollo
// csrfPrevention refuses multipart requests without one.
export function multipartHeaders(headers: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (headers && typeof headers === 'object') {
    for (const [name, value] of Object.entries(headers as Record<string, unknown>)) {
      if (name.toLowerCase() === 'content-type') continue;
      if (typeof value === 'string') result[name] = value;
    }
  }
  result['apollo-require-preflight'] = 'true';
  return result;
}

// Builds the multipart FormData from Apollo's JSON body. Kept separate from fetch so the app's
// fetch stays a thin wrapper.
export function multipartBody(jsonBody: string, makeForm: () => FormData = () => new FormData()) {
  const { operations, map, files } = extractUploads(JSON.parse(jsonBody));
  const form = makeForm();
  form.append('operations', JSON.stringify(operations));
  form.append('map', JSON.stringify(map));
  files.forEach((file, index) => {
    // React Native reads { uri, name, type } as a file part; the DOM type does not describe it.
    form.append(String(index), file as unknown as Blob);
  });
  return form;
}

// Wraps fetch so requests that carry a file go out as multipart; everything else is untouched.
export function uploadAwareFetch(baseFetch: typeof fetch): typeof fetch {
  return (input, init) => {
    if (!init || !bodyHasUploads(init.body)) return baseFetch(input, init);
    return baseFetch(input, {
      ...init,
      headers: multipartHeaders(init.headers),
      body: multipartBody(init.body),
    });
  };
}

const MIME_BY_EXTENSION = new Map<string, string>(
  Object.entries({
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    heic: 'image/heic',
    m4a: 'audio/m4a',
    mp4: 'audio/mp4',
    aac: 'audio/aac',
    wav: 'audio/wav',
    mp3: 'audio/mpeg',
    webm: 'audio/webm',
    '3gp': 'audio/3gpp',
    pdf: 'application/pdf',
    txt: 'text/plain',
    md: 'text/markdown',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
);

// The extension of a file URI or name in lower case, without query or fragment ("" if none).
export function extensionOf(uriOrName: string): string {
  const path = uriOrName.split(/[?#]/)[0];
  const last = path.split('/').pop() ?? '';
  const dot = last.lastIndexOf('.');
  return dot > 0 ? last.slice(dot + 1).toLowerCase() : '';
}

export function mimeTypeFor(uriOrName: string, fallback: string): string {
  return MIME_BY_EXTENSION.get(extensionOf(uriOrName)) ?? fallback;
}

// A file the app made itself (a photo or a recording) as an upload, named after its kind.
export function deviceFileUpload(uri: string, baseName: string, fallbackType: string): FileUpload {
  const extension = extensionOf(uri);
  const name = extension ? `${baseName}.${extension}` : baseName;
  return fileUpload(uri, name, mimeTypeFor(uri, fallbackType));
}
