const SEGMENT = /^[A-Za-z0-9_-]+$/;
const ALLOWED =
  /^(?:me(?:\/(?:avatar|profile|address|events|plan(?:\/editable-lists)?))?|billing\/(?:offers|checkout|portal|sync)|notifications(?:\/read|\/[A-Za-z0-9_-]+(?:\/(?:read|restore|permanent))?)?|users\/[A-Za-z0-9_-]+\/avatar|lists|lists\/[A-Za-z0-9_-]+|lists\/[A-Za-z0-9_-]+\/(?:items|categories)(?:\/reorder)?|lists\/[A-Za-z0-9_-]+\/email-invites(?:\/[A-Za-z0-9_-]+(?:\/resend)?)?|lists\/[A-Za-z0-9_-]+\/members(?:\/[A-Za-z0-9_-]+)?|lists\/[A-Za-z0-9_-]+\/leave|lists\/[A-Za-z0-9_-]+\/settings|lists\/[A-Za-z0-9_-]+\/share(?:\/regenerate)?|lists\/[A-Za-z0-9_-]+\/invites\/(?:editor|viewer)(?:\/regenerate)?|categories\/[A-Za-z0-9_-]+|items\/[A-Za-z0-9_-]+(?:\/(?:refresh|image|reservation|prices))?|invites\/[A-Za-z0-9_-]+\/accept|secret-santa\/groups(?:\/[A-Za-z0-9_-]+(?:\/(?:participants(?:\/[A-Za-z0-9_-]+(?:\/release)?)?|exclusions|draw|reopen|me))?)?|secret-santa\/[A-Za-z0-9_-]+\/me(?:\/(?:list|viewed|wishes(?:\/[A-Za-z0-9_-]+)?))?|secret-santa\/[1-9A-HJ-NP-Za-km-z]{12}\/(?:claim|join|me\/account)|events(?:\/[A-Za-z0-9_-]+(?:\/(?:publish|close|reopen|list(?:\/new)?|guests\/[A-Za-z0-9_-]+(?:\/message)?))?)?|event-pages\/[1-9A-HJ-NP-Za-km-z]{12}\/(?:guests|me(?:\/account)?))$/;

/** Paths under the FastAPI `/api` prefix that this phase may proxy. */
export function allowedBackendPath(segments: string[]): string | null {
  if (segments.some((segment) => !SEGMENT.test(segment))) return null;
  const path = segments.join("/");
  if (!ALLOWED.test(path)) return null;
  return path;
}
