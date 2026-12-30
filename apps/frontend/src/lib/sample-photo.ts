/** The made-up people on our templates all come from pictures named `library-sample-….jpg`. */
export const isSamplePhoto = (src?: string | null): boolean =>
  /\/uploads\/library-sample-[a-z0-9-]+\.(jpg|png)$/.test(src || "");

/** The part of its picture a canvas photo is showing. */
export const readPhotoCrop = (photo: { cropX?: number; cropY?: number; width: number; height: number }) => ({
  cropX: photo.cropX || 0,
  cropY: photo.cropY || 0,
  width: photo.width,
  height: photo.height,
});

/**
 * How to show a photo so it fills a frame exactly, trimming only what does not fit. Faces sit in
 * the upper part of most portraits, so a tall photo loses more from the bottom than the top.
 */
export function fillFrame(photoWidth: number, photoHeight: number, frameWidth: number, frameHeight: number) {
  const scale = Math.max(frameWidth / photoWidth, frameHeight / photoHeight);
  const width = frameWidth / scale;
  const height = frameHeight / scale;
  return { scale, width, height, cropX: (photoWidth - width) / 2, cropY: (photoHeight - height) / 4 };
}
