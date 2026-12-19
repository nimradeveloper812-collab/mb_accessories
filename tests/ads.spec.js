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
