// Run npm run generate:products after editing the catalog or shared products.html shell.
const fs = require('node:fs');
const read = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n','\n');
const { PRODUCTS, STORE_CONFIG } = require('node:vm').runInNewContext(
  read('assets/js/products-data.js') + '\n;({PRODUCTS, STORE_CONFIG})'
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
const seen = new Set();
for (const p of PRODUCTS) {
  if (!/^[a-z0-9-]+$/.test(p.id) || seen.has(p.id) || !fs.existsSync(p.image) || !(p.price > 0))
    throw Error('Invalid catalog item '+p.id);
  seen.add(p.id);
  const url = root + file(p);
  const image = root + p.image;
  const price = 'Rs. ' + p.price.toLocaleString('en-US');
  const title = esc(p.name + ' | MB Accessories Gujranwala');
  const desc = esc(p.name + ' for ' + price + ' at MB Accessories, Farooq Center, Gujranwala. Check specifications and compatibility.');
  const graph = {
    '@context':'https://schema.org', '@graph':[
      {'@type':'Product', '@id':url+'#product', url, name:p.name, image, sku:p.id,
       description:p.shortDesc, offers:{'@type':'Offer',url,price:p.price,priceCurrency:'PKR',
       availability:'https://schema.org/'+(p.inStock?'InStock':'OutOfStock'),
       seller:{'@type':'MobilePhoneStore','@id':root+'#store',name:STORE_CONFIG.storeName}}},
      {'@type':'BreadcrumbList',itemListElement:['Home','All Products',p.name].map((name,i)=>({
        '@type':'ListItem',name,position:i+1,item:[root,root+'products.html',url][i]
      }))}
    ]
  };
  const page = head.replaceAll(originalTitle,()=>title).replaceAll(originalDesc,()=>desc)
    .replaceAll(root+'products.html',url).replaceAll(root+'assets/images/store-banner.jpg',image)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      () => '<script type="application/ld+json">'+JSON.stringify(graph).replaceAll('<','\\u003c')+'</script>');
  const content = `<main class="max-w-6xl mx-auto px-5 py-10">
    <nav aria-label="Breadcrumb" class="text-sm mb-6 text-blue-600">
      <a href="./">Home</a> / <a href="products.html">All Products</a>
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
  </main>
  `;
  fs.writeFileSync(file(p),(page+content+footer).replace(/[ \t]+$/gm,''));
}
const links = PRODUCTS.map(p=>`<a class="block p-4 bg-white rounded-xl" href="${file(p)}">${esc(p.name)}</a>`).join('\n');
const catalog = template.replace(/(id="catalog-products-container"[^>]*>)[\s\S]*?<\/div>/,
  (_,tag)=>tag+'\n'+links+'\n                    </div>');
if(!catalog.includes(links)) throw Error('Missing product grid');
fs.writeFileSync('products.html',catalog);
const sitemap = read('sitemap.xml').replace(/  <url><loc>[^<]+\/items\/.*\n/g,'');
const urls = PRODUCTS.map(p=>'  <url><loc>'+root+file(p)+'</loc></url>\n').join('');
fs.writeFileSync('sitemap.xml',sitemap.replace('</urlset>',urls+'</urlset>'));
