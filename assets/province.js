(() => {
  'use strict';
  const root = document.getElementById('province-summary');
  if (!root) return;
  const node = (tag, text, parent) => { const element = document.createElement(tag); if (text !== undefined) element.textContent = text; if (parent) parent.append(element); return element; };
  const icons = {
    Population: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 5a3 3 0 0 1 0 6M17 14c2.3.7 4 2.9 4 6"/>',
    'Barangays reported': '<path d="M4 20V8l8-5 8 5v12H4Z"/><path d="M8 20v-6h8v6M8 10h.01M12 10h.01M16 10h.01"/>',
    Capital: '<path d="M3 10h18M5 10v10M9 10v10M15 10v10M19 10v10M3 20h18M4 10l8-6 8 6"/>',
    'Local governments': '<path d="M4 19h16M6 17v-5M10 17V7M14 17v-3M18 17V4"/>'
  };
  fetch('data/province-profile.json').then(response => { if (!response.ok) throw new Error('Unavailable'); return response.json(); }).then(data => {
    const preview = document.querySelector('meta[name="data-mode"][content="preview"]') !== null;
    if (!(data.status === 'available' || (preview && data.status === 'preview')) || !data.profile || data.profile.publication_status !== 'approved') throw new Error('No published profile');
    const profile = data.profile;
    if (['population', 'cities', 'municipalities', 'lgu_count', 'barangays_reported'].some(key => !Number.isSafeInteger(profile[key]) || profile[key] < 0) || typeof profile.psgc !== 'string' || !Array.isArray(data.sources)) throw new Error('Invalid provincial reference');
    const cards = root.querySelector('[data-province-kpis]');
      const values = [
        ['Population', profile.population, `Counted in ${profile.population_reference_date.slice(0, 4)}`],
        ['Barangays reported', profile.barangays_reported, 'Provincial reference count'],
        ['Capital', profile.capital, 'Provincial reference'],
        ['Local governments', profile.lgu_count, 'Cities and municipalities'],
    ];
    for (const [label, value, note] of values) {
       const card = node('div', undefined, cards); card.className = 'province-kpi';
       const glyph = node('span', undefined, card); glyph.className = 'province-kpi-icon'; glyph.setAttribute('aria-hidden', 'true'); glyph.innerHTML = `<svg viewBox="0 0 24 24">${icons[label] || icons.Population}</svg>`;
       node('span', label, card); node('strong', typeof value === 'number' ? value.toLocaleString('en-PH') : value, card); node('small', note, card);
    }
     const status = root.querySelector('[data-province-status]');
     if (status) status.textContent = `${profile.lgu_count} ${preview ? 'source-backed city and municipal profiles in the development preview' : 'reviewed city and municipal profiles published'}.`;
   }).catch(() => { root.querySelector('[data-province-kpis]').replaceChildren(); const status = root.querySelector('[data-province-status]'); if (status) status.textContent = 'The provincial reference summary could not be loaded. No missing statistics are replaced with zero.'; });
})();
