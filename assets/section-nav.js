(() => {
  'use strict';
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const nav = document.querySelector('[data-section-nav]');
  const localNav = document.querySelector('[data-local-section-nav]');
  const exploreBar = document.querySelector('.explore-bar');
  const emergencyBanner = document.querySelector('.emergency-banner');
  const measure = () => {
    const bannerHeight = emergencyBanner?.getBoundingClientRect().height || 0;
    const headerHeight = header?.getBoundingClientRect().height || 0;
    const shellHeight = headerHeight + bannerHeight;
    root.style.setProperty('--site-header-height', `${shellHeight}px`);
    root.style.setProperty('--explore-bar-height', `${exploreBar?.getBoundingClientRect().height || 0}px`);
    root.style.setProperty('--section-nav-height', `${nav?.getBoundingClientRect().height || localNav?.getBoundingClientRect().height || 0}px`);
    if (nav && window.matchMedia('(max-width: 720px)').matches) {
      nav.style.setProperty('position', 'fixed', 'important');
      nav.style.setProperty('top', `${shellHeight}px`, 'important');
      nav.style.setProperty('left', '0', 'important');
      nav.style.setProperty('right', '0', 'important');
      nav.style.setProperty('width', '100%', 'important');
      const main = document.querySelector('main');
      if (main) main.style.paddingTop = `${shellHeight + nav.getBoundingClientRect().height}px`;
    } else if (nav) {
      ['position', 'top', 'left', 'right', 'width'].forEach(property => nav.style.removeProperty(property));
      const main = document.querySelector('main');
      if (main) main.style.removeProperty('padding-top');
    }
    root.classList.add('section-nav-ready');
  };
  measure();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure);
    // Sticky offsets include padding and borders, not just the content box.
    [emergencyBanner, header, exploreBar, nav, localNav].filter(Boolean).forEach(node => observer.observe(node, { box: 'border-box' }));
  }
  window.addEventListener('resize', measure);
  document.fonts?.ready.then(measure);

  if (!nav) return;
  const links = [...nav.querySelectorAll('[data-section-item]')];
  const budgetPage = location.pathname.split('/').pop() === 'national-budget.html';
  if (budgetPage) {
    nav.addEventListener('click', event => {
      const link = event.target.closest('a[data-section-item]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = new URL(link.href);
      if (target.origin !== location.origin || target.pathname !== location.pathname) return;
      event.preventDefault();
      // Same-module views retain query filters and the already validated snapshot.
      location.hash = target.hash || '#projects';
    });
  }
  const updateCurrent = () => {
    if (!budgetPage) return;
    const item = location.hash === '#offices' ? 'offices'
      : location.hash === '#about-data' ? 'about' : 'projects';
    links.forEach(link => {
      if (link.dataset.sectionItem === item) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const selected = links.find(link => link.dataset.sectionItem === item);
    if (selected) {
      const strip = nav.querySelector('.section-nav-links');
      const bounds = selected.getBoundingClientRect();
      const viewport = strip.getBoundingClientRect();
      if (bounds.left < viewport.left || bounds.right > viewport.right) {
        strip.scrollLeft += bounds.left - viewport.left;
      }
    }
  };
  updateCurrent();
  window.addEventListener('hashchange', updateCurrent);
  window.addEventListener('popstate', updateCurrent);
})();
