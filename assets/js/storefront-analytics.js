import {recordView, recordProductView} from './repository.js?v=manutencao-2';

export function initStorefrontAnalytics() {
  const consent = document.getElementById('analytics-choice');
  const consentKey = 'cantinho-metrics-consent';
  const visitorKey = 'cantinho-visitor';
  const sections = new Set(['doces','marmitas','sexta','porcoes','sobremesas','kits','lanches','pedidos']);
  let visitor;
  let lastPath;
  const seen = new Set();
  const observer = new IntersectionObserver(entries=>{
    if (!visitor) return;
    for (const entry of entries) {
      const id = entry.target.dataset.product;
      if (!entry.isIntersecting || seen.has(id)) continue;
      seen.add(id);
      observer.unobserve(entry.target);
      recordProductView(visitor,id).catch(()=>seen.delete(id));
    }
  },{threshold:0.35});
  function observeProducts() {
    observer.disconnect();
    if (visitor) document.querySelectorAll('[data-product]').forEach(card=>{ if (!seen.has(card.dataset.product)) observer.observe(card); });
  }
  document.addEventListener('storefront-rendered',observeProducts);

  function register(path) {
    if (!visitor || path === lastPath) return;
    lastPath = path;
    recordView(visitor,path).catch(()=>{ if (lastPath === path) lastPath = undefined; });
  }
  function enable() {
    visitor = localStorage.getItem(visitorKey) || crypto.randomUUID();
    localStorage.setItem(visitorKey, visitor);
    localStorage.setItem(consentKey, 'yes');
    consent.hidden = true;
    register('/');
    trackSection();
    observeProducts();
  }
  function trackSection() {
    const section = location.hash.slice(1);
    if (sections.has(section)) register('/#'+section);
  }

  try {
    if (localStorage.getItem(consentKey) === 'yes') enable();
    else if (localStorage.getItem(consentKey) !== 'no') consent.hidden = false;
  } catch {}
  consent.querySelector('[data-allow]').onclick = ()=>{ try { enable(); } catch { consent.hidden = true; } };
  consent.querySelector('[data-decline]').onclick = ()=>{
    try { localStorage.setItem(consentKey,'no'); } catch {}
    consent.hidden = true;
  };
  document.getElementById('analytics-settings').hidden = false;
  document.getElementById('analytics-settings').onclick = ()=>{
    visitor = undefined;
    observer.disconnect();
    seen.clear();
    lastPath = undefined;
    try { localStorage.removeItem(visitorKey); localStorage.removeItem(consentKey); } catch {}
    consent.hidden = false;
    consent.querySelector('button').focus();
  };
  window.addEventListener('hashchange', trackSection);
}
