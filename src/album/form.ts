import { AnnotatedTag, FieldSetType } from '@/photo/form';
import { Album, Albums } from '.';
import { formatCount, formatCountDescriptive } from '@/utility/string';

export const ALBUM_FORM_META: {
  key: keyof Album
  label?: string
  type: FieldSetType
  required?: boolean
  readOnly?: boolean
}[] = [
  { key: 'id', type: 'hidden', readOnly: true },
  { key: 'title', type: 'text', required: true },
  { key: 'slug', type: 'text', required: true, readOnly: true },
  { key: 'subhead', type: 'text' },
  { key: 'description', type: 'textarea' },
];

export const ALBUM_SORT_ORDER_LABEL = 'Sort Order';
export const ALBUM_SORT_ORDER_NOTE =
  'Lower appears first. Leave empty to sort last, newest first.';

// Empty input means "unset" (null), which sorts after every numbered album.
// `0` is a valid position, so the check is for an empty string rather than
// truthiness. Matching digits explicitly keeps `Number()` quirks out:
// `1e3` and `0x10` would otherwise be accepted as 1000 and 16.
export const parseAlbumSortOrder = (value: string | null | undefined) => {
  const trimmed = value?.trim() ?? '';
  if (!/^-?\d+$/.test(trimmed)) { return null; }
  return parseInt(trimmed, 10);
};

export const convertFormDataToAlbum = (formData: FormData): Album => {
  const locationString = formData.get('location') as string | undefined;
  return {
    id: formData.get('id') as string,
    title: formData.get('title') as string,
    slug: formData.get('slug') as string,
    subhead: formData.get('subhead') as string,
    description: formData.get('description') as string,
    ...locationString && { location: JSON.parse(locationString) },
    // Unchecked checkboxes are not submitted at all, so treat any value
    // other than an explicit 'true' as hidden
    hidden: formData.get('visible') !== 'true',
    sortOrder: parseAlbumSortOrder(
      formData.get('sortOrder') as string | null,
    ),
  };
};

export const convertAlbumsToAnnotatedTags = (
  albums: Albums = [],
): AnnotatedTag[] =>
  albums
    .sort((a, b) => a.album.title.localeCompare(b.album.title))
    .map(({ album, count }) => ({
      value: album.title,
      annotation: formatCount(count),
      annotationAria: formatCountDescriptive(count),
    }));

export const getAlbumTitlesFromFormData = (formData: FormData) =>
  formData.get('albums')?.toString().split(',').filter(Boolean) ?? [];
