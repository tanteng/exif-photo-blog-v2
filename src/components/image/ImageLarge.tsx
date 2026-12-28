import { IMAGE_QUALITY } from '@/app/config';
import {
  IMAGE_SIZES_LARGE,
  IMAGE_WIDTH_LARGE,
  CustomImageProps,
} from '.';
import ImageWithFallback from './ImageWithFallback';

export default function ImageLarge(props: CustomImageProps) {
  const {
    aspectRatio,
    ...rest
  } = props;
  return (
    <ImageWithFallback {...{
      ...rest,
      width: IMAGE_WIDTH_LARGE,
      height: Math.round(IMAGE_WIDTH_LARGE / aspectRatio),
      quality: IMAGE_QUALITY,
      sizes: IMAGE_SIZES_LARGE,
    }} />
  );
};
