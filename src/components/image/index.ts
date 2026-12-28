import { ComponentProps } from 'react';
import ImageWithFallback from './ImageWithFallback';

// Height determined by intrinsic photo aspect ratio
export const IMAGE_WIDTH_SMALL = 50;
// Height determined by intrinsic photo aspect ratio
export const IMAGE_WIDTH_MEDIUM = 300;
// Height determined by intrinsic photo aspect ratio
export const IMAGE_WIDTH_LARGE = 1000;

// Without `sizes`, next/image emits a 1x/2x srcSet (1080w / 2048w) and a
// DPR-3 phone always downloads the 2048w candidate — roughly 3x the pixels
// it can display. On /full that pushed iOS WebKit over its process memory
// limit and the page got killed (Safari then restores the history entry,
// which looks like a random full-page reload).
// Mobile: the image spans the viewport, so 100vw * DPR selects the nearest
// candidate (1200w on a 390pt iPhone). Desktop: unchanged — DPR 2 still
// resolves to 2048w, the largest candidate in `images.deviceSizes`.
export const IMAGE_SIZES_LARGE = '(max-width: 640px) 100vw, 1080px';

export type CustomImageProps = ComponentProps<typeof ImageWithFallback> & {
  aspectRatio: number
}
