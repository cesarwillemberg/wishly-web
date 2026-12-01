export type PixelArea = { x: number; y: number; width: number; height: number };

/** The API accepts JPEG, PNG or WebP up to 1 MB, so the photo is re-encoded as a small JPEG. */
export const AVATAR_MAX_BYTES = 1_000_000;
export const PHOTO_PICK_MAX_BYTES = 15_000_000;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Não foi possível abrir essa imagem."));
    image.src = src;
  });
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** Crops the chosen square and shrinks the quality until it fits the 1 MB limit. */
export async function cropToAvatar(src: string, area: PixelArea, size = 512): Promise<Blob> {
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Não foi possível preparar a imagem.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, size, size);
  for (const quality of [0.9, 0.8, 0.7, 0.55]) {
    const blob = await toBlob(canvas, quality);
    if (blob && blob.size <= AVATAR_MAX_BYTES) return blob;
  }
  throw new Error("A foto ficou grande demais. Escolha outra imagem.");
}
