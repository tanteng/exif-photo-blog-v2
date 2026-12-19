'use client';

import { BLUR_ENABLED } from '@/app/config';
import { useAppState } from '@/app/AppState';
import { clsx } from 'clsx/lite';
import Image, { ImageProps } from 'next/image';
import { RefObject, useCallback, useEffect, useRef, useState } from 'react';

export default function ImageWithFallback({
  ref: refProp,
  className,
  classNameImage = 'h-full',
  fit = 'cover',
  blurDataURL,
  priority,
  ...props
}: ImageProps & {
  ref?: RefObject<HTMLImageElement | null>
  classNameImage?: string
  fit?: 'cover' | 'contain'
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

  const isContain = fit === 'contain';
  // 主图宽高比由 width/height 属性给出；blurData 自身宽高比因高度取整与原图
  // 最多相差 1.6%，直接沿用 object-fit 会露边或溢出，所以占位图改为按主图
  // 宽高比在容器内等比缩放（等价于主图的 contain 绘制区域），再拉伸填满该区域
  const aspectRatio = Number(props.width) / Number(props.height);
  const isSizedByAspectRatio = isContain && Number.isFinite(aspectRatio);

  const placeholderClassName = isSizedByAspectRatio
    ? 'absolute inset-0 m-auto'
    : 'w-full h-full';

  const placeholderImageClassName = clsx(
    placeholderClassName,
    isSizedByAspectRatio
      ? 'object-fill'
      : isContain ? 'object-contain' : 'object-cover',
  );

  const placeholderStyle = isSizedByAspectRatio
    ? {
      width: `min(100cqw, calc(100cqh * ${aspectRatio}))`,
      height: `min(100cqh, calc(100cqw / ${aspectRatio}))`,
    }
    : undefined;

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
        className: clsx(
          isContain ? 'object-contain' : 'object-cover',
          classNameImage,
        ),
        onLoad,
        onError,
      }} />
      <div
        className={clsx(
          'absolute inset-0 pointer-events-none',
          'overflow-hidden',
          // 占位图按容器查询单位计算尺寸，需要 overlay 作为尺寸容器
          isSizedByAspectRatio && '[container-type:size]',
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
            className: placeholderImageClassName,
            style: placeholderStyle,
          }} />
          :  <div {...{
            className: clsx(
              placeholderClassName,
              'bg-gray-100/50 dark:bg-gray-900/50',
            ),
            style: placeholderStyle,
          }} />}
      </div>
    </div>
  );
}
