import CommandKClient from './CommandKClient';
import { getPhotosMetaCached } from '@/photo/cache';
import { photoQuantityText } from '@/photo';
import { getDataForCategoriesCached } from '@/category/cache';
import { getAppText } from '@/i18n/state/server';

export default async function CommandK() {
  const [
    count,
    categories,
  ] = await Promise.all([
    getPhotosMetaCached()
      .then(({ count }) => count)
      .catch(() => 0),
    getDataForCategoriesCached(),
  ]);

  const appText = await getAppText();

  // Albums marked hidden in the admin are omitted here too, matching the
  // homepage sidebar. Their pages stay reachable by direct link.
  const visibleCategories = {
    ...categories,
    albums: categories.albums.filter(({ album }) => !album.hidden),
  };

  return (
    <CommandKClient
      {...visibleCategories}
      footer={photoQuantityText(count, appText, false)}
    />
  );
}
