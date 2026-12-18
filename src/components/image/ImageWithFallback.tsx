'use client';

import { BLUR_ENABLED } from '@/app/config';
import { useAppState } from '@/app/AppState';
import { clsx } from 'clsx/lite';
import Image, { ImageProps } from 'next/image';
import { RefObject, useCallback, useEffect, useRef, useState } from 'react';

// blurData 由 sharp 按固定宽度生成、高度取整，自身宽高比与原图最多相差约 1.6%，
// 略微放大即可让占位图完整覆盖主图的绘制区域，否则 object-contain 下会露边
const BLUR_COVER_SCALE = 'scale-[1.02]';

export default function ImageWithFallback({
  ref: refProp,
  className,
  classNameImage = 'object-cover h-full',
  blurDataURL,
  priority,
  ...props
}: ImageProps & {
  ref?: RefObject<HTMLImageElement | null>
  classNameImage?: string
}) {
  const ref = useRef<HTMLImageElement>(null);

  const { hasLoadedWithAnimations, shouldDebugImageFallbacks } = useAppState();

  const [isLoading, setIsLoading] = useState(true);
  const [didError, setDidError] = useState(false);
  const [fadeFallbackTransition, setFadeFallbackTransition] =
    useState(!hasLoadedWithAnimations);

  const onLoad = useCallback(() => setIsLoading(false), []);
  const onError = useCallback(() => setDidError(true), []);

  useEffect(() => {
    if (
      !ref.current?.complete ||
      (ref.current?.naturalWidth ?? 0) === 0
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFadeFallbackTransition(true);
    }
  }, []);

  return (
    <div
      className={clsx(
        'flex relative',
        className,
      )}
    >
      {/* alt 由调用方通过 props 传入，规则无法静态识别 */}
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image ref={refProp ?? ref} {...{
        ...props,
        priority,
        className: classNameImage,
        onLoad,
        onError,
      }} />
      <div
        className={clsx(
          'absolute inset-0 pointer-events-none',
          'overflow-hidden',
          fadeFallbackTransition &&
            'transition-opacity duration-300 ease-in',
          !(BLUR_ENABLED && blurDataURL) && 'bg-main',
          (isLoading || didError || shouldDebugImageFallbacks)
            ? 'opacity-100'
            : 'opacity-0',
        )}
      >
        {(BLUR_ENABLED && blurDataURL)
          ? <img {...{
            // 占位图仅用于加载过渡，对辅助技术隐藏，避免与主图重复朗读 alt
            alt: '',
            'aria-hidden': true,
            src: blurDataURL,
            width: props.width,
            height: props.height,
            className: clsx(BLUR_COVER_SCALE, classNameImage),
          }} />
          :  <div className={clsx(
            'w-full h-full',
            'bg-gray-100/50 dark:bg-gray-900/50',
          )} />}
      </div>
    </div>
  );
}
