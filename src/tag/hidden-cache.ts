import { unstable_cache } from 'next/cache';
import { KEY_TAGS } from '@/cache';
import { getHiddenTags } from './hidden-query';

// Tagged with KEY_TAGS so `revalidateTagsKey()` (fired by every tag
// mutation) drops it alongside the unique-tag list.
export const getHiddenTagsCached = unstable_cache(
  getHiddenTags,
  [KEY_TAGS],
);
