/* One canonical LGU, explicit relationships, and optional derived source views. */
(() => {
  'use strict';
  const host = document.getElementById('profile-content');
  if (!host) return;
  const byId = name => document.getElementById(`profile-${name}`);
  const betterLguPortals = { '0105503000': 'https://betternalaminoscity.org/', '0105504000': 'https://betteralcala.org/', '0105511000': 'https://betterbayambang.vercel.app/', '0105526000': 'https://bettermangaldan.org/', '0105528000': 'https://bettermapandan.org/', '0105531000': 'https://betterrosales.org/', '0105532000': 'https://bettersancarlos.vercel.app/' };
  const el = (tag, value, className) => { const node = document.createElement(tag); if (value !== undefined) node.textContent = value; if (className) node.className = className; return node; };
  const iconPaths = {
    population: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 5a3 3 0 0 1 0 6M17 14c2.3.7 4 2.9 4 6"/>',
    barangays: '<path d="M4 20V8l8-5 8 5v12H4Z"/><path d="M8 20v-6h8v6M8 10h.01M12 10h.01M16 10h.01"/>',
    type: '<path d="M3 10h18M5 10v10M9 10v10M15 10v10M19 10v10M3 20h18M4 10l8-6 8 6"/>',
    statistics: '<path d="M4 19h16M6 17v-5M10 17V7M14 17v-3M18 17V4"/>',
    district: '<path d="M4 5h16v14H4Z"/><path d="M8 9h8M8 13h5M8 17h3"/>'
  };
  const icon = (name, className) => { const wrapper = el('span', undefined, className); wrapper.setAttribute('aria-hidden', 'true'); wrapper.innerHTML = `<svg viewBox="0 0 24 24">${iconPaths[name] || iconPaths.statistics}</svg>`; return wrapper; };
  const number = value => value == null ? 'Not available' : typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('en-PH') : String(value);
  const money = value => value == null ? 'Not supplied' : typeof value === 'number' && Number.isFinite(value) && Number.isSafeInteger(Math.round(value * 100)) ? `PHP ${value.toLocaleString('en-PH', { maximumFractionDigits: 2 })}` : 'See original source amount';
  function sourceLink(url, label = 'Open source') {
    try { const parsed = new URL(url); if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null; const a = el('a', label); a.href = parsed.href; a.rel = 'noopener noreferrer'; return a; } catch { return null; }
  }
  function published(row) {
    const mode = document.querySelector('meta[name="data-mode"]')?.content;
    return mode === 'test' || (row.is_mock === false && (mode === 'preview' || row.publication_status === 'approved'));
  }
  function linked(row, lgu) { return row.lgu_id === lgu.id || Boolean(lgu.psgc && (row.lgu_psgc === lgu.psgc || row.psgc === lgu.psgc)); }
  function unique(rows) { const seen = new Set(); return rows.filter(row => { const key = row.id || JSON.stringify(row); if (seen.has(key)) return false; seen.add(key); return true; }); }
  function aggregate(lgu, graph, extra) {
    const arrays = ['statistics', 'budget_observations', 'planning_records', 'government', 'hospitals', 'barangays', 'sources'];
    let valid = extra && extra.schema_version === 1 && extra.lgu_id === lgu.id && extra.psgc === (lgu.psgc ?? null) &&
      arrays.every(key => Array.isArray(extra[key]) && extra[key].every(row => row && typeof row === 'object' && !Array.isArray(row))) &&
      extra.barangays.every(row => row.parent_psgc === lgu.psgc && typeof row.name === 'string') &&
      (extra.barangay_count === null || (Number.isSafeInteger(extra.barangay_count) && extra.barangay_count === extra.barangays.length)) &&
      Array.isArray(extra.national?.verified) && Array.isArray(extra.national?.discovery) && Array.isArray(extra.historical?.discovery) ? extra : null;
    if (valid?.legislative) {
      const district = valid.legislative.district;
      const representative = valid.legislative.representative;
      const board = valid.legislative.board_members;
      if (!district || typeof district.id !== 'string' || typeof district.name !== 'string' || !Number.isInteger(district.number) || district.number < 1 || district.number > 6 ||
          !representative || representative.role_type !== 'house_representative' || representative.district_id !== district.id ||
          !Array.isArray(board) || board.length !== 2 || board.some(person => !person || person.role_type !== 'board_member' || person.district_id !== district.id) || new Set(board.map(person => person.id)).size !== 2 ||
          [representative, ...(Array.isArray(board) ? board : [])].some(person => typeof person.id !== 'string' || typeof person.display_name !== 'string') ||
          !Array.isArray(valid.legislative.sources)) valid = { ...valid, legislative: null };
    }
    const local = key => unique((graph[key] || []).filter(row => published(row) && linked(row, lgu)));
    const entities = local('entities');
    const localEntityIds = new Set(entities.map(row => row.id));
    return {
      lgu, extra: valid,
      statistics: unique([...local('statistics'), ...(valid?.statistics || [])]),
      finances: local('finances'), budgetObservations: valid?.budget_observations || [],
      projects: local('projects'), planning: valid?.planning_records || [],
      services: unique((graph.services || []).filter(row => published(row) && (linked(row, lgu) || localEntityIds.has(row.entity_id)))),
      government: [...entities, ...(valid?.government || [])], hospitals: valid?.hospitals || [],
      barangays: valid?.barangays || [],
      sources: unique([...(graph.sources || []).filter(published), ...(valid?.sources || [])]),
    };
  }
  // Pure relationship helper is shared with regression tests, not another data store.
  window.LGUProfileData = { aggregate };
  function evidence(row, model) {
    const details = el('details'); details.append(el('summary', 'Details and source'));
    const ids = row.source_ids || (row.source_id ? [row.source_id] : []);
    for (const id of ids) {
      const source = model.sources.find(item => item.id === id || item.source_id === id);
      if (!source) continue;
      const p = el('p', source.name || source.title || source.publisher || id);
      const a = sourceLink(source.url); if (a) p.append(document.createTextNode(' / '), a);
      details.append(p);
    }
    const link = sourceLink(row.source_url || row.url);
    if (link) { const p = el('p'); p.append(link); details.append(p); }
    for (const [label, value] of [['Reporting period', row.reference_period || row.reporting_period || row.year], ['Source note', row.notes || row.definition], ['Reference date', row.as_of_date], ['Collected', row.collected_at]]) {
      if (value !== undefined && value !== null && value !== '') details.append(el('p', `${label}: ${value}`));
    }
    const technical = el('details'); technical.append(el('summary', 'Original record and identifiers'));
    technical.addEventListener('toggle', () => { if (technical.open && !technical.querySelector('pre')) technical.append(el('pre', JSON.stringify(row, null, 2))); });
    details.append(technical);
    return details;
  }
  function empty(parent, text, href, label) {
    const card = el('div', undefined, 'lgu-availability'); card.append(el('strong', 'Not available in this collection'), el('p', text));
    if (href) { const link = el('a', label); link.href = href; card.append(link); }
    parent.append(card);
  }
  function renderStatistics(model) {
    const target = byId('statistics'); target.replaceChildren();
    if (!model.statistics.length) return empty(target, 'No local statistical observations are available in this collection.', 'statistics.html', 'Explore provincial statistics');
    const grid = el('div', undefined, 'lgu-stat-grid');
    for (const row of model.statistics) {
      const card = el('article', undefined, 'lgu-stat');
      const name = row.id?.startsWith('population-') ? 'Population' : row.indicator || row.name || 'Local observation';
      const unit = row.unit === 'persons' ? 'People' : row.unit === 'percent' ? '%' : row.unit || 'Unit not supplied';
      card.append(icon('statistics', 'lgu-stat-icon'), el('h3', name), el('strong', number(row.value)), el('p', `${unit} / ${row.reference_period || row.reporting_period || 'Date not supplied'}`, 'lgu-caption'), evidence(row, model));
      grid.append(card);
    }
    target.append(grid);
  }
  function renderBarangays(model) {
    const input = byId('barangay-search'), list = byId('barangay-list'), more = byId('more-barangays');
    let limit = 8;
    input.disabled = !model.barangays.length;
    function render() {
      const rows = model.barangays.filter(row => row.name.toLocaleLowerCase().includes(input.value.trim().toLocaleLowerCase()));
      list.replaceChildren();
      for (const row of rows.slice(0, limit)) {
        const li = el('li'); li.append(el('strong', row.name), el('small', `Official geographic code: ${row.psgc || row.source_code || 'Not supplied'}`)); list.append(li);
      }
      byId('barangay-status').textContent = model.barangays.length ? `${rows.length} matching barangays / ${model.barangays.length} in this collected registry. Showing ${Math.min(limit, rows.length)}.` : 'No barangay records are available in this collection. No count is inferred.';
      more.hidden = rows.length <= limit;
    }
    input.addEventListener('input', () => { limit = 8; render(); });
    more.addEventListener('click', () => { limit += 12; render(); });
    render();
  }
  function renderFinances(model) {
    const target = byId('finances'); target.replaceChildren();
    const rows = [...model.finances.map(record => ({ record, kind: 'ledger' })), ...model.budgetObservations.map(record => ({ record, kind: 'observation' }))];
    if (!rows.length) return empty(target, 'No local finance records are available in this collection.');
    target.append(el('p', 'Reported budgets and financial records are shown separately, not added together. They are not proof of actual spending.', 'lgu-caption'));
    const wrap = el('div', undefined, 'lgu-table-wrap'), table = el('table');
    const caption = el('caption', 'Local financial records and reported budget observations'); caption.className = 'sr-only'; table.append(caption);
    const head = el('thead'), header = el('tr'); for (const text of ['Year', 'Type', 'Reported amount', 'Source context']) { const th = el('th', text); th.scope = 'col'; header.append(th); } head.append(header); table.append(head);
    const body = el('tbody');
    for (const { record, kind } of rows) {
      const row = el('tr');
      const type = kind === 'ledger' ? (record.amount_type || 'Financial record').replace(/_/g, ' ') : record.budget_type || 'Reported budget';
      row.append(el('td', String(record.year || record.reporting_period || 'Not supplied')), el('td', type));
      row.append(el('td', money(kind === 'ledger' ? record.amount : record.amount_php), 'lgu-money'));
      const source = el('td');
      if (record.provincial_review_disposition) source.append(el('p', record.provincial_review_disposition, /part/i.test(record.provincial_review_disposition) ? 'lgu-notice' : ''));
      if (/propos/i.test(type)) source.append(el('p', 'Proposal, not an approved appropriation.', 'lgu-caption'));
      source.append(evidence(record, model)); row.append(source); body.append(row);
    }
    table.append(body); wrap.append(table); target.append(wrap);
  }
  function renderProjects(model) {
    const target = byId('projects'); target.replaceChildren();
    target.append(el('h3', 'Projects with reviewed locality associations'));
    if (!model.projects.length && !model.planning.length) target.append(el('div', 'No local project records are linked to this LGU in the collection. Reviewed associations are not inferred from a project title.', 'lgu-availability'));
    for (const row of [...model.projects, ...model.planning]) {
      const card = el('article', undefined, 'lgu-record'); card.append(el('h4', row.name || row.title || row.project_name || 'Local project record'), evidence(row, model)); target.append(card);
    }
    const national = model.extra?.national;
    if (national?.verified?.length) {
      target.append(el('h3', 'Reviewed geographic relationships'));
      target.append(el('p', 'A reviewed relationship does not assign an entire shared allocation to this LGU.', 'lgu-caption'));
      for (const row of national.verified) {
        const link = el('a', row.title); link.href = `national-budget.html?q=${encodeURIComponent(row.id)}#projects`; const p = el('p'); p.append(link); target.append(p);
        if (row.has_published_coordinates) { const map = el('a', 'Inspect published coordinates'); map.href = `map.html?project=${encodeURIComponent(row.id)}`; target.append(map); }
      }
    }
    target.append(el('h3', 'Other projects mentioning this community'));
    target.append(el('p', 'These are title matches, not location-verified local projects or local funding. Office-wide records are not assigned to this LGU.', 'lgu-notice'));
    const discovery = national?.discovery || [];
    if (discovery.length) {
      target.append(el('p', `${national.discovery_count} FY2027 title matches; a preview of ${discovery.length} is shown.`));
      for (const row of discovery) {
        const card = el('article', undefined, 'lgu-record'); const a = el('a', row.title); a.href = `national-budget.html?q=${encodeURIComponent(row.id)}#projects`; card.append(a, el('p', `${row.dataset.toUpperCase()} / ${row.house_stage === 'hgab3' ? 'House third reading' : 'House second reading'} / location not verified`, 'lgu-caption'));
        if (row.has_published_coordinates) { const map = el('a', row.location_audit_status === 'suspicious' ? 'Inspect suspicious published location' : 'Inspect published coordinates'); map.href = `map.html?project=${encodeURIComponent(row.id)}`; card.append(map); }
        target.append(card);
      }
    } else target.append(el('p', 'No title matches are supplied in this profile bundle. This does not establish absence of projects.'));
    const query = model.lgu.name.replace(/^City of /i, '');
    const links = el('p');
    for (const [label, url] of [['Search FY2027 proposals', `national-budget.html?q=${encodeURIComponent(query)}#projects`], ['Search historical program names', `historical-budget.html?q=${encodeURIComponent(query)}`]]) {
      const a = el('a', label); a.href = url; links.append(a, document.createTextNode(' / '));
    }
    target.append(links);
    if (model.extra?.historical?.discovery_count) target.append(el('p', `${model.extra.historical.discovery_count} historical program-name matches are available in the separate GAA explorer. Appropriations are not spending.`, 'lgu-caption'));
  }
  function renderGovernment(model) {
    const target = byId('government'); target.replaceChildren();
    const legislative = model.extra?.legislative;
    if (legislative) {
      target.append(el('h3', legislative.district.name));
      const map = el('a', 'Explore this legislative district'); map.href = `municipality-map.html?view=districts&district=${encodeURIComponent(legislative.district.id)}`;
      const action = el('p'); action.append(map); target.append(action);
      const grid = el('div', undefined, 'lgu-representatives');
      for (const official of [legislative.representative, ...legislative.board_members]) {
        const card = el('article', undefined, 'lgu-record');
        card.append(el('p', official.role_type === 'house_representative' ? 'Congressional representative' : 'Provincial board member', 'lgu-caption'), el('h4', official.display_name));
        const link = el('a', 'Profile and official sources'); link.href = `government.html?official=${encodeURIComponent(official.id)}#provincial-leadership`; card.append(link); grid.append(card);
      }
      target.append(grid, el('p', 'District membership does not show who requested or controlled a project.', 'lgu-caption'));
      const source = el('details'); source.append(el('summary', 'District sources and reference dates'));
      for (const item of legislative.sources) {
        if (!item || typeof item.url !== 'string') continue;
        const p = el('p', `${item.publisher} / ${typeof item.retrieved_at === 'string' ? item.retrieved_at.slice(0, 10) : 'Date not supplied'}`); const link = sourceLink(item.url); if (link) p.append(document.createTextNode(' / '), link); source.append(p);
      }
      source.append(el('p', legislative.metadata?.house_verification || 'See each official source for its reference date.')); target.append(source);
    }
    const rows = [...model.government, ...model.services, ...model.hospitals];
    if (!rows.length) return empty(target, legislative ? 'No additional local office or service records are linked in this collection.' : 'No offices, services or facilities are explicitly linked to this LGU in this collection.', 'government.html', 'Browse the provincial government directory');
    target.append(el('p', 'Officeholders and contacts are source-listed; current terms and availability are not inferred.', 'lgu-caption'));
    for (const row of rows) {
      const card = el('article', undefined, 'lgu-record');
      card.append(el('h3', row.name || row.institution || row.office || 'Listed local service'));
      if (row.location) card.append(el('p', row.location));
      if (row.public_contact) {
        card.append(el('p', row.public_contact));
        const numbers = row.public_contact.match(/(?:\(075\)|075)[ -]*\d{3}[ -]*\d{4}|09\d{2}[ -]*\d{3}[ -]*\d{4}/g) || [];
        for (const raw of [...new Set(numbers)]) { const a = el('a', `Call ${raw}`); a.href = 'tel:' + raw.replace(/[^0-9]/g, ''); card.append(a, document.createTextNode(' ')); }
      }
      card.append(evidence(row, model)); target.append(card);
    }
  }
  function drawBoundary(feature, svg) {
    const geometry = feature?.geometry;
    const rings = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates : [];
    const points = rings.flatMap(polygon => polygon.flatMap(ring => ring));
    if (!points.length) return;
    const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const scale = Math.min(154 / Math.max(maxX - minX, .0001), 94 / Math.max(maxY - minY, .0001));
    let pathData = '';
    rings.forEach(polygon => polygon.forEach(ring => { pathData += `M${ring.map(point => `${82 + (point[0] - (minX + maxX) / 2) * scale},${60 - (point[1] - (minY + maxY) / 2) * scale}`).join('L')}Z`; }));
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', pathData); svg.replaceChildren(path);
  }
  function renderOfficial(model) {
    const target = byId('official'); target.replaceChildren();
    const lgu = model.lgu;
    const value = field => field && typeof field === 'object' && 'value' in field ? field.value : field;
    const cards = [];
    for (const [key, label] of [['website', 'Official LGU website'], ['facebook', 'Official Facebook page']]) {
      const url = value(lgu[key]);
      const link = typeof url === 'string' ? sourceLink(url, `Open ${label.toLowerCase()}`) : null;
      if (link) { const card = el('article', undefined, 'lgu-official-card'); card.append(el('strong', label), link); cards.push(card); }
    }
    const address = value(lgu.address);
    if (typeof address === 'string' && address.trim()) { const card = el('article', undefined, 'lgu-official-card'); card.append(el('strong', 'Municipal hall address'), el('p', address)); cards.push(card); }
    const contact = value(lgu.contact);
    if (contact && typeof contact === 'object') {
      const lines = [...(Array.isArray(contact.phones) ? contact.phones.map(item => typeof item === 'string' ? item : item.number) : []), ...(Array.isArray(contact.emails) ? contact.emails : [])].filter(Boolean);
      if (lines.length) { const card = el('article', undefined, 'lgu-official-card'); card.append(el('strong', 'Public contacts')); for (const line of lines) card.append(el('p', line)); cards.push(card); }
    }
    if (cards.length) { const grid = el('div', undefined, 'lgu-official-grid'); grid.append(...cards); target.append(grid); }
    else target.append(el('p', 'No reviewed official website, address, or contact details are available for this LGU yet.', 'lgu-notice'));
    const note = el('p', 'Crawler-derived contact fields remain unavailable until a captured run is reviewed and approved. Better LGU portal links are maintained separately above.', 'lgu-caption'); target.append(note);
  }
  function renderSources(model) {
    const target = byId('sources'); target.replaceChildren();
    const referenced = new Set(model.lgu.source_ids || []);
    for (const row of [...model.statistics, ...model.finances, ...model.projects, ...model.services, ...model.government]) for (const id of row.source_ids || []) referenced.add(id);
    const sources = model.sources.filter(row => referenced.has(row.id) || row.source_id);
    for (const row of sources) {
      const details = el('details'); details.append(el('summary', row.publisher || row.name || row.title || 'Record source'));
      const a = sourceLink(row.url, row.name || row.title || 'Open original source'); if (a) details.append(a);
      if (row.accessed_date) details.append(el('p', `Source accessed: ${row.accessed_date}`));
      const technical = el('details'); technical.append(el('summary', 'Source identifiers and original notes'), el('pre', JSON.stringify(row, null, 2))); details.append(technical); target.append(details);
    }
    if (model.extra?.geography) {
      const details = el('details'); details.append(el('summary', 'Geographic and barangay sources'));
      details.append(el('p', model.extra.geography.attribution || 'See the geographic manifest.'), el('p', model.extra.geography.barangay_note || 'Barangay release is not established.'));
      const a = el('a', 'Geographic source manifest'); a.href = 'data/geography/manifest.json'; details.append(a); target.append(details);
    }
    const technical = el('details'); technical.append(el('summary', 'Registry identifiers and relationship rules'), el('pre', JSON.stringify({ lgu: model.lgu, association_rules: model.extra?.association_rules || 'Generic records use explicit LGU IDs.' }, null, 2))); target.append(technical);
    if (!sources.length) target.prepend(el('p', 'Source references are not yet published.'));
  }
  async function json(url, optional = false) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try { const response = await fetch(url, { signal: controller.signal }); if (!response.ok) throw new Error('Unavailable'); return await response.json(); }
    catch (error) { if (optional) return null; throw error; }
    finally { clearTimeout(timer); }
  }
  async function init() {
    try {
      const [graph, geography] = await Promise.all([json('data/public.json'), json('data/geography/municipalities.geojson', true)]);
      if (!Array.isArray(graph.lgus)) throw new Error('Invalid registry');
      const registry = graph.lgus.filter(published);
      const id = new URLSearchParams(location.search).get('id');
      const lgu = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id || '') ? registry.find(row => row.id === id) : null;
      if (!lgu) { byId('status').replaceChildren(el('p', 'This profile is not available. Choose a published city or municipality.')); const a = el('a', 'Explore LGUs'); a.href = 'lgus.html'; byId('status').append(a); return; }
      const boundary = (geography?.features || []).find(feature => String(feature.properties?.psgc || '') === String(lgu.psgc || ''));
      if (boundary) drawBoundary(boundary, byId('boundary'));
       byId('name').textContent = lgu.name; document.title = `${lgu.name} | Better Pangasinan`;
       byId('intro').textContent = `Discover ${lgu.name}'s communities, population, local government, infrastructure, and public records.`;
       if (betterLguPortals[lgu.psgc]) { const url = betterLguPortals[lgu.psgc]; const portal = document.createElement('a'); portal.className = 'lgu-portal-link'; portal.href = url; portal.target = '_blank'; portal.rel = 'noopener noreferrer'; const emblem = document.createElement('img'); emblem.src = 'assets/portal-emblem-blue.png'; emblem.alt = ''; emblem.width = 20; emblem.height = 20; emblem.loading = 'lazy'; portal.append(emblem, document.createTextNode('Open Better LGU portal')); byId('intro').after(portal); const section = document.getElementById('better-portal'); const nav = host.querySelector('[data-portal-nav]'); if (section) { section.hidden = false; section.querySelector('[data-portal-explore]').textContent = lgu.name; section.querySelector('[data-portal-name]').textContent = `Better ${lgu.name}`; section.querySelector('[data-portal-location]').textContent = `${lgu.name}, Pangasinan`; section.querySelector('[data-portal-description]').textContent = `A separate community-focused website is available for ${lgu.name}. Explore the local portal for more information and resources.`; section.querySelector('[data-portal-link]').href = url; } if (nav) nav.hidden = false; }
      const select = byId('selector'); select.replaceChildren();
      for (const row of registry) select.append(new Option(row.name, row.id, false, row.id === id));
      select.disabled = false;
      select.addEventListener('change', () => { location.href = `lgu.html?id=${encodeURIComponent(select.value)}${location.hash}`; });
      byId('status').hidden = true; host.hidden = false;
      const extra = await json(`data/lgu-profiles/${encodeURIComponent(lgu.id)}.json`, true);
       const model = aggregate(lgu, graph, extra);
       const district = model.extra?.legislative?.district;
       byId('meta').textContent = `Pangasinan · ${district?.name || 'Legislative district not supplied'}`;
       byId('overview-title').textContent = `Where is ${lgu.name}?`;
       const mapLink = el('a', 'Explore city map'); mapLink.href = `municipality-map.html?psgc=${encodeURIComponent(lgu.psgc)}`; mapLink.className = 'btn btn-outline'; byId('header-actions').append(mapLink);
      byId('optional-status').textContent = model.extra ? '' : 'Additional collections are unavailable; the registry and directly linked records are still shown.';
      for (const [label, value, note] of [
        ['Population', number(lgu.population), lgu.population_reference_date ? `Counted ${lgu.population_reference_date}` : 'Reference date not supplied'],
        ['Barangays', model.extra?.barangay_count == null ? 'Not available' : String(model.extra.barangay_count), 'Collected registry; source version applies'],
        ['LGU type', lgu.classification === 'city' ? 'City' : lgu.classification === 'municipality' ? 'Municipality' : 'Not supplied', 'From the published registry'],
         ['Legislative district', district?.name || 'Not available', 'District reference'],
       ]) { const glyph = label === 'Population' ? 'population' : label === 'Barangays' ? 'barangays' : label === 'LGU type' ? 'type' : 'district'; const card = el('div', undefined, 'lgu-kpi'); card.append(icon(glyph, 'lgu-kpi-icon'), el('span', label), el('strong', value), el('small', note)); byId('kpis').append(card); }
      byId('overview').append(el('p', `${lgu.name} / ${lgu.classification || 'classification not supplied'}.`), el('p', lgu.population_reference_date ? `Population reference: ${lgu.population_reference_date}. Administrative listing: ${lgu.psgc_release || 'not supplied'}.` : 'Reference dates are not yet collected.', 'lgu-caption'));
      if (lgu.publication_status === 'approved' && lgu.is_mock === false) {
        const provenance = el('details'); provenance.append(el('summary', 'Published registry context'));
        for (const [label, value] of [['PSGC', lgu.psgc], ['PSGC release', lgu.psgc_release], ['Population reference date', lgu.population_reference_date], ['Review context', lgu.description]]) {
          if (value != null && value !== '') provenance.append(el('p', `${label}: ${value}`));
        }
        provenance.append(evidence(lgu, model)); byId('overview').append(provenance);
      }
      if (lgu.psgc) { const a = el('a', 'Open the full municipality map'); a.href = `municipality-map.html?psgc=${encodeURIComponent(lgu.psgc)}`; const p = el('p'); p.append(a); byId('overview').append(p); }
      json('data/tourism.json', true).then(tourism => {
        const count = Array.isArray(tourism?.attractions) ? tourism.attractions.filter(row => row.lgu_id === lgu.id).length : 0;
        if (!count) return;
        const a = el('a', `Places to visit in ${lgu.name} (${count})`); a.href = `tourism.html?municipality=${encodeURIComponent(lgu.id)}`;
        const p = el('p'); p.append(a); byId('overview').append(p);
      });
      let mapReady = Promise.resolve();
      if (lgu.psgc && window.createMunicipalityMap) mapReady = window.createMunicipalityMap({ container: byId('map'), mode: 'profile', selectedPsgc: lgu.psgc,
        onSelect: row => { if (row?.psgc && row.psgc !== lgu.psgc) location.href = `lgu.html?id=${encodeURIComponent(row.id)}`; } }).ready;
      else byId('map').textContent = 'A linked municipality geometry is not available.';
       renderStatistics(model); renderBarangays(model); renderFinances(model); renderProjects(model); renderGovernment(model); renderOfficial(model); renderSources(model);
       const sectionLinks = [...host.querySelectorAll('[data-local-section-nav] a')];
       const setActiveSection = name => sectionLinks.forEach(anchor => { if (anchor.hash === name) anchor.setAttribute('aria-current', 'location'); else anchor.removeAttribute('aria-current'); });
       function activeSection() { setActiveSection(location.hash || '#overview'); }
       function activeSectionFromScroll() {
         const offset = (document.querySelector('.lgu-section-nav')?.getBoundingClientRect().bottom || 0) + 24;
         let current = host.querySelector('.lgu-section');
         for (const section of host.querySelectorAll('.lgu-section')) { if (section.getBoundingClientRect().top <= offset) current = section; else break; }
         if (current) setActiveSection(`#${current.id}`);
       }
       window.addEventListener('hashchange', activeSection); window.addEventListener('scroll', activeSectionFromScroll, { passive: true }); activeSection();
      Promise.resolve(mapReady).then(() => requestAnimationFrame(() => {
        const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
        if (target && host.contains(target)) target.scrollIntoView({ block: 'start' });
      }));
    } catch { byId('status').hidden = false; byId('status').replaceChildren(el('p', 'This profile could not be loaded. Return to the LGU Explorer or try again.')); host.hidden = true; }
  }
  init();
})();
