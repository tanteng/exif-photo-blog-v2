'use client';

import { clsx } from 'clsx/lite';
import {
  Photo,
  PhotoDateRangePostgres,
  formattedDateRangeForPhotos,
  titleForPhoto,
} from '.';
import { PhotoSetCategory } from '../category';
import ShareButton from '@/share/ShareButton';
import AnimateItems from '@/components/AnimateItems';
import { Fragment, ReactNode } from 'react';
import DivDebugBaselineGrid from '@/components/DivDebugBaselineGrid';
import PhotoPrevNextActions from './PhotoPrevNextActions';
import PhotoLink from './PhotoLink';
import ResponsiveText from '@/components/primitives/ResponsiveText';
import { useAppState } from '@/app/AppState';
import { GRID_GAP_CLASSNAME } from '@/components';
import { useAppText } from '@/i18n/state/client';

export default function PhotoHeader({
  photos,
  selectedPhoto,
  entity,
  entityVerb: _entityVerb,
  entityDescription,
  entitySubhead,
  indexNumber,
  count,
  dateRange,
  richContent,
  hasAiTextGeneration,
  includeShareButton,
  ...categories
}: {
  photos: Photo[]
  selectedPhoto?: Photo
  entity?: ReactNode
  entityVerb?: string
  entityDescription?: string
  entitySubhead?: string
  indexNumber?: number
  count?: number
  dateRange?: PhotoDateRangePostgres
  richContent?: ReactNode
  hasAiTextGeneration: boolean
  includeShareButton?: boolean
} & PhotoSetCategory) {
  const { isGridHighDensity } = useAppState();

  const appText = useAppText();

  const entityVerb = _entityVerb ?? appText.photo.photo.toLocaleUpperCase();

  const { start, end } = formattedDateRangeForPhotos(photos, dateRange);

  const selectedPhotoIndex = selectedPhoto
    ? photos.findIndex(photo => photo.id === selectedPhoto.id)
    : undefined;

  const paginationIndex = indexNumber || (selectedPhotoIndex ?? 0 + 1);
  const paginationCount = count ?? photos.length;

  const headerType = selectedPhotoIndex === undefined
    ? 'photo-set'
    : entity
      ? 'photo-detail-with-entity'
      : 'photo-detail';

  const renderPrevNext =
    <PhotoPrevNextActions {...{
      photo: selectedPhoto,
      photos,
      hasAiTextGeneration,
      ...categories,
    }} />;

  const renderDateRange =
    <span className="text-dim uppercase text-right">
      {start === end
        ? start
        : <>{end}<br />&ndash; {start}</>}
    </span>;

  const renderContentA = entity
    ? <div>
      <div>{entity}</div>
      {entitySubhead &&
        <div className="text-dim whitespace-normal">
          {entitySubhead}
        </div>}
    </div>
    : (
      selectedPhoto !== undefined &&
        <PhotoLink
          photo={selectedPhoto}
          className="uppercase font-bold truncate"
        >
          {titleForPhoto(selectedPhoto, true)}
        </PhotoLink>);

  // Photo set pages have a photo grid directly beneath this header, so mirror
  // PhotoGrid's column counts to keep track widths aligned with the tiles.
  // Photo detail pages have no grid below them and keep their own 4-column
  // layout, whose col-spans are tuned for it (title spans 3, nav 1).
  const isPhotoSet = headerType === 'photo-set';

  const gridColsClassName = isPhotoSet
    ? isGridHighDensity
      ? 'grid-cols-3 xs:grid-cols-4 lg:grid-cols-6'
      : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-3 lg:grid-cols-4'
    : isGridHighDensity
      ? 'grid-cols-4 lg:grid-cols-6'
      : 'grid-cols-4 md:grid-cols-3 lg:grid-cols-4';

  // Full-width span for the rich content block, matching gridColsClassName.
  const fullSpanClassName = isPhotoSet
    ? isGridHighDensity
      ? 'col-span-3 xs:col-span-4 lg:col-span-4'
      : 'col-span-3 sm:col-span-4 md:col-span-3 lg:col-span-3'
    : isGridHighDensity
      ? 'col-span-4 lg:col-span-4'
      : 'col-span-4 lg:col-span-3';

  const renderBlock = (content: ReactNode) =>
    <DivDebugBaselineGrid
      className={clsx(
        'grid',
        GRID_GAP_CLASSNAME,
        'items-start',
        gridColsClassName,
      )}
    >
      {content}
    </DivDebugBaselineGrid>;

  return (
    <AnimateItems
      type="none"
      items={[<Fragment key="PhotoHeader">
        {renderBlock(<>
          {/* Content A: Filter Set or Photo Title */}
          <div className={clsx(
            'inline-flex uppercase',
            // photo-set spans per breakpoint, filling the track count exactly:
            //   high: 3 cols (A2 B1, C hidden) → 4 cols xs (A2 B2, C hidden)
            //         → 4 cols sm (A2 B1 C1) → 6 cols lg (A3 B2 C1)
            //   low:  3 cols (A2 B1, C hidden) → 4 cols sm (A2 B1 C1)
            //         → 3 cols md (A1 B1 C1) → 4 cols lg (A2 B1 C1)
            headerType === 'photo-set'
              ? isGridHighDensity
                ? 'col-span-2 lg:col-span-3'
                : 'col-span-2 md:col-span-1 lg:col-span-2'
              : headerType === 'photo-detail-with-entity'
                ? isGridHighDensity
                  ? 'col-span-2 lg:col-span-3'
                  : 'col-span-2 md:col-span-1 lg:col-span-2'
                : isGridHighDensity
                  ? 'col-span-3 sm:col-span-3 lg:col-span-5 w-[110%] xl:w-full'
                  : 'col-span-3 md:col-span-2 lg:col-span-3 w-[110%] xl:w-full',
          )}>
            {headerType === 'photo-detail-with-entity'
              ? renderContentA
              // Necessary for title truncation
              : <h1 className={clsx(
                'w-full truncate',
                headerType !== 'photo-detail' && 'pr-1 sm:pr-2',
              )}>
                {renderContentA}
              </h1>}
          </div>
          {/* Content B: Filter Set Meta or Photo Pagination */}
          <div className={clsx(
            'inline-flex gap-1 self-start',
            'uppercase text-dim',
            headerType === 'photo-set'
              ? isGridHighDensity
                ? 'col-span-1 xs:col-span-2 sm:col-span-1 lg:col-span-2'
                : 'col-span-1 sm:col-span-1'
              : headerType === 'photo-detail-with-entity'
                ? isGridHighDensity
                  ? 'col-span-1 lg:col-span-2'
                  : 'col-span-1'
                : 'hidden!',
          )}>
            {entity && <>
              {headerType === 'photo-set'
                ? <>
                  {entityDescription}
                  {includeShareButton &&
                    <ShareButton {...{
                      photos,
                      ...categories,
                      count,
                      dateRange,
                      className: 'translate-x-[1px] translate-y-[1.5px] w-4',
                      prefetch: true,
                      dim: true,
                    }} />}
                </>
                : <ResponsiveText
                  shortText={appText.utility.paginate(
                    paginationIndex,
                    paginationCount,
                  )}
                >
                  {appText.utility.paginateAction(
                    paginationIndex,
                    paginationCount,
                    entityVerb)}
                </ResponsiveText>}
            </>}
          </div>
          {/* Content C: Nav */}
          <div className={clsx(
            headerType === 'photo-set'
              ? 'hidden sm:flex'
              : 'flex',
            'justify-end',
            // Make full height for prev/next symbols
            'max-sm:h-full',
          )}>
            {selectedPhoto
              ? renderPrevNext
              : renderDateRange}
          </div>
        </>)}
        {richContent && renderBlock(
          <div className={clsx(
            // Use 2/3 or 3/4 grid on larger screens
            fullSpanClassName,
            'mt-12',
          )}>
            {richContent}
          </div>,
        )}
      </Fragment>]}
    />
  );
}
