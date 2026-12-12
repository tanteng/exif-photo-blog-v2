import AnimateItems from '@/components/AnimateItems';
import { Photo } from '.';
import PhotoLarge from './PhotoLarge';
import { RevalidatePhoto } from './InfinitePhotoScroll';

export default function PhotosLarge({
  photos,
  animate = true,
  onLastPhotoVisible,
  revalidatePhoto,
  showStorageCheck,
}: {
  photos: Photo[]
  animate?: boolean
  onLastPhotoVisible?: () => void
  revalidatePhoto?: RevalidatePhoto
  showStorageCheck?: boolean
}) {
  return (
    <AnimateItems
      className="space-y-1"
      type={animate ? 'scale' : 'none'}
      duration={0.7}
      staggerDelay={0.15}
      distanceOffset={0}
      staggerOnFirstLoadOnly
      items={photos.map((photo, index) =>
        <PhotoLarge
          key={photo.id}
          photo={photo}
          priority={index <= 1}
          // Never prefetch camera/lens/recipe/tag links on the /full feed.
          // PhotoLarge defaults this to true, and the old expression
          // (`prefetchFirstPhotoLinks && index === 0`) evaluated to
          // undefined whenever the prop was omitted — falling back to
          // true for every photo. With ~24 photos per batch that fired
          // 80+ RSC prefetches per first paint.
          prefetchRelatedLinks={false}
          revalidatePhoto={revalidatePhoto}
          shouldZoomOnFKeydown={false}
          onVisible={index === photos.length - 1
            ? onLastPhotoVisible
            : undefined}
          showStorageCheck={showStorageCheck}
        />)}
      itemKeys={photos.map(photo => photo.id)}
    />
  );
}
