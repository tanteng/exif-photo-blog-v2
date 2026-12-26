import AdminChildPage from '@/components/AdminChildPage';
import { redirect } from 'next/navigation';
import { getPhotosCached, getPhotosMetaCached } from '@/photo/cache';
import AdminTagForm from '@/admin/AdminTagForm';
import { PATH_ADMIN, PATH_ADMIN_TAGS, pathForTag } from '@/app/path';
import PhotoLightbox from '@/photo/PhotoLightbox';
import AdminTagBadge from '@/admin/AdminTagBadge';
import { isTagHidden } from '@/tag/hidden-query';
import { isTagFavs, isTagPrivate } from '@/tag';

const MAX_PHOTO_TO_SHOW = 6;

interface Props {
  params: Promise<{ tag: string }>
}

export default async function TagPageEdit({
  params,
}: Props) {
  const { tag: tagFromParams } = await params;

  const tag = decodeURIComponent(tagFromParams);
  
  const [
    { count },
    photos,
    hidden,
  ] = await Promise.all([
    getPhotosMetaCached({ tag, hidden: 'include' }),
    getPhotosCached({ tag, limit: MAX_PHOTO_TO_SHOW, hidden: 'include' }),
    isTagHidden(tag),
  ]);

  if (count === 0) { redirect(PATH_ADMIN); }

  return (
    <AdminChildPage
      backPath={PATH_ADMIN_TAGS}
      backLabel="Tags"
      breadcrumb={<AdminTagBadge {...{ tag, count, hideBadge: true }} />}
    >
      <AdminTagForm {...{
        tag,
        isHidden: hidden,
        isVisibilityEditable: !isTagFavs(tag) && !isTagPrivate(tag),
      }}>
        <PhotoLightbox
          {...{ count, photos, tag }}
          maxPhotosToShow={MAX_PHOTO_TO_SHOW}
          moreLink={pathForTag(tag)}
        />
      </AdminTagForm>
    </AdminChildPage>
  );
};
