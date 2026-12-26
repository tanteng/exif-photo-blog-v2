'use server';

import { runAuthenticatedAdminServerAction } from '@/auth/server';
import { redirect } from 'next/navigation';
import { PATH_ADMIN_TAGS } from '@/app/path';
import { revalidateTagsKey, revalidateAlbumsKey } from '@/cache';
import { renamePhotoTagGlobally } from '@/photo/query';
import { isTagFavs, isTagPrivate } from '@/tag';
import { setTagHidden } from './hidden-query';

// Single action for the tag edit form: handles renaming and the
// "Visible" toggle together so the form can submit either change alone.
export const updateTagAction = async (formData: FormData) =>
  runAuthenticatedAdminServerAction(async () => {
    const tag = formData.get('tag') as string;
    const updatedTag = formData.get('updatedTag') as string;
    const visible = formData.get('visible') === 'true';

    if (!tag) { redirect(PATH_ADMIN_TAGS); }

    // `favs` is a reserved tag with dedicated sidebar rendering; `private`
    // is a virtual tag backed by hidden photos rather than a stored tag
    const isReserved = isTagFavs(tag) || isTagPrivate(tag);

    if (isReserved) { redirect(PATH_ADMIN_TAGS); }

    // renamePhotoTagGlobally carries hidden state over to the new name
    const isRenamed = Boolean(updatedTag) && updatedTag !== tag;
    if (isRenamed) {
      await renamePhotoTagGlobally(tag, updatedTag);
    }

    await setTagHidden(isRenamed ? updatedTag : tag, !visible);

    revalidateTagsKey();
    revalidateAlbumsKey();

    redirect(PATH_ADMIN_TAGS);
  });
