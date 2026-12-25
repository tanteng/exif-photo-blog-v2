/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Photo } from '.';
import { useDebounce } from 'use-debounce';
import { getPhotosAction } from './actions';

const formatQuery = (query: string) =>
  query.trim().toLocaleLowerCase();

// Admin-only photo search (used by the photo chooser in admin forms).
// Public keyword search has been removed: it ran an unindexed ILIKE scan
// over every photo row and was reachable without authentication.
export default function usePhotoQuery({
  query,
  isEnabled = true,
  minimumQueryLength = 2,
}: {
  query: string
  isEnabled?: boolean
  minimumQueryLength?: number
}) {
  const [isLoading, setIsLoading] = useState(false);

  const queryFormatted = useMemo(() =>
    formatQuery(query), [query]);
  const [_queryDebounced] = useDebounce(query, 500, { leading: true });
  const queryDebounced = useMemo(() =>
    formatQuery(_queryDebounced), [_queryDebounced]);

  const [photos, setPhotos] = useState<Photo[]>([]);

  const resultsNotFound =
    queryDebounced.length >= minimumQueryLength &&
    !isLoading &&
    photos.length === 0;

  const reset = useCallback(() => {
    setPhotos([]);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (queryDebounced.length >= minimumQueryLength && isEnabled) {
      setIsLoading(true);
      getPhotosAction({ query: queryDebounced })
        .then(setPhotos)
        .finally(() => setIsLoading(false));
    }
  }, [
    queryDebounced,
    minimumQueryLength,
    isEnabled,
  ]);

  useEffect(() => {
    if (queryFormatted.length >= minimumQueryLength) {
      setIsLoading(true);
    } else {
      setPhotos([]);
      setIsLoading(false);
    }
  }, [minimumQueryLength, queryFormatted]);

  return {
    queryFormatted,
    photos,
    isLoading,
    resultsNotFound,
    reset,
  };
}
