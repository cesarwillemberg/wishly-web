import sharp from "sharp";

/**
 * Longest edge kept. A card shows about 320 CSS px (390 px wide on a phone), so 800 px covers
 * a 2x screen. Larger store photos only cost server CPU and bytes.
 */
export const MAX_EDGE = 800;
export const WEBP_QUALITY = 75;

/**
 * Re-encodes a store image as WebP when the browser accepts it. Returns null when the original
 * should be sent as it is (SVG, a client without WebP, or a WebP that is already small enough).
 */
export async function compressImage(
  payload: ArrayBuffer,
  contentType: string,
  accept: string,
): Promise<{ body: Buffer; type: string } | null> {
  if (!contentType.startsWith("image/") || contentType.includes("svg")) return null;
  if (!accept.includes("image/webp")) return null;

  const input = sharp(Buffer.from(payload), { failOn: "none" });
  if (contentType.includes("webp")) {
    const { width = 0, height = 0 } = await input.metadata();
    if (width <= MAX_EDGE && height <= MAX_EDGE) return null;
  }

  const body = await input
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();
  return { body, type: "image/webp" };
}
