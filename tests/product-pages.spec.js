const {test,expect} = require('@playwright/test');
const origin = 'https://www.mbaccessories.store/';

test('Catalog HTML and sitemap link to every product without JavaScript', async ({request}) => {
  const catalog = await (await request.get('/products.html')).text();
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const products = require('node:vm').runInNewContext(
    require('node:fs').readFileSync('assets/js/products-data.js','utf8')+';PRODUCTS');
  for (const p of products) {
    const path = 'items/'+p.id+'.html';
    expect(catalog).toContain('href="'+path+'"');
    expect(sitemap).toContain('<loc>'+origin+path+'</loc>');
    const response = await request.get('/'+path);
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    expect(html).toContain('rel="canonical" href="'+origin+path+'"');
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    expect(graph['@graph'][0]).toMatchObject({name:p.name, sku:p.id, image:origin+p.image,
      offers:{price:p.price,priceCurrency:'PKR',url:origin+path}});
  }
});

test('Product image opens detail page with working bag and catalog links', async ({page}) => {
  await page.goto('/products.html',{waitUntil:'domcontentloaded'});
  const card = page.locator('.product-card').first();
  const name = (await card.locator('h3').innerText()).trim();
  await card.locator('a[href^="items/"]').click();
  await expect(page.locator('h1')).toHaveText(name);
  expect(await page.locator('article img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#modal-inquiry-btn').click();
  await expect(page.locator('#modal-inquiry-btn')).toHaveText('Added');
  await page.locator('main nav a[href="products.html"]').click();
  await expect(page).toHaveURL('/products.html');
  await expect(page.locator('#inquiry-bag-btn .inquiry-badge')).toHaveText('1');
});

for (const id of ['chargers-cables','airpods-handfree','covers-protectors']) {
  test(id + ' comparison page has matching links, prices and searchable metadata', async ({page}) => {
    await page.goto('/'+id+'.html',{waitUntil:'domcontentloaded'});
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',origin+id+'.html');
    await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute('href','/assets/images/favicon-192x192.png');
    const data = await page.evaluate(id=>PRODUCTS.filter(p=>p.category===id).sort((a,b)=>a.price-b.price),id);
    const rows=page.locator('main li a');
    await expect(rows).toHaveCount(data.length);
    for (const [i,p] of data.entries()) {
      await expect(rows.nth(i)).toHaveAttribute('href','items/'+p.id+'.html');
      await expect(rows.nth(i)).toContainText('Rs. '+p.price.toLocaleString('en-US'));
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
