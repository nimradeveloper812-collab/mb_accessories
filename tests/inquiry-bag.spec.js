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

async function openInquiryDrawer(page, isMobile) {
  if (isMobile) {
    await page.locator('#mobile-menu-btn').click();
    await expect(page.locator('#mobile-menu-drawer')).not.toHaveClass(/translate-x-full/);
    await page.locator('#mobile-inquiry-bag-btn').click();
  } else {
    await page.locator('#inquiry-bag-btn').click();
  }
}

test.describe('Inquiry & Order Bag Flow', () => {
  test('Add, calculate total, persist across reload, and remove items from Inquiry Bag', async ({ page, isMobile }) => {
    await page.goto('/products.html', { waitUntil: 'domcontentloaded' });

    const firstTwo = await page.evaluate(() =>
      PRODUCTS.slice(0, 2).map((p) => ({ id: p.id, name: p.name, price: p.price }))
    );

    // Add first item via Quick View
    const cards = page.locator('#catalog-products-container .product-card');
    await cards.nth(0).locator('h3').click();
    await expect(page.locator('#quick-view-modal')).toBeVisible();
    await page.locator('#modal-inquiry-btn').click();
    await expect(page.locator('#modal-inquiry-btn')).toContainText('Added');
    await page.keyboard.press('Escape');
    await expect(page.locator('#quick-view-modal')).toHaveCount(0);

    // Add second item via Quick View
    await cards.nth(1).locator('h3').click();
    await expect(page.locator('#quick-view-modal')).toBeVisible();
    await page.locator('#modal-inquiry-btn').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#quick-view-modal')).toHaveCount(0);

    // Verify localStorage persistence
    const savedBag = await page.evaluate(() => JSON.parse(localStorage.getItem('mb_inquiry_bag') || '[]'));
    expect(savedBag.map((i) => i.id)).toEqual([firstTwo[0].id, firstTwo[1].id]);

    // Reload and verify badge remains 2
    await page.reload({ waitUntil: 'domcontentloaded' });
    const badgeSelector = isMobile ? '#mobile-inquiry-bag-btn .inquiry-badge' : '#inquiry-bag-btn .inquiry-badge';
    await expect(page.locator(badgeSelector)).toHaveText('2');

    // Open Inquiry Drawer and verify items & estimated total
    await openInquiryDrawer(page, isMobile);
    const drawer = page.locator('#inquiry-drawer');
    await expect(drawer).not.toHaveClass(/translate-x-full/);
    await expect(page.locator('#inquiry-items-container .inquiry-item')).toHaveCount(2);

    const expectedTotal = (firstTwo[0].price + firstTwo[1].price).toLocaleString();
    await expect(page.locator('#inquiry-total-estimate')).toContainText(`Rs. ${expectedTotal}`);

    // Remove first item
    await page.locator('#inquiry-items-container .inquiry-item').first().locator('button[title="Remove"]').click();
    await expect(page.locator('#inquiry-items-container .inquiry-item')).toHaveCount(1);
    await expect(page.locator('#inquiry-total-estimate')).toContainText(`Rs. ${firstTwo[1].price.toLocaleString()}`);

    // Remove remaining item -> empty state
    await page.locator('#inquiry-items-container .inquiry-item').first().locator('button[title="Remove"]').click();
    await expect(page.locator('#inquiry-items-container')).toContainText('Your Inquiry List is Empty');
    await expect(page.locator('#inquiry-total-estimate')).toHaveText('Rs. 0');
  });

  for (const pagePath of SITE_PAGES) {
    test(`Inquiry drawer opens and displays saved items on ${pagePath}`, async ({ page, isMobile }) => {
      await page.addInitScript(() => {
        if (!localStorage.getItem('mb_inquiry_bag')) {
          localStorage.setItem(
            'mb_inquiry_bag',
            JSON.stringify([
              { id: 'mb-chg-ut-nf01', name: 'Old price', price: 999 },
              { id: 'mb-retired', name: 'Discontinued charger', price: 1500 },
            ])
          );
        }
      });

      await page.goto(`/${pagePath}`, { waitUntil: 'domcontentloaded' });
      await openInquiryDrawer(page, isMobile);

      const drawer = page.locator('#inquiry-drawer');
      await expect(drawer, `#inquiry-drawer missing or closed on ${pagePath}`).toHaveCount(1);
      await expect(drawer, `#inquiry-drawer failed to open on ${pagePath}`).not.toHaveClass(/translate-x-full/);
      await expect(page.locator('#inquiry-items-container .inquiry-item')).toHaveCount(1);
      await expect(page.locator('#inquiry-items-container')).toContainText('UT-NF01');
      await expect(page.locator('#inquiry-total-estimate')).toContainText('1,500');
    });
  }
});
