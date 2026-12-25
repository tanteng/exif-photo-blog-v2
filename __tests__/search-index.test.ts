import {
  PhotoSearchIndexEntry,
  matchesSearchIndexEntry,
  searchPhotoIndex,
  photoFromSearchIndexEntry,
} from '@/photo/search-index';

const entry = (
  overrides: Partial<PhotoSearchIndexEntry> = {},
): PhotoSearchIndexEntry => ({
  id: '1hWw2cMA',
  t: '小竹林',
  c: '树荫下一座三角玻璃屋，门口摆满鲜花',
  g: ['胶片', '深圳'],
  d: '2026-12-25 13:27:20',
  a: 0.705,
  u: 'https://assets.tanteng.space/photo-tcUYfBMTbjahucqp.jpeg',
  e: 'jpeg',
  ...overrides,
});

const index = [
  entry(),
  entry({
    id: '5kq7y0pR',
    t: '小圆桌',
    c: '福田 Dogi & Kiki 咖啡店，没对上焦的胶片相机与咖啡',
    g: ['胶片', '深圳', '咖啡', '随拍'],
  }),
  entry({
    id: 'DAxHQ56I',
    t: '暮色广场',
    c: '福田卓越广场，金色楼体和一片紫色的天空。',
    g: ['胶片', '深圳', '夕阳'],
  }),
];

describe('search-index', () => {
  describe('matchesSearchIndexEntry', () => {
    it('matches a substring of the title', () => {
      expect(matchesSearchIndexEntry(entry(), '竹林')).toBe(true);
      expect(matchesSearchIndexEntry(entry(), '竹')).toBe(true);
    });

    it('matches a substring of the caption', () => {
      expect(matchesSearchIndexEntry(entry(), '玻璃屋')).toBe(true);
    });

    it('matches a tag, which the old SQL search never searched', () => {
      expect(matchesSearchIndexEntry(entry(), '胶片')).toBe(true);
      expect(matchesSearchIndexEntry(entry(), '深圳')).toBe(true);
    });

    it('is case-insensitive, mirroring ILIKE', () => {
      const withLatin = entry({ c: 'Fujifilm Superia 400' });
      expect(matchesSearchIndexEntry(withLatin, 'fujifilm')).toBe(true);
      expect(matchesSearchIndexEntry(withLatin, 'SUPERIA')).toBe(true);
    });

    it('does not match unrelated text', () => {
      expect(matchesSearchIndexEntry(entry(), '东京')).toBe(false);
    });

    it('never matches an empty query', () => {
      expect(matchesSearchIndexEntry(entry(), '')).toBe(false);
    });

    it('requires a contiguous substring, like ILIKE', () => {
      // "三角玻璃" is contiguous in the caption
      expect(matchesSearchIndexEntry(entry(), '三角玻璃')).toBe(true);
      // "玻璃三角" is not
      expect(matchesSearchIndexEntry(entry(), '玻璃三角')).toBe(false);
    });
  });

  describe('searchPhotoIndex', () => {
    it('returns every match', () => {
      expect(searchPhotoIndex(index, '福田')).toHaveLength(2);
    });

    it('returns nothing for an empty or whitespace query', () => {
      expect(searchPhotoIndex(index, '')).toEqual([]);
      expect(searchPhotoIndex(index, '   ')).toEqual([]);
    });

    it('trims surrounding whitespace', () => {
      expect(searchPhotoIndex(index, '  竹林  ')).toHaveLength(1);
    });

    it('respects the limit', () => {
      expect(searchPhotoIndex(index, '胶片', 2)).toHaveLength(2);
      expect(searchPhotoIndex(index, '胶片')).toHaveLength(3);
    });

    it('preserves index order (newest first)', () => {
      expect(searchPhotoIndex(index, '胶片').map(e => e.id))
        .toEqual(['1hWw2cMA', '5kq7y0pR', 'DAxHQ56I']);
    });
  });

  describe('photoFromSearchIndexEntry', () => {
    it('produces a valid Date for takenAt', () => {
      const photo = photoFromSearchIndexEntry(entry());
      expect(photo.takenAt).toBeInstanceOf(Date);
      expect(isNaN(photo.takenAt.getTime())).toBe(false);
      expect(photo.takenAt.getFullYear()).toBe(2026);
    });

    it('keeps takenAtNaive in Postgres format for PhotoDate', () => {
      const photo = photoFromSearchIndexEntry(entry());
      expect(photo.takenAtNaive).toBe('2026-12-25 13:27:20');
      expect(isNaN(new Date(photo.takenAtNaive).getTime())).toBe(false);
    });

    it('maps fields the result row renders', () => {
      const photo = photoFromSearchIndexEntry(entry());
      expect(photo.id).toBe('1hWw2cMA');
      expect(photo.title).toBe('小竹林');
      expect(photo.tags).toEqual(['胶片', '深圳']);
      expect(photo.aspectRatio).toBe(0.705);
      expect(photo.url).toContain('photo-tcUYfBMTbjahucqp.jpeg');
    });

    it('treats an empty title as absent so titleForPhoto falls back to date',
      () => {
        const photo = photoFromSearchIndexEntry(entry({ t: '' }));
        expect(photo.title).toBeUndefined();
      });
  });
});
