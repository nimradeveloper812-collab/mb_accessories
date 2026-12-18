// Run npm run generate:products after editing the catalog or shared products.html shell.
const fs = require('node:fs');
const read = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n','\n');
const { PRODUCTS, STORE_CONFIG, CATEGORIES } = require('node:vm').runInNewContext(
  read('assets/js/products-data.js') + '\n;({PRODUCTS, STORE_CONFIG, CATEGORIES})'
);
const root = 'https://www.mbaccessories.store/';
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const file = p => 'items/' + p.id + '.html';
const template = read('products.html');
const start = template.indexOf('<!-- PAGE HERO BANNER');
const end = template.indexOf('<footer');
if (start < 0 || end < start) throw Error('Missing catalog template boundaries');
const head = template.slice(0,start).replace('<head>', '<head>\n    <base href="../">')
  .replace(/    <meta name="keywords".*\n/, '')
  .replace('CollectionPage & BreadcrumbList','Product & BreadcrumbList');
const footer = template.slice(end).trimEnd()+'\n';
const originalTitle = head.match(/<title>(.*)<\/title>/)[1];
const originalDesc = head.match(/name="description" content="(.*)"/)[1];
fs.mkdirSync('items',{recursive:true});
const guides = {
  'chargers-cables': ['Fast Chargers & Data Cables','Compare USB-C, Micro USB and GaN options. Check both cable ends and the charging standard your phone supports before choosing a wattage.'],
  'airpods-handfree': ['Wireless Earbuds & Wired Earphones','Compare Bluetooth earbuds with wired Type-C and 3.5 mm earphones. For wired models, check the audio port on your phone first.'],
  'covers-protectors': ['9H Screen Protectors','Compare tempered glass options by phone model. Check your exact model and screen size before ordering, especially for Pro Max displays.']
};
const seen = new Set();
for (const p of PRODUCTS) {
  if (!/^[a-z0-9-]+$/.test(p.id) || seen.has(p.id) || !fs.existsSync(p.image) || !(p.price > 0))
    throw Error('Invalid catalog item '+p.id);
  seen.add(p.id);
  const url = root + file(p);
  const category = CATEGORIES.find(c=>c.id===p.category);
  const categoryPath = p.category+'.html';
  if (!Object.hasOwn(guides,p.category)) throw Error('Missing category route '+categoryPath);
  const image = root + p.image;
  const price = 'Rs. ' + p.price.toLocaleString('en-US');
  const title = esc(p.name + ' | MB Accessories Gujranwala');
  const desc = esc(p.name + ' for ' + price + ' at MB Accessories, Farooq Center, Gujranwala. Check specifications and compatibility.');
  // Keep comparisons useful even when a visitor enters from a product search.
  const related = PRODUCTS.filter(x => x.category === p.category && x.id !== p.id)
    .sort((a,b) => Math.abs(a.price-p.price)-Math.abs(b.price-p.price)).slice(0,3);
  const graph = {
    '@context':'https://schema.org', '@graph':[
      {'@type':'Product', '@id':url+'#product', url, name:p.name, image, sku:p.id,
       description:p.shortDesc, offers:{'@type':'Offer',url,price:p.price,priceCurrency:'PKR',
       availability:'https://schema.org/'+(p.inStock?'InStock':'OutOfStock'),
       seller:{'@type':'MobilePhoneStore','@id':root+'#store',name:STORE_CONFIG.storeName}}},
      {'@type':'BreadcrumbList',itemListElement:['Home','All Products',category.name,p.name].map((name,i)=>({
        '@type':'ListItem',name,position:i+1,item:[root,root+'products.html',root+categoryPath,url][i]
      }))}
    ]
  };
  const page = head.replaceAll(originalTitle,()=>title).replaceAll(originalDesc,()=>desc)
    .replaceAll(root+'products.html',url).replaceAll(root+'assets/images/store-banner.jpg',image)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      () => '<script type="application/ld+json">'+JSON.stringify(graph).replaceAll('<','\\u003c')+'</script>');
  const content = `<main class="max-w-6xl mx-auto px-5 py-10">
    <nav aria-label="Breadcrumb" class="text-sm mb-6 text-blue-600">
      <a href="./">Home</a> / <a href="products.html">All Products</a> / <a href="${categoryPath}">${esc(category.name)}</a>
    </nav>
    <article class="grid md:grid-cols-2 gap-8 lg:gap-14 items-start">
      <img class="w-full object-contain rounded-2xl bg-white p-4" style="max-height:560px" fetchpriority="high" src="${p.image}" alt="${esc(p.name)}">
      <div class="space-y-5">
        <h1 class="text-3xl font-bold text-slate-900">${esc(p.name)}</h1>
        <div class="flex gap-4 items-center">
          <strong class="text-2xl text-blue-600">${price}</strong>
          <span class="text-sm font-semibold">${p.inStock?'In Stock':'Out of Stock'}</span>
        </div>
        <p class="text-slate-600 leading-relaxed">${esc(p.shortDesc)}</p>
        <h2 class="text-lg font-bold text-slate-900">Key Highlights</h2>
        <ul class="list-disc pl-5 space-y-2 text-sm text-slate-700">${p.specs.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul>
        <p class="text-sm text-slate-600"><strong>Device Compatibility:</strong> ${esc(p.compatibility)}</p>
        <div class="flex flex-wrap gap-3">
          <a class="instagram-btn px-5 py-3 rounded-xl text-sm font-bold text-white" target="_blank" rel="noopener noreferrer" href="${esc(STORE_CONFIG.instagramUrl)}" onclick="copyOrderMessage(generateInstagramMessage(PRODUCTS.find(p=>p.id==='${p.id}')))">Order on Instagram</a>
          <button id="modal-inquiry-btn" data-item="${p.id}" onclick="toggleInquiryBag('${p.id}')">Add to List</button>
        </div>
        <a href="contact.html" class="block text-blue-600 text-sm">${esc(STORE_CONFIG.address)}</a>
      </div>
    </article>
    ${related.length ? `<section class="mt-12 border-t border-slate-200 pt-6">
      <h2 class="text-xl font-bold text-slate-900">Compare other ${esc(category.name)}</h2>
      <div class="grid gap-4 mt-4 md:grid-cols-3">
        ${related.map(x=>`<a class="flex gap-3 p-4 rounded-xl bg-white border border-slate-200 hover:border-blue-500" href="${file(x)}">
          <img width="64" height="80" loading="lazy" class="object-contain w-16 h-20" src="${x.image}" alt="">
          <span class="text-sm font-semibold">${esc(x.name)}<strong class="block mt-2 text-blue-600">Rs. ${x.price.toLocaleString('en-US')}</strong></span>
        </a>`).join('')}
      </div>
    </section>` : ''}
  </main>
  `;
  fs.writeFileSync(file(p),(page+content+footer).replace(/[ \t]+$/gm,''));
}
// Provide links before the interactive category cards load.
for (const [path,id] of [['index.html','home-categories-grid'],['categories.html','all-categories-container']]) {
  const html = read(path);
  const start = html.indexOf('id="'+id+'"');
  const open = html.indexOf('>',start);
  const close = html.indexOf('</div>',open);
  if(start<0 || open<0 || close<0) throw Error('Missing category grid in '+path);
  const cards = CATEGORIES.map(c=>{
    const target = c.itemCount ? c.id+'.html' : 'products.html?category='+c.id;
    return `<a class="block p-5 rounded-xl bg-white border border-slate-200" href="${target}"><strong>${esc(c.name)}</strong><span class="block text-sm mt-2">${esc(c.description)}</span></a>`;
  });
  fs.writeFileSync(path,html.slice(0,open+1)+'\n                '+cards.join('\n                ')+'\n            '+html.slice(close));
}
const links = PRODUCTS.map(p=>`<a class="block p-4 bg-white rounded-xl" href="${file(p)}">${esc(p.name)}</a>`).join('\n');
const catalog = template.replace(/(id="catalog-products-container"[^>]*>)[\s\S]*?<\/div>/,
  (_,tag)=>tag+'\n'+links+'\n                    </div>');
