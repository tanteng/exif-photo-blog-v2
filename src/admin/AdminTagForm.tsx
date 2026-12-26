'use client';

import SubmitButtonWithStatus from '@/components/SubmitButtonWithStatus';
import Link from 'next/link';
import { PATH_ADMIN_TAGS } from '@/app/path';
import FieldsetWithStatus from '@/components/FieldsetWithStatus';
import { ReactNode, useMemo, useState } from 'react';
import { parameterize } from '@/utility/string';
import { useAppState } from '@/app/AppState';
import { updateTagAction } from '@/tag/actions';
import {
  HIDDEN_FROM_LISTS_DESCRIPTION,
  VISIBLE_LABEL,
} from '@/category/visibility';

export default function AdminTagForm({
  tag,
  isHidden,
  isVisibilityEditable = true,
  children,
}: {
  tag: string
  isHidden?: boolean
  isVisibilityEditable?: boolean
  children?: ReactNode
}) {
  const { invalidateSwr } = useAppState();

  const [updatedTagRaw, setUpdatedTagRaw] = useState(tag);

  const [isVisible, setIsVisible] = useState(!isHidden);

  const updatedTag = useMemo(() =>
    parameterize(updatedTagRaw)
  , [updatedTagRaw]);

  const isRenamed = Boolean(updatedTag) && updatedTag !== tag;

  const isVisibilityModified = isVisible === Boolean(isHidden);

  // Allow submitting when either the name or the visibility changed
  const isFormValid = isRenamed || isVisibilityModified;

  return (
    <form
      action={updateTagAction}
      className="space-y-8"
    >
      <FieldsetWithStatus
        label="New Tag Name"
        value={updatedTagRaw}
        onChange={setUpdatedTagRaw}
      />
      {isVisibilityEditable &&
        <FieldsetWithStatus
          id="visible"
          type="checkbox"
          label={VISIBLE_LABEL}
          note={HIDDEN_FROM_LISTS_DESCRIPTION}
          value={isVisible ? 'true' : 'false'}
          onChange={value => setIsVisible(value === 'true')}
          isModified={isVisibilityModified}
        />}
      {/* Form data: tag to be replaced */}
      <input
        name="tag"
        value={tag}
        hidden
        readOnly
      />
      {/* Form data: updated tag */}
      <input
        name="updatedTag"
        value={updatedTag}
        hidden
        readOnly
      />
      {children}
      <div className="flex gap-3">
        <Link
          className="button"
          href={PATH_ADMIN_TAGS}
        >
          Cancel
        </Link>
        <SubmitButtonWithStatus
          disabled={!isFormValid}
          onFormSubmit={invalidateSwr}
        >
          Update
        </SubmitButtonWithStatus>
      </div>
    </form>
  );
}
