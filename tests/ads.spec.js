const {test,expect}=require('@playwright/test');
test('manual ads load only on selected pages and avoid floating controls',async({page})=>{
  const fs=require('node:fs');
  const origin='https://www.mbaccessories.store';
  let requests=0;
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='pagead2.googlesyndication.com'){
      requests++;
      return route.fulfill({contentType:'application/javascript',body:'window.adsbygoogle=[];'});
    }
    if(u.origin!==origin) return route.abort();
    return route.fulfill({path:'.'+u.pathname});
  });
  for(const name of ['index','about','faq']){
    await page.goto(origin+'/'+name+'.html');
    const ad=page.locator('.store-ad');
    await expect(ad).toBeVisible();
    await expect(ad.locator('ins')).toHaveAttribute('data-ad-slot','7854016116');
    await ad.scrollIntoViewIfNeeded();
    await expect(page.locator('body')).toHaveClass(/ad-near-controls/);
    expect(await page.evaluate(()=>window.adsbygoogle.length)).toBe(1);
  }
  expect(requests).toBe(3);
  await page.goto(origin+'/privacy.html');
  await page.getByLabel('Turn off Google ads on this site').check();
  await page.reload();
  await expect(page.getByRole('checkbox')).toBeChecked();
  await page.goto(origin+'/index.html');
  await expect(page.locator('.store-ad')).toBeHidden();
  await expect(page.locator('script[src*="adsbygoogle.js"]')).toHaveCount(0);
  expect(requests).toBe(3);
  await page.goto(origin+'/privacy.html');
  await page.getByRole('checkbox').uncheck();
  await page.goto(origin+'/faq.html');
  await expect(page.locator('.store-ad')).toBeVisible();
  expect(requests).toBe(4);
});

test('Verification, publisher and ad placement agree on every public page',async({request})=>{
  const publisher = '4933513982054789';
  const txt = await (await request.get('/ads.txt')).text();
  expect(txt.trim()).toBe('google.com, pub-'+publisher+', DIRECT, f08c47fec0942fa0');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for(const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)){
    const path = new URL(match[1]).pathname;
    const html = await (await request.get(path)).text();
    expect(html.split('</head>')[0],path).toContain('name="google-adsense-account" content="ca-pub-'+publisher+'"');
    const allowed = ['/','/about.html','/faq.html'].includes(path);
    expect((html.match(/<ins class="adsbygoogle"/g)||[]).length,path).toBe(allowed?1:0);
    if(allowed) expect(html).toContain('data-ad-client="ca-pub-'+publisher+'"');
  }
});

test('Parts enquiries and cable comparisons lead to useful destinations',async({page})=>{
  await page.goto('/index.html');
  const links=page.locator('#home-categories-grid a[href*="#check-"]');
  await expect(links).toHaveCount(6);
  await page.locator('#home-categories-grid a[href$="#check-batteries"]').click();
  await expect(page.locator('#check-batteries')).toBeInViewport();
  await expect(page.locator('.part-check a[href="tel:+923044614270"]')).toHaveCount(6);
  await expect(page.locator('#all-categories-container a[href^="#check-"]')).toHaveCount(6);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.goto('/faq.html');
  await page.getByRole('link',{name:'Check the Lightning cable'}).click();
  await expect(page.locator('main')).toContainText('Lightning');
});
