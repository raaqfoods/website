// Builds one pre-rendered page per language from _src/index.html.
// Run: NODE_PATH=<dir with jsdom> node _build/build.js
// Output: /index.html (English) and /<lang>/index.html, plus sitemap.xml.
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://raaqfoods.com';
const src = fs.readFileSync(path.join(ROOT, '_src/index.html'), 'utf8');

const ORDER = ['en', 'ar', 'fr', 'es', 'pt', 'de', 'tr', 'ru', 'zh', 'pl'];
const OG_LOCALE = { en: 'en_US', ar: 'ar_EG', fr: 'fr_FR', es: 'es_ES', pt: 'pt_BR', de: 'de_DE', tr: 'tr_TR', ru: 'ru_RU', zh: 'zh_CN', pl: 'pl_PL' };
const HREFLANG = { zh: 'zh-Hans', pt: 'pt' };
const url = l => SITE + (l === 'en' ? '/' : '/' + l + '/');

function render(lang) {
  const html = src.replace('<html lang="en" dir="ltr">', `<html lang="en" dir="ltr" data-page-lang="${lang}" data-build="1">`);
  const dom = new JSDOM(html, {
    url: url(lang),
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(w) {
      w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
    },
  });
  const w = dom.window, d = w.document;
  const I18N = JSON.parse(src.slice(src.indexOf('const I18N=') + 11, src.indexOf(';\nconst ORDER=')));
  const T = I18N[lang], EN = I18N.en;
  const t = k => (T[k] ?? EN[k] ?? '');
  const head = d.head;
  const set = (sel, attr, val) => { const e = head.querySelector(sel); if (e) e.setAttribute(attr, val); };

  d.documentElement.removeAttribute('data-build');
  set('link[rel=canonical]', 'href', url(lang));
  set('meta[property="og:title"]', 'content', t('meta_title'));
  set('meta[property="og:description"]', 'content', t('meta_desc'));
  head.querySelectorAll('link[rel=alternate][hreflang], meta[property="og:locale"], meta[property="og:url"], meta[property="og:locale:alternate"]').forEach(e => e.remove());
  const canon = head.querySelector('link[rel=canonical]');
  const add = (tag, attrs) => { const e = d.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); canon.after(e); return e; };
  [...ORDER].reverse().forEach(l => add('link', { rel: 'alternate', hreflang: HREFLANG[l] || l, href: url(l) }));
  add('link', { rel: 'alternate', hreflang: 'x-default', href: url('en') });
  const ogImg = head.querySelector('meta[property="og:image"]');
  const mk = (p, c) => { const e = d.createElement('meta'); e.setAttribute('property', p); e.setAttribute('content', c); ogImg.before(e); };
  mk('og:url', url(lang));
  mk('og:locale', OG_LOCALE[lang]);
  ORDER.filter(l => l !== lang).forEach(l => mk('og:locale:alternate', OG_LOCALE[l]));

  // Structured data: organization, website and the FAQ shown on the page.
  d.querySelectorAll('script[type="application/ld+json"]').forEach(e => e.remove());
  const faq = [1, 2, 3, 4, 5, 6].filter(i => t('q' + i) && t('a' + i)).map(i => ({
    '@type': 'Question', name: t('q' + i), acceptedAnswer: { '@type': 'Answer', text: t('a' + i) },
  }));
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization', '@id': SITE + '/#org', name: 'Raaq Foods', url: SITE + '/',
        logo: SITE + '/logo-512.png', email: 'info@raaqfoods.com', telephone: '+201102410175',
        address: { '@type': 'PostalAddress', addressCountry: 'EG' },
        contactPoint: [{ '@type': 'ContactPoint', contactType: 'sales', email: 'info@raaqfoods.com', telephone: '+201102410175', availableLanguage: ['English', 'Arabic'] }],
        sameAs: ['https://www.linkedin.com/company/raaqfoods/'], areaServed: 'Worldwide',
        description: t('meta_desc'),
      },
      { '@type': 'WebSite', '@id': SITE + '/#site', url: SITE + '/', name: 'Raaq Foods', inLanguage: lang, publisher: { '@id': SITE + '/#org' } },
      { '@type': 'WebPage', '@id': url(lang) + '#page', url: url(lang), name: t('meta_title'), description: t('meta_desc'), inLanguage: lang, isPartOf: { '@id': SITE + '/#site' } },
      ...(faq.length ? [{ '@type': 'FAQPage', '@id': url(lang) + '#faq', inLanguage: lang, mainEntity: faq }] : []),
    ],
  };
  const ld = d.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify(graph).replace(/</g, '\\u003c');
  d.body.append(ld);

  let out = '<!DOCTYPE html>\n' + d.documentElement.outerHTML + '\n';
  dom.window.close();
  return out;
}

const pages = [];
for (const l of ORDER) {
  const out = render(l);
  const file = l === 'en' ? path.join(ROOT, 'index.html') : path.join(ROOT, l, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out);
  pages.push(l);
  console.log('built', l, out.length);
}

const today = new Date().toISOString().slice(0, 10);
const alts = pages.map(l => `    <xhtml:link rel="alternate" hreflang="${HREFLANG[l] || l}" href="${url(l)}"/>`).join('\n') +
  `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${url('en')}"/>`;
const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.map(l => `  <url>
    <loc>${url(l)}</loc>
    <lastmod>${today}</lastmod>
${alts}
  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sm);
console.log('sitemap', pages.length, 'urls');
