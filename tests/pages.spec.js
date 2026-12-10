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

test.describe('All Pages Health, Assets, Links & Layout', () => {
  for (const pagePath of SITE_PAGES) {
    test(`${pagePath} loads cleanly with valid assets, links, and no layout overflow`, async ({ page, request }) => {
      const pageErrors = [];
      const consoleErrors = [];
      const failedRequests = [];

      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      page.on('requestfailed', (req) => {
        if (req.url().startsWith('http://127.0.0.1')) {
          failedRequests.push(`${req.url()} (${req.failure()?.errorText || 'failed'})`);
        }
      });

      const response = await page.goto(`/${pagePath}`, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), `${pagePath} HTTP status`).toBe(200);
      await expect(page).toHaveTitle(/MB ACCESSORIES/i);

      // Verify primary heading exists and is visible
      const h1 = page.locator('h1').first();
      await expect(h1).toBeVisible();

      // Check for broken Unicode replacement characters (U+FFFD)
      const bodyText = await page.locator('body').innerText();
      expect(bodyText, `${pagePath} contains Unicode replacement character ()`).not.toContain('\uFFFD');

      // Check horizontal overflow on current viewport (desktop or mobile)
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        overflow.scrollWidth,
        `${pagePath} has horizontal overflow (${overflow.scrollWidth}px > ${overflow.clientWidth}px)`
      ).toBeLessThanOrEqual(overflow.clientWidth + 1);

      // Verify all internal .html links resolve with HTTP 200
      const internalLinks = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('a[href]'))
          .map((a) => a.getAttribute('href') || '')
          .filter((href) => href && !href.startsWith('http') && !href.startsWith('tel:') && !href.startsWith('mailto:') && !href.startsWith('#'))
          .map((href) => href.split('#')[0]);
      });
      const uniqueInternalLinks = [...new Set(internalLinks)];
      for (const link of uniqueInternalLinks) {
        const res = await request.get(`/${link}`);
        expect(res.status(), `Internal link ${link} on ${pagePath}`).toBe(200);
      }

      // Verify target="_blank" links include rel="noopener"
      const unsafeBlankLinks = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('a[target="_blank"]'))
          .filter((a) => {
            const rel = (a.getAttribute('rel') || '').toLowerCase();
            return !rel.includes('noopener');
          })
          .map((a) => a.outerHTML.slice(0, 120));
      });
      expect(unsafeBlankLinks, `Links missing rel="noopener" on ${pagePath}`).toEqual([]);

      // Verify all local images load properly (HTTP 200 and naturalWidth > 0)
      const localImageSrcs = await page.evaluate(() => {
        return [...new Set(
          Array.from(document.querySelectorAll('img[src]'))
            .map((img) => img.getAttribute('src') || '')
            .filter((src) => src.startsWith('assets/'))
        )];
      });
      for (const src of localImageSrcs) {
        const imgRes = await request.get(`/${src}`);
        expect(imgRes.status(), `Image asset ${src} on ${pagePath}`).toBe(200);
      }

      // Eagerly check visible images (skip .hidden theme icons)
      const brokenVisibleImgs = await page.evaluate(async () => {
        const imgs = Array.from(document.querySelectorAll('img')).filter((img) => {
          const style = window.getComputedStyle(img);
          return style.display !== 'none' && !img.classList.contains('hidden');
        });
        for (const img of imgs) {
          img.loading = 'eager';
          img.scrollIntoView();
        }
        await new Promise((r) => setTimeout(r, 300));
        return imgs
          .filter((img) => img.complete && img.naturalWidth === 0)
          .map((img) => img.getAttribute('src'));
      });
      expect(brokenVisibleImgs, `Broken images on ${pagePath}`).toEqual([]);

      expect(failedRequests, `Failed local requests on ${pagePath}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors on ${pagePath}`).toEqual([]);
      expect(consoleErrors, `Console errors on ${pagePath}`).toEqual([]);
    });
  }

  for (const pagePath of SITE_PAGES) {
    test(`${pagePath} category links match valid CATEGORIES IDs`, async ({ page }) => {
      await page.goto(`/${pagePath}`, { waitUntil: 'domcontentloaded' });
      const invalidCategories = await page.evaluate(() => {
        // @ts-ignore
        const validIds = new Set((CATEGORIES || []).map((c) => c.id));
        return Array.from(document.querySelectorAll('a[href*="products.html?category="]'))
          .map((a) => {
            const href = a.getAttribute('href') || '';
            const query = href.split('?')[1] || '';
            const cat = new URLSearchParams(query).get('category');
            return cat && !validIds.has(cat) ? `${cat} (${href})` : null;
          })
          .filter(Boolean);
      });
      expect(invalidCategories, `Invalid category links on ${pagePath}`).toEqual([]);
    });
  }

  test('All product and category images defined in products-data.js exist and return 200', async ({ page, request }) => {
    await page.goto('/products.html', { waitUntil: 'domcontentloaded' });
    const dataImages = await page.evaluate(() => {
      // @ts-ignore
      const catImgs = (window.CATEGORIES || CATEGORIES).map((c) => c.image);
      // @ts-ignore
      const prodImgs = (window.PRODUCTS || PRODUCTS).map((p) => p.image);
      return [...new Set([...catImgs, ...prodImgs])];
    });

    expect(dataImages.length).toBeGreaterThan(0);
    for (const imgPath of dataImages) {
      if (imgPath.startsWith('assets/')) {
        const res = await request.get(`/${imgPath}`);
        expect(res.status(), `Missing data image: ${imgPath}`).toBe(200);
      }
    }
  });
});
