// The face engine's /compare answer comes from DeepFace.verify. Recent versions report the
// match strength as `confidence` and no `similarity_score`, which both apps show as a
// percentage. Fill similarity_score from confidence (as a whole percentage) when it is missing.
export function withSimilarityScore<T extends Record<string, any>>(
  data: T | null | undefined
): (T & { similarity_score?: number | null; confidence?: number | null }) | null | undefined {
  if (!data || typeof data !== "object") return data;
  if (typeof data.similarity_score === "number" && Number.isFinite(data.similarity_score)) {
    return data;
  }
  const confidence = data.confidence;
  if (typeof confidence !== "number" || !Number.isFinite(confidence)) return data;
  const percent = confidence >= 0 && confidence <= 1 ? confidence * 100 : confidence;
  return { ...data, similarity_score: Math.min(100, Math.max(0, Math.round(percent))) };
}
