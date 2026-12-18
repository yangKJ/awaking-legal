//
//  awaking-site.test.cjs
//  Awaking 官网静态检查
//
//  Created by Condy on 2026/12/16.
//
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..', 'awaking');
const manifestPath = path.join(root, 'assets/site-v5/manifest.json');
const locales = ['zh', 'en'];
const pages = ['', 'privacy-policy.html', 'support.html', 'terms-of-service.html', 'guides/local-photo-adjustments/index.html', 'guides/reference-color-matching/index.html', 'stories/light-and-color/index.html'];
const htmlFiles = locales.flatMap(locale => pages.map(page => path.join(root, locale, page || 'index.html')));
const read = file => fs.readFileSync(file, 'utf8');
const attrs = (html, name) => [...html.matchAll(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, 'gi'))].map(m => m[1]);
const localURL = value => !/^(?:[a-z][a-z0-9+.-]*:|\/\/|data:|mailto:|tel:|javascript:)/i.test(value);
const ids = html => new Set([...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi), ...html.matchAll(/\bname\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]));

test('两语言共 14 份正式 HTML 存在', () => {
  assert.equal(htmlFiles.length, 14);
  for (const file of htmlFiles) assert.ok(fs.existsSync(file), file);
});

test('光色专题保留两种语言、直达编辑和未安装时的下载入口', () => {
  for (const locale of locales) {
    const story = 'stories/light-and-color/';
    const html = read(path.join(root, locale, story, 'index.html'));
    const canonical = 'https://awakingapp.com/awaking/' + locale + '/' + story;
    assert.ok(attrs(read(path.join(root, locale, 'index.html')), 'href').includes('./' + story));
    assert.ok(read(path.join(root, 'sitemap.xml')).includes('<loc>' + canonical + '</loc>'));
    assert.ok(html.includes('rel="canonical" href="' + canonical + '"'));
    assert.ok(attrs(html, 'href').includes('awaking-photo://event/light-and-color'));
    assert.ok(attrs(html, 'href').some(url => url.endsWith('/app/id6760924133?eventid=6849290198')));
    assert.ok(attrs(html, 'href').includes('https://apps.apple.com/' + (locale === 'zh' ? 'cn' : 'us') + '/app/id6760924133'));
  }
});

test('本地链接、资源与锚点均可解析', () => {
  for (const file of htmlFiles) {
    const html = read(file);
    for (const value of [...attrs(html, 'href'), ...attrs(html, 'src'), ...attrs(html, 'poster')]) {
      if (!localURL(value) || value.startsWith('#icon')) continue;
      const [withoutHash] = value.split('#');
      const withoutQuery = withoutHash.split('?')[0];
      const target = path.resolve(path.dirname(file), withoutQuery || path.basename(file));
      assert.ok(target.startsWith(root + path.sep), `${file}: 越界链接 ${value}`);
      const resolved = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
      assert.ok(fs.existsSync(resolved), `${file}: 缺少本地目标 ${value}`);
      if (value.includes('#')) assert.ok(ids(read(resolved)).has(value.slice(value.indexOf('#') + 1)), `${file}: 缺少锚点 ${value}`);
    }
  }
});

test('hreflang 与 canonical 成对且指向自身语言页面', () => {
  for (const file of htmlFiles) {
    const html = read(file);
    const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i)?.[1];
    assert.ok(canonical, `${file}: 缺少 canonical`);
    const alternate = Object.fromEntries([...html.matchAll(/<link[^>]+rel=["']alternate["'][^>]+hreflang=["']([^"']+)["'][^>]+href=["']([^"']+)/gi)].map(m => [m[1], m[2]]));
    for (const lang of ['zh-Hans', 'en', 'x-default']) assert.ok(alternate[lang], `${file}: 缺少 hreflang=${lang}`);
    assert.ok(canonical === alternate.en || canonical === alternate['zh-Hans'], `${file}: canonical 不在语言 alternate 中`);
  }
});

test('site-v5 清单中的资源哈希与文件一致', () => {
  const manifest = JSON.parse(read(manifestPath));
  for (const [name, entry] of Object.entries(manifest.assets)) {
    const file = path.join(path.dirname(manifestPath), name);
    assert.ok(fs.existsSync(file), `manifest 缺少文件 ${name}`);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    assert.equal(hash, entry.sha256, `${name}: SHA-256 不匹配`);
  }
});

test('两个首页 download 区含四个平台链接与正确产品 ID', () => {
  const expected = { iphone: 'iphone', duo: 'iphone', ipad: 'ipad', mac: 'mac' };
  for (const locale of locales) {
    const html = read(path.join(root, locale, 'index.html'));
    const download = html.match(/<[^>]+id=["']download["'][\s\S]*?<\/section>/i)?.[0];
    assert.ok(download, `${locale}: 缺少 #download`);
    const links = [...download.matchAll(/<a\b([^>]*\bdata-download=["'](iphone|duo|ipad|mac)["'][^>]*)>/gi)];
    assert.equal(links.length, 4, `${locale}: #download 应有 4 个 data-download 链接`);
    assert.deepEqual(links.map(link => link[2]).sort(), Object.keys(expected).sort());
    for (const [, tag, platform] of links) {
      const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1] || '';
      assert.match(href, new RegExp(`[?&]platform=${expected[platform]}(?:&|$)`), `${locale}: ${platform} platform 参数错误`);
      const url = new URL(href);
      assert.equal(url.origin, 'https://apps.apple.com');
      assert.match(url.pathname, /^\/(cn|us)\/app\/(?:[^/]+\/)?id6760924133$/);
    }
  }
});

test('下载入口与界面预览各自可达，四端均有大图', () => {
  for (const locale of locales) {
    const home = read(path.join(root, locale, 'index.html'));
    const devices = [...home.matchAll(/data-device="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(devices, ['iphone', 'duo', 'ipad', 'mac']);
    assert.deepEqual(attrs(home, 'data-choice'), devices);
    for (const file of htmlFiles.filter(file => file.startsWith(path.join(root, locale) + path.sep))) {
      assert.match(read(file), /class="download-link" href="(?:\.\.?\/)*#download"/);
    }
  }
});

test('中文指南的仿色对比标记与首页一致', () => {
  const guide = read(path.join(root, 'zh/guides/reference-color-matching/index.html'));
  assert.match(guide, /data-comparison-after[^>]*>仿色后</);
  assert.match(guide, /data-comparison-before[^>]*>原片</);
});
