import { useEffect } from 'react';

const SITE_NAME = 'School ERP';
const SITE_URL = typeof window !== 'undefined' ? window.location.origin : '';

function setMeta(name, content, attr = 'name') {
  if (!content) return;
  let tag = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, name);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function setCanonical(path) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', `${SITE_URL}${path}`);
}

function setJsonLd(id, data) {
  let script = document.getElementById(id);
  if (!data) {
    if (script) script.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

/**
 * Sets the document <title>, meta description, canonical URL, basic
 * Open Graph / Twitter tags, and (optionally) a JSON-LD block for the
 * current public page. Pure client-side DOM updates — no extra
 * dependency (react-helmet etc.) needed for a small marketing site like
 * this. Note: since this is a client-rendered SPA, search engines that
 * don't execute JS won't see per-page titles/descriptions on first
 * crawl — for the strongest SEO results, pair this with prerendering
 * or SSR later (e.g. via a Netlify prerender plugin) once the site's
 * live and indexed.
 */
export function useSeo({ title, description, path = '/', image, jsonLd }) {
  useEffect(() => {
    const fullTitle = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
    document.title = fullTitle;

    setMeta('description', description);
    setCanonical(path);

    setMeta('og:title', fullTitle, 'property');
    setMeta('og:description', description, 'property');
    setMeta('og:type', 'website', 'property');
    setMeta('og:url', `${SITE_URL}${path}`, 'property');
    if (image) setMeta('og:image', image, 'property');

    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', fullTitle);
    setMeta('twitter:description', description);

    setJsonLd('seo-jsonld', jsonLd || null);

    return () => setJsonLd('seo-jsonld', null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, path, image, JSON.stringify(jsonLd || {})]);
}

export { SITE_NAME, SITE_URL };
