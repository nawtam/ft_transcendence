const AVATAR_SIZE = 256;
// Same limit as the game service (security/avatar.js).
const MAX_BYTES = 40 * 1024;
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
// Tried in order until the image is light enough.
const QUALITIES = [0.85, 0.7, 0.5, 0.3];

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

/** Crops the image to a centered square, shrinks it to 256 x 256 and returns it as base64 JPEG. */
export async function resizeAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choisis une image (JPEG, PNG ou WebP).');
  if (file.size > MAX_SOURCE_BYTES) throw new Error("L'image doit faire moins de 10 Mo.");

  const source = await createImageBitmap(file).catch(() => null);
  if (!source) throw new Error("Cette image est illisible. Essaie avec un autre fichier.");

  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error("Ton navigateur ne peut pas préparer l'image.");

  // JPEG has no transparency: without this, transparent areas would turn black.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  const side = Math.min(source.width, source.height);
  const left = (source.width - side) / 2;
  const top = (source.height - side) / 2;
  context.drawImage(source, left, top, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  source.close();

  for (const quality of QUALITIES) {
    const blob = await toJpeg(canvas, quality);
    if (blob && blob.size <= MAX_BYTES) return toBase64(blob);
  }
  throw new Error('Cette image est trop lourde. Essaie avec une autre.');
}
