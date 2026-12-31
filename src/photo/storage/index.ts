import {
  getNextImageUrlForRequest,
  NextImageSize,
} from '@/platforms/next-image';
import {
  generateFileNameWithId,
  getFileNamePartsFromStorageUrl,
  getSignedUrlForUrl,
  getStorageUrlsForPrefix,
  uploadFileFromClient,
} from '@/platforms/storage';
import { Photo } from '..';
import { fetchBase64ImageFromUrl } from '@/utility/image';

const PREFIX_PHOTO = 'photo';
const PREFIX_UPLOAD = 'upload';

const EXTENSION_DEFAULT = 'jpg';
const EXTENSION_OPTIMIZED = 'jpg';

// For the time being, make compatible with `next/image` sizes
const OPTIMIZED_FILE_SIZES = [{
  suffix: 'sm',
  size: 200,
  quality: 90,
}, {
  suffix: 'md',
  size: 640,
  quality: 90,
}, {
  suffix: 'lg',
  size: 1080,
  quality: 80,
}] as const satisfies {
  suffix: string
  size: NextImageSize
  quality: number
}[];

type OptimizedSuffix = (typeof OPTIMIZED_FILE_SIZES)[number]['suffix'];

const OPTIMIZED_SUFFIX_DEFAULT: OptimizedSuffix = 'md';

const getOptimizedFileName = ({
  fileNameBase,
  suffix,
}: {
  fileNameBase: string
  suffix: OptimizedSuffix
}) =>
  `${fileNameBase}-${suffix}.${EXTENSION_OPTIMIZED}`;

const getOptimizedUrl =({
  urlBase,
  fileNameBase,
  suffix,
}: {
  urlBase: string
  fileNameBase: string
  suffix: OptimizedSuffix
}) =>
  `${urlBase}/${getOptimizedFileName({ fileNameBase, suffix })}`;

export const getOptimizedPhotoFileMeta = (fileNameBase: string) =>
  OPTIMIZED_FILE_SIZES.map(({ suffix, ...rest }) => ({
    ...rest,
    fileName: getOptimizedFileName({ fileNameBase, suffix }),
  }));

export const getOptimizedUrlsFromPhotoUrl = (url: string) => {
  const { urlBase, fileNameBase } = getFileNamePartsFromStorageUrl(url);
  return getOptimizedPhotoFileMeta(fileNameBase).map(({ fileName }) =>
    `${urlBase}/${fileName}`);
};

export const generateRandomFileNameForPhoto = () =>
  generateFileNameWithId(PREFIX_PHOTO);

export const getStorageUploadUrls = () =>
  getStorageUrlsForPrefix(`${PREFIX_UPLOAD}-`);

export const getStoragePhotoUrls = () =>
  getStorageUrlsForPrefix(`${PREFIX_PHOTO}-`);

export const uploadTempPhotoFromClient = (
  file: File | Blob,
  extension = EXTENSION_DEFAULT,
) =>
  uploadFileFromClient(file, PREFIX_UPLOAD, extension);

export const uploadPhotoFromClient = (
  file: File | Blob,
  extension = EXTENSION_DEFAULT,
) =>
  uploadFileFromClient(file, PREFIX_PHOTO, extension);

const getSuffixFromNextImageSize = (nextSize: NextImageSize) =>
  OPTIMIZED_FILE_SIZES.find(({ size }) => size === nextSize)?.suffix
    ?? OPTIMIZED_SUFFIX_DEFAULT;

export const getOptimizedPhotoUrl = (
  args: Parameters<typeof getNextImageUrlForRequest>[0] & {
    useNextImage?: boolean
  },
) => {
  const { useNextImage = true } = args;
  const suffix = getSuffixFromNextImageSize(args.size);
  const {
    urlBase,
    fileNameBase,
  } = getFileNamePartsFromStorageUrl(args.imageUrl);
  return useNextImage
    ? getNextImageUrlForRequest(args)
    : getOptimizedUrl({ urlBase, fileNameBase, suffix });
};

