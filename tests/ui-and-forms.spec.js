// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Theme Toggle, Mobile Drawer, Contact Form & Scroll Controls', () => {
  test('Dark / Light theme toggle updates DOM, logo, and persists across reload', async ({ page, isMobile }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });

    const html = page.locator('html');
    const initiallyDark = await html.evaluate((el) => el.classList.contains('dark'));

    if (isMobile) {
      await page.locator('#mobile-menu-btn').click();
      await expect(page.locator('#mobile-menu-drawer')).not.toHaveClass(/translate-x-full/);
      await page.locator('#mobile-theme-toggle-btn').click();
    } else {
      await page.locator('#theme-toggle-btn').click();
    }

    const expectedDark = !initiallyDark;
    if (expectedDark) {
      await expect(html).toHaveClass(/\bdark\b/);
    } else {
      await expect(html).not.toHaveClass(/\bdark\b/);
    }

    const savedTheme = await page.evaluate(() => localStorage.getItem('mb_theme'));
    expect(savedTheme).toBe(expectedDark ? 'dark' : 'light');

    const logoSrc = await page.locator('.site-logo-img').first().getAttribute('src');
    expect(logoSrc).toBe(expectedDark ? 'assets/images/logo-white.svg' : 'assets/images/logo.svg');

    await page.reload({ waitUntil: 'domcontentloaded' });
    const persistedDark = await html.evaluate((el) => el.classList.contains('dark'));
    expect(persistedDark).toBe(expectedDark);
  });

  test('Mobile drawer opens, performs search, and closes cleanly', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile drawer test only applies on mobile viewport');
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });

    const drawer = page.locator('#mobile-menu-drawer');
    await expect(drawer).toHaveClass(/translate-x-full/);

    await page.locator('#mobile-menu-btn').click();
    await expect(drawer).not.toHaveClass(/translate-x-full/);

    // Close drawer via close button
    await page.locator('#mobile-menu-close').click();
    await expect(drawer).toHaveClass(/translate-x-full/);

    // Re-open and submit mobile search form
    await page.locator('#mobile-menu-btn').click();
    const mobileSearch = drawer.locator('input[name="search"]');
    await mobileSearch.fill('Earbuds');
    await mobileSearch.press('Enter');
    await expect(page).toHaveURL(/products\.html\?search=Earbuds/);
  });

  test('Contact form validates required fields, submits via Instagram, and resets', async ({ page }) => {
    await page.addInitScript(() => {
      window.__openedUrls = [];
      window.open = (url) => {
        window.__openedUrls.push(String(url));
        return null;
      };
    });

    await page.goto('/contact.html', { waitUntil: 'domcontentloaded' });

    const form = page.locator('#contact-form');
    await expect(form).toBeVisible();

    // Verify native required attributes prevent blank submission
    const nameInput = form.locator('input[name="name"]');
    const phoneInput = form.locator('input[name="phone"]');
    const messageInput = form.locator('textarea[name="message"]');
    await expect(nameInput).toHaveAttribute('required', '');
    await expect(phoneInput).toHaveAttribute('required', '');
    await expect(messageInput).toHaveAttribute('required', '');

    // Fill and submit
    await nameInput.fill('Test Customer');
    await phoneInput.fill('0300-1234567');
    await form.locator('select[name="type"]').selectOption('chargers');
    await messageInput.fill('Checking 45W GaN charger price and availability.');
    await form.locator('button[type="submit"]').click();

    await expect(page.locator('#toast-container .toast')).toBeVisible();
    const openedUrls = await page.evaluate(() => window.__openedUrls);
    expect(openedUrls.length).toBe(1);
    expect(openedUrls[0]).toContain('instagram.com');

    // Form should reset after submission
    await expect(nameInput).toHaveValue('');
    await expect(phoneInput).toHaveValue('');
    await expect(messageInput).toHaveValue('');
  });

  test('Back-to-top button appears on scroll and scrolls back up', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });

    const backToTop = page.locator('#back-to-top');
    await expect(backToTop).not.toHaveClass(/visible/);

    await page.evaluate(() => window.scrollTo(0, 1000));
    await expect(backToTop).toHaveClass(/visible/);

    await backToTop.click();
    await page.waitForFunction(() => window.scrollY < 100);
  });
});
