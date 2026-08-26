'use client';

import { Photo } from '.';
import {
  getNextImageUrlForRequest,
  NextImageSize,
} from '@/platforms/next-image';

// Subset of next/image srcset sizes chosen for grid layouts.
// 4 cols @ >=1280px (25vw) at 3x DPI ≈ 1920px — these three sizes
// cover every realistic viewport/DPR combo while keeping preload
// payload small. (Full next/image srcset is 9 sizes: 200, 640, 750,
// 828, 1080, 1200, 1920, 2048, 3840.)
const PRELOAD_SIZES: NextImageSize[] = [640, 1080, 1920];

// Typical grid layout: 4 cols @ >=1280px (25vw), 3 cols @ >=1024px
// (33vw), 2 cols @ >=640px (50vw), 1 col otherwise.
const PRELOAD_IMAGESIZES =
  '(min-width: 1280px) 25vw,' +
  ' (min-width: 1024px) 33vw,' +
  ' (min-width: 640px) 50vw,' +
  ' 100vw';

// LCP candidate + one backup. Going beyond this trades meaningful
// preload bandwidth for diminishing returns (extra tiles aren't in
// the initial viewport anyway).
const PHOTO_PRELOAD_LIMIT = 2;

const buildPhotoSrcSet = (photoUrl: string) =>
  PRELOAD_SIZES
    .map(size =>
      `${getNextImageUrlForRequest({ imageUrl: photoUrl, size })} ${size}w`,
    )
    .join(', ');

export default function PhotoPreloadLinks({ photos }: { photos: Photo[] }) {
  const topPhotos = photos.slice(0, PHOTO_PRELOAD_LIMIT);
  return (
    <>
      {topPhotos.map(photo => {
        const srcset = buildPhotoSrcSet(photo.url);
        return (
          <link
            key={photo.id}
            rel="preload"
            as="image"
            imageSrcSet={srcset}
            imageSizes={PRELOAD_IMAGESIZES}
            fetchPriority="high"
          />
        );
      })}
    </>
  );
}