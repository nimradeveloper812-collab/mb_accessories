const fs = require('node:fs');
const assert = require('node:assert/strict');
const origin = 'https://www.mbaccessories.store/';
const read = path => fs.readFileSync(path,'utf8');
const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
const pages = new Set(urls);
assert.equal(pages.size,urls.length);
const titles = new Set();
const links = new Map();
for(const url of urls) {
  assert.ok(url.startsWith(origin) && !/[?#]/.test(url),url);
  const html = read(url.slice(origin.length)||'index.html');
  assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]),[url]);
  assert.doesNotMatch(html,/noindex/i);
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  assert.ok(title && !titles.has(title),url);
  titles.add(title);
  const base = new URL(html.match(/<base href="([^"]+)"/)?.[1]||url,url);
  const targets = [...html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)].map(m=>new URL(m[1],base).href);
  links.set(url,targets.filter(t=>pages.has(t)));
  if(url.startsWith(origin+'items/')){
    const related = targets.filter(t=>t.startsWith(origin+'items/') && t!==url);
    assert.ok(related.length && related.every(t=>pages.has(t)),url);
  }
}
const seen = new Set([origin]);
for(const url of seen) for(const target of links.get(url)) seen.add(target);
assert.deepEqual(urls.filter(url=>!seen.has(url)),[]);
console.log(pages.size+' unique canonical pages reachable from home via HTML links.');