// Generate small, low-bandwidth images for quick manipulations such as
// generating blur data or image thumbnails for AI text generation
export const getOptimizedPhotoUrlForManipulation = (
  imageUrl: string,
  addBypassSecret?: boolean,
) =>
  getOptimizedPhotoUrl({ imageUrl, addBypassSecret, size: 640 });

export const getOptimizedPhotoUrlForSuffix = (
  url: string,
  suffix: OptimizedSuffix,
) => {
  const { urlBase, fileNameBase } = getFileNamePartsFromStorageUrl(url);
  return getOptimizedUrl({ urlBase, fileNameBase, suffix });
};

const getTestOptimizedPhotoUrl = (url: string) =>
  getOptimizedPhotoUrlForSuffix(url, 'sm');

// The check hits the public CDN URL, which intermittently resolves to edge
// IPs unreachable from the server (10s connect timeout). Only used to decide
// whether legacy storage needs opportunistic backfill, so fail open: a false
// positive merely skips one backfill, while throwing would fail the whole
// admin save (server action 500).
const OPTIMIZED_FILE_CHECK_TIMEOUT_MS = 3000;

export const doesPhotoUrlHaveOptimizedFiles = async (url: string) =>
  fetch(getTestOptimizedPhotoUrl(url), {
    signal: AbortSignal.timeout(OPTIMIZED_FILE_CHECK_TIMEOUT_MS),
  })
    .then(res => res.ok)
    .catch(() => true);

export const getStorageUrlsForPhoto = async ({ url }: Photo) => {
  const getSortScoreForUrl = (url: string) => {
    const { fileNameBase } = getFileNamePartsFromStorageUrl(url);
    if (fileNameBase.endsWith('-sm')) { return 1; }
    if (fileNameBase.endsWith('-md')) { return 2; }
    if (fileNameBase.endsWith('-lg')) { return 3; }
    return 0;
  };

  const { fileNameBase } = getFileNamePartsFromStorageUrl(url);

  return getStorageUrlsForPrefix(fileNameBase).then(urls =>
    urls.sort((a, b) => getSortScoreForUrl(a.url) - getSortScoreForUrl(b.url)),
  );
};

export const getDataUrlsForPhotos = async (
  photos: Photo[],
  optimizedSuffix: OptimizedSuffix,
  nextImageWidth: NextImageSize,
  addBypassSecret: boolean,
  // Optional server-only normalizer (e.g. sharp-based `resizeImageFromUrl`)
  // injected by the caller to avoid importing sharp into this shared
  // module's dependency graph. Returns a base64 data URL ('' on failure).
  normalizeFromUrl?: (url: string, width?: number) => Promise<string>,
): Promise<{ id: string, urlData: string }[]> =>
  Promise.all(photos
    .map(async({ id, url }) => {
      // Check for pre-generated optimized image first
      const optimizedUrl = await getSignedUrlForUrl(
        getOptimizedPhotoUrlForSuffix(url, optimizedSuffix),
        'GET',
      );
      const optimizedUrlData = await fetchBase64ImageFromUrl(optimizedUrl);

      if (optimizedUrlData) {
        return { id, urlData: optimizedUrlData };
      }

      // Fall back to re-encoding the original via the injected sharp
      // normalizer. This avoids the build-time `/_next/image`
      // self-request (unreliable during prerender) and guarantees a
      // satori-decodable baseline JPEG, preventing "Invalid JPEG"
      // errors from aborting the build.
      if (normalizeFromUrl) {
        const normalized = await normalizeFromUrl(url, nextImageWidth);
        if (normalized) {
          return { id, urlData: normalized };
        }
      }

      // Last resort: the `next/image` optimization endpoint
      const nextImageUrl = getOptimizedPhotoUrl({
        imageUrl: url,
        size: nextImageWidth,
        addBypassSecret,
      });
      const nextImageUrlData = await fetchBase64ImageFromUrl(nextImageUrl);
      return { id, urlData: nextImageUrlData };
    }))
    // Keep successfully-loaded photos; skip any that failed so a single
    // bad image degrades the grid gracefully instead of blanking it.
    .then(urls => urls.filter(
      (u): u is { id: string, urlData: string } => Boolean(u.urlData),
    ));
