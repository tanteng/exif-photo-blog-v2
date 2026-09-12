import type { MetadataRoute } from 'next';
import { BASE_URL } from '@/app/config';

// Cache for 24 hours
export const revalidate = 86_400;

// Paths that should never be indexed
const DISALLOWED_PATHS = [
  '/admin',
  '/admin/',
  '/api',
  '/api/',
  '/sign-in',
  '/sign-in/',
  '/template-image',
  '/template-image/',
  '/template-image-tight',
  '/template-image-tight/',
  '/template-url',
  '/template-url/',
  '/home-image',
  '/home-image/',
  '/og',
  '/og/',
];

export default function robots(): MetadataRoute.Robots {
  const sitemapUrl = BASE_URL ? `${BASE_URL}/sitemap.xml` : '/sitemap.xml';

  return {
    rules: [
      {
        // Allow all well-behaved user agents across the public site,
        // while keeping admin, API, and internal preview endpoints out
        // of every search index.
        userAgent: '*',
        allow: '/',
        disallow: DISALLOWED_PATHS,
      },
      // Explicit entries for major crawlers. Belt-and-suspenders — most
      // of them match `*` above, but listing the named bots makes the
      // intent obvious to operators reading this file and is what each
      // vendor's docs recommend.
      { userAgent: 'Googlebot', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'Googlebot-Image', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'Googlebot-Mobile', allow: '/' },
      { userAgent: 'Bingbot', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'BingPreview', allow: '/' },
      { userAgent: 'MSNBot-Media', allow: '/' },
      { userAgent: 'Slurp', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'DuckDuckBot', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'Baiduspider', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'Baiduspider-image', allow: '/' },
      { userAgent: 'YandexBot', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'YandexImages', allow: '/' },
      { userAgent: 'Sogou Pic Spider', allow: '/' },
      { userAgent: 'Sogou web spider', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: '360Spider', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'HaosouSpider', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'Applebot', allow: '/', disallow: DISALLOWED_PATHS },
      { userAgent: 'Twitterbot', allow: '/' },
      { userAgent: 'facebookexternalhit', allow: '/' },
      { userAgent: 'LinkedInBot', allow: '/' },
      { userAgent: 'Pinterestbot', allow: '/' },
      // Aggressive scrapers — block entirely
      { userAgent: 'AhrefsBot', disallow: '/' },
      { userAgent: 'SemrushBot', disallow: '/' },
      { userAgent: 'SemrushBot-SA', disallow: '/' },
      { userAgent: 'SemrushBot-BA', disallow: '/' },
      { userAgent: 'SemrushBot-SI', disallow: '/' },
      { userAgent: 'SemrushBot-CT', disallow: '/' },
      { userAgent: 'SemrushBot-BM', disallow: '/' },
      { userAgent: 'SemrushBot-OB', disallow: '/' },
      { userAgent: 'MJ12bot', disallow: '/' },
      { userAgent: 'DotBot', disallow: '/' },
      { userAgent: 'BLEXBot', disallow: '/' },
      { userAgent: 'YisouSpider', disallow: '/' },
    ],
    sitemap: sitemapUrl,
    host: BASE_URL ?? undefined,
  };
}
