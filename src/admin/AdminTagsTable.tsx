import FormWithConfirm from '@/components/FormWithConfirm';
import { deletePhotoTagGloballyFormAction } from '@/photo/actions';
import AdminTable from '@/admin/AdminTable';
import { Fragment } from 'react';
import DeleteFormButton from '@/admin/DeleteFormButton';
import { Tags, deleteTagConfirmationText, sortTags } from '@/tag';
import EditButton from '@/admin/EditButton';
import { pathForAdminTagEdit } from '@/app/path';
import { clsx } from 'clsx/lite';
import AdminTagBadge from './AdminTagBadge';
import AdminHiddenIcon from './AdminHiddenIcon';
import { getAppText } from '@/i18n/state/server';

export default async function AdminTagsTable({
  tags,
  hiddenTags = [],
}: {
  tags: Tags
  hiddenTags?: string[]
}) {
  const appText = await getAppText();

  const isHidden = (tag: string) => hiddenTags.includes(tag);

  return (
    <AdminTable>
      {sortTags(tags).map(({ tag, count }) =>
        <Fragment key={tag}>
          <div className="pr-2 col-span-2">
            <div className={clsx(
              'inline-flex items-center gap-1.5',
              isHidden(tag) && 'text-dim',
            )}>
              <AdminTagBadge {...{ tag, count }} />
              {isHidden(tag) &&
                <span className="inline-flex items-center">
                  <AdminHiddenIcon />
                </span>}
            </div>
          </div>
          <div className={clsx(
            'flex flex-nowrap',
            'gap-2 sm:gap-3 items-center',
          )}>
            <EditButton path={pathForAdminTagEdit(tag)} />
            <FormWithConfirm
              action={deletePhotoTagGloballyFormAction}
              confirmText={deleteTagConfirmationText(tag, count, appText)}
            >
              <input type="hidden" name="tag" value={tag} />
              <DeleteFormButton clearLocalState />
            </FormWithConfirm>
          </div>
        </Fragment>)}
    </AdminTable>
  );
}
