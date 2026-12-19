// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Catalog, Search, Filters, Sorting & Quick View', () => {
  test('Home page renders all 9 categories and opens the category guide and filtered catalog', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });

    const categoryCards = page.locator('#home-categories-grid > a');
    await expect(categoryCards).toHaveCount(9);

    await page.locator('#home-categories-grid a[href="chargers-cables.html"]').click();
    await expect(page).toHaveURL('/chargers-cables.html');
    await page.locator('main a[href="products.html?category=chargers-cables"]').click();
    await expect(page).toHaveURL(/products\.html\?category=chargers-cables/);
    const expectedCount = await page.evaluate(
      () => PRODUCTS.filter((p) => p.category === 'chargers-cables').length
    );
    await expect(page.locator('#catalog-result-count')).toContainText(`Showing ${expectedCount} of`);
  });

  test('Global navbar search redirects to products.html with query', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop navbar search is hidden on mobile viewports');
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });

    const navSearch = page.locator('#nav-search-input');
    await expect(navSearch).toBeVisible();
    await navSearch.fill('GaN');
    await navSearch.press('Enter');

    await expect(page).toHaveURL(/products\.html\?search=GaN/);
    await expect(page.locator('#catalog-search-input')).toHaveValue('GaN');
    const cards = page.locator('#catalog-products-container .product-card');
    expect(await cards.count()).toBeGreaterThan(0);
  });

  test('Catalog page filters by category, live search, sort, and resets cleanly', async ({ page }) => {
    await page.goto('/products.html', { waitUntil: 'domcontentloaded' });

    const totalProducts = await page.evaluate(() => PRODUCTS.length);
    const categoryPills = page.locator('#catalog-categories-bar .catalog-cat-pill');
    await expect(categoryPills).toHaveCount(10); // All + 9 categories
    await expect(page.locator('#catalog-result-count')).toContainText(`Showing ${totalProducts} of ${totalProducts} products`);
    await expect(page.locator('#catalog-products-container .product-card')).toHaveCount(totalProducts);

    // Filter by category: AirPods & Handfree
    await page.locator('#catalog-categories-bar button[data-cat="airpods-handfree"]').click();
    const audioCount = await page.locator('#catalog-products-container .product-card').count();
    expect(audioCount).toBeGreaterThan(0);
    expect(audioCount).toBeLessThan(totalProducts);
    await expect(page.locator('#catalog-result-count')).toContainText(`Showing ${audioCount} of ${totalProducts} products`);

    // Filter by an empty category shows fallback state and View All recovers
    await page.locator('#catalog-categories-bar button[data-cat="batteries"]').click();
    await expect(page.locator('#catalog-products-container .product-card')).toHaveCount(0);
    await expect(page.locator('#catalog-products-container')).toContainText('Check availability for Batteries');
    await expect(page.locator('#catalog-products-container')).toContainText('battery part number');
    await page.getByRole('button', { name: 'View All Products' }).click();
    await expect(page.locator('#catalog-products-container .product-card')).toHaveCount(totalProducts);

    // Live search
    const searchInput = page.locator('#catalog-search-input');
    await searchInput.fill('45W');
    await expect(page.locator('#catalog-products-container .product-card')).not.toHaveCount(0);
    const firstTitle = await page.locator('#catalog-products-container .product-card h3').first().innerText();
    expect(firstTitle.toLowerCase()).toContain('45w');

    // No-match search
    await searchInput.fill('zzznonexistent999');
    await expect(page.locator('#catalog-products-container .product-card')).toHaveCount(0);

    // Reset button
    await page.locator('#reset-filters-btn').click();
    await expect(searchInput).toHaveValue('');
    await expect(page.locator('#catalog-products-container .product-card')).toHaveCount(totalProducts);

    // Sorting: price low to high
    await page.locator('#catalog-sort-select').selectOption('price-low');
    const pricesLow = await page.locator('#catalog-products-container .product-card').evaluateAll((cards) =>
      cards.map((c) => {
        const match = c.textContent?.match(/Rs\.\s*([\d,]+)/);
        return match ? Number(match[1].replace(/,/g, '')) : 0;
      })
    );
    expect(pricesLow).toEqual([...pricesLow].sort((a, b) => a - b));

    // Sorting: price high to low
    await page.locator('#catalog-sort-select').selectOption('price-high');
    const pricesHigh = await page.locator('#catalog-products-container .product-card').evaluateAll((cards) =>
      cards.map((c) => {
        const match = c.textContent?.match(/Rs\.\s*([\d,]+)/);
        return match ? Number(match[1].replace(/,/g, '')) : 0;
      })
    );
    expect(pricesHigh).toEqual([...pricesHigh].sort((a, b) => b - a));

    // Sorting: name A-Z
    await page.locator('#catalog-sort-select').selectOption('name-az');
    const namesAZ = await page.locator('#catalog-products-container .product-card h3').allInnerTexts();
    expect(namesAZ).toEqual([...namesAZ].sort((a, b) => a.localeCompare(b)));
  });

  test('Categories page renders all 9 categories', async ({ page }) => {
    await page.goto('/categories.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#all-categories-container > div')).toHaveCount(9);
  });

  test('Quick View modal opens with product details and closes on Escape', async ({ page }) => {
    await page.goto('/products.html', { waitUntil: 'domcontentloaded' });

    const firstCard = page.locator('#catalog-products-container .product-card').first();
    const expectedName = (await firstCard.locator('h3').innerText()).trim();
    await firstCard.locator('h3').click();

    const modal = page.locator('#quick-view-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('h2')).toHaveText(expectedName);
    await expect(modal).toContainText('Key Highlights:');
    await expect(modal).toContainText('Order Now on Instagram');

    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
  });
});
