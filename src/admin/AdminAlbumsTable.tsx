import FormWithConfirm from '@/components/FormWithConfirm';
import AdminTable from '@/admin/AdminTable';
import { Fragment } from 'react';
import DeleteFormButton from '@/admin/DeleteFormButton';
import EditButton from '@/admin/EditButton';
import { pathForAdminAlbumEdit } from '@/app/path';
import { clsx } from 'clsx/lite';
import { getAppText } from '@/i18n/state/server';
import { Albums, deleteAlbumConfirmationText } from '@/album';
import AdminAlbumBadge from './AdminAlbumBadge';
import { deleteAlbumFormAction } from '@/album/actions';
import AdminHiddenIcon from './AdminHiddenIcon';

export default async function AdminAlbumsTable({
  albums,
}: {
  albums: Albums
}) {
  const appText = await getAppText();

  return (
    <AdminTable>
      {albums.map(({ album, count }) =>
        <Fragment key={album.slug}>
          <div className="pr-2 col-span-2">
            <div className={clsx(
              'inline-flex items-center gap-1.5',
              album.hidden && 'text-dim',
            )}>
              <AdminAlbumBadge {...{ album, count }} />
              {album.hidden &&
                <span className="inline-flex items-center">
                  <AdminHiddenIcon />
                </span>}
              {album.sortOrder !== null && album.sortOrder !== undefined &&
                <span className={clsx(
                  'px-[5px] py-[3px] sm:ml-[3px]',
                  'text-xs leading-none',
                  'bg-medium text-main rounded-sm',
                )}>
                  {album.sortOrder}
                </span>}
            </div>
          </div>
          <div className={clsx(
            'flex flex-nowrap',
            'gap-2 sm:gap-3 items-center',
          )}>
            <EditButton path={pathForAdminAlbumEdit(album)} />
            <FormWithConfirm
              action={deleteAlbumFormAction}
              confirmText={deleteAlbumConfirmationText(album, count, appText)}
            >
              <input type="hidden" name="album" value={album.id} />
              <DeleteFormButton clearLocalState />
            </FormWithConfirm>
          </div>
        </Fragment>)}
    </AdminTable>
  );
}