if(!catalog.includes(links)) throw Error('Missing product grid');
fs.writeFileSync('products.html',catalog);
for (const [id,[name,intro]] of Object.entries(guides)) {
  const group = PRODUCTS.filter(p=>p.category===id).sort((a,b)=>a.price-b.price);
  if (!group.length) throw Error('Missing products for '+id);
  const url = root+id+'.html';
  const title = esc(name+' in Gujranwala | MB Accessories');
  const description = esc('Compare '+name+' from Rs. '+group[0].price.toLocaleString('en-US')+' at MB Accessories, Shop 14, Farooq Center, Gujranwala. See prices and compatibility.');
  const graph = {'@context':'https://schema.org','@type':'CollectionPage',url,name,
    mainEntity:{'@type':'ItemList',itemListElement:group.map((p,i)=>({
      '@type':'ListItem',position:i+1,name:p.name,url:root+file(p)
    }))}};
  const page = head.replaceAll(originalTitle,title).replaceAll(originalDesc,description)
    .replaceAll(root+'products.html',url)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      ()=>'<script type="application/ld+json">'+JSON.stringify(graph).replaceAll('<','\\u003c')+'</script>');
  const rows = group.map((p,i)=>`
    <li><a href="${file(p)}" class="flex gap-4 items-center bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md">
      <img src="${p.image}" alt="${esc(p.name)}" width="100" height="100" loading="${i<3?'eager':'lazy'}" class="w-20 h-24 sm:w-28 sm:h-32 object-contain rounded-lg">
      <div class="min-w-0">
        <h2 class="font-bold text-slate-900">${esc(p.name)}</h2>
        <p class="my-2 text-xs text-slate-600">${esc(p.compatibility)}</p>
        <strong class="text-blue-600">Rs. ${p.price.toLocaleString('en-US')}</strong>
        <span class="ml-2 text-xs">${p.inStock?'In Stock':'Out of Stock'}</span>
      </div>
    </a></li>`).join('');
  const content = `<main class="max-w-5xl mx-auto px-5 py-12">
    <nav class="text-blue-600 text-sm"><a href="./">Home</a> / <a href="products.html">All Products</a></nav>
    <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 mt-6">${esc(name)} in Gujranwala</h1>
    <p class="text-slate-600 mt-4 max-w-3xl">${esc(intro)}</p>
    <a class="text-blue-600 inline-block mt-3 text-sm" href="contact.html">${esc(STORE_CONFIG.address)}</a>
    <ul class="grid md:grid-cols-2 gap-4 my-8">${rows}</ul>
    <a class="text-blue-600 font-bold" href="products.html?category=${id}">Filter and sort products &rarr;</a>
  </main>
  `;
  fs.writeFileSync(id+'.html',(page+content+footer).replace(/[ \t]+$/gm,''));
}
// Omit change dates unless we have a reliable per-page modification history.
const paths = ['', 'products.html','categories.html','contact.html','about.html','faq.html','ordering.html','privacy.html',
  ...Object.keys(guides).map(id=>id+'.html'), ...PRODUCTS.map(file)];
const urls = paths.map(path=>'  <url><loc>'+root+path+'</loc></url>').join('\n');
fs.writeFileSync('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`);
