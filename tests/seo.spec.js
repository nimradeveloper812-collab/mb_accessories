// @ts-check
const { test, expect } = require('@playwright/test');

const SITE_PAGES = [
  'index.html',
  'products.html',
  'categories.html',
  'about.html',
  'contact.html',
  'faq.html',
];

test.describe('Technical & On-Page SEO Verification', () => {
  test('robots.txt, sitemap.xml, and site.webmanifest are valid and accessible', async ({ request }) => {
    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain('Allow: /');
    expect(robotsText).toMatch(/Sitemap:\s*https:\/\/.*sitemap\.xml/i);

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).toContain('<urlset');
    for (const pageUrl of [
      'https://www.mbaccessories.store/</loc>',
      'https://www.mbaccessories.store/products.html',
      'https://www.mbaccessories.store/categories.html',
      'https://www.mbaccessories.store/about.html',
      'https://www.mbaccessories.store/contact.html',
      'https://www.mbaccessories.store/faq.html',
    ]) {
      expect(sitemapText, `sitemap.xml missing ${pageUrl}`).toContain(pageUrl);
    }

    const manifestRes = await request.get('/site.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifestJson = JSON.parse(await manifestRes.text());
    expect(manifestJson.name).toContain('MB ACCESSORIES');
    expect(Array.isArray(manifestJson.icons) && manifestJson.icons.length > 0).toBe(true);
  });

  test('All 6 pages have unique titles and meta descriptions within SEO limits', async ({ page }) => {
    const titles = new Set();
    const descriptions = new Set();

    for (const pagePath of SITE_PAGES) {
      await page.goto(`/${pagePath}`, { waitUntil: 'domcontentloaded' });
      const title = (await page.title()).trim();
      const desc = (await page.locator('meta[name="description"]').getAttribute('content') || '').trim();

      expect(title.length, `${pagePath} title length (${title})`).toBeGreaterThanOrEqual(30);
      expect(title.length, `${pagePath} title length (${title})`).toBeLessThanOrEqual(75);
      expect(desc.length, `${pagePath} description length (${desc})`).toBeGreaterThanOrEqual(70);
      expect(desc.length, `${pagePath} description length (${desc})`).toBeLessThanOrEqual(165);

      expect(titles.has(title), `Duplicate title on ${pagePath}: ${title}`).toBe(false);
      expect(descriptions.has(desc), `Duplicate description on ${pagePath}`).toBe(false);
      titles.add(title);
      descriptions.add(desc);
    }
  });

  for (const pagePath of SITE_PAGES) {
    test(`${pagePath} has canonical, Open Graph, Twitter Card, single H1, alt tags, and valid JSON-LD`, async ({ page }) => {
      await page.goto(`/${pagePath}`, { waitUntil: 'domcontentloaded' });

      // Language, robots, canonical, icon, manifest
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      const robots = await page.locator('meta[name="robots"]').getAttribute('content');
      expect(robots).toContain('index');
      expect(robots).toContain('follow');

      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toMatch(/^https:\/\/www\.mbaccessories\.store\//);

      await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /logo\.svg/);
      await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /site\.webmanifest/);

      // Open Graph & Twitter
      for (const prop of ['og:type', 'og:title', 'og:description', 'og:url', 'og:image']) {
        const val = await page.locator(`meta[property="${prop}"]`).getAttribute('content');
        expect(val && val.trim().length > 0, `Missing ${prop} on ${pagePath}`).toBe(true);
      }
      for (const name of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
        const val = await page.locator(`meta[name="${name}"]`).getAttribute('content');
        expect(val && val.trim().length > 0, `Missing ${name} on ${pagePath}`).toBe(true);
      }

      // Single H1
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1').first()).toBeVisible();

      // Every visible/rendered <img> has non-empty alt
      const imgsMissingAlt = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('img'))
          .filter((img) => !img.hasAttribute('alt') || img.getAttribute('alt')?.trim() === '')
          .map((img) => img.getAttribute('src'));
      });
      expect(imgsMissingAlt, `Images missing alt on ${pagePath}`).toEqual([]);

      // Valid JSON-LD structured data
      const jsonLdScripts = await page.locator('script[type="application/ld+json"]').allInnerTexts();
      expect(jsonLdScripts.length, `Missing JSON-LD on ${pagePath}`).toBeGreaterThan(0);
      for (const raw of jsonLdScripts) {
        const parsed = JSON.parse(raw);
        expect(parsed['@context']).toBe('https://schema.org');
      }
    });
  }
});
