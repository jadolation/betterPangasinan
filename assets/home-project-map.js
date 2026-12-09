(() => {
  const target = document.getElementById('home-project-map');
  const status = document.getElementById('home-project-map-status');
  if (!target || !status) return;

  const load = async url => { const response = await fetch(url); if (!response.ok) throw Error('Unavailable project map source.'); return response.json(); };
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const paths = {
    dpwh: '<path d="M4 21V8l8-5 8 5v13M8 21v-6h8v6M7 10h.01M12 10h.01M17 10h.01"/>',
    fmr: '<path d="M5 21 9 3h6l4 18"/><path d="M12 6v3m0 4v3m0 4v2"/>',
    road: '<path d="M5 21 9 3h6l4 18"/><path d="M12 6v3m0 4v3m0 4v2"/>',
    bridge: '<path d="M3 18h18M5 18V9m14 9V9M3 9c3 0 4 4 9 4s6-4 9-4M8 18v-4m8 4v-4"/>',
    hfep: '<path d="M12 21s7-5.8 7-11a7 7 0 0 0-14 0c0 5.2 7 11 7 11Z"/><path d="M12 7v6M9 10h6"/>',
    nia: '<path d="M12 3s6 6.2 6 11a6 6 0 0 1-12 0c0-4.8 6-11 6-11Z"/><path d="M9 16c1.2 1.5 2.8 2 5 1.5"/>',
    other: '<path d="M4 6h16v14H4zM7 6V4h10v2M8 11h8M8 15h5"/>'
  };
  const iconName = (dataset, title = '') => { const name = String(title).toLowerCase(); if (name.includes('bridge')) return 'bridge'; if (name.includes('road') || dataset === 'fmr') return 'road'; return paths[dataset] ? dataset : 'other'; };
  const friendlyType = dataset => ({ dpwh: 'DPWH infrastructure', fmr: 'Farm-to-market road', road: 'Road project', bridge: 'Bridge project', hfep: 'Health facility', nia: 'Irrigation project' }[dataset] || 'Published project');
  const friendlyStatus = status => ({ suspicious: 'Needs location review', needs_review: 'Needs location review', published: 'Published location' }[status] || 'Published record');
  const money = value => Number.isFinite(value) ? `PHP ${new Intl.NumberFormat('en-US').format(value)}` : 'Amount not supplied';

  async function init() {
    const [summary, collection, boundaries, projects] = await Promise.all([
      load('data/project-locations/review-summary.json'),
      load('data/project-locations/projects.geojson'),
      load('data/geography/municipalities.geojson').catch(() => null),
      load('data/national-budget/2027/projects.json').catch(() => [])
    ]);
    const projectIndex = new Map(projects.map(project => [project.id, project]));
    const map = L.map(target, { scrollWheelZoom: false, attributionControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 18 }).addTo(map);
    const bounds = [];
    if (boundaries) L.geoJSON(boundaries, { style: { color: '#01407f', weight: 1.5, opacity: .85, fillColor: '#01407f', fillOpacity: .05 } }).addTo(map);
    const points = L.layerGroup().addTo(map);
    for (const feature of collection.features || []) {
      if (feature.geometry?.type !== 'Point') continue;
      const properties = feature.properties || {};
      if (properties.geographic_position && properties.geographic_position !== 'inside_province') continue;
      const [longitude, latitude] = feature.geometry.coordinates || [];
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      bounds.push([latitude, longitude]);
       const projectId = String(properties.project_id || '');
       const project = projectIndex.get(projectId);
       const type = iconName(properties.dataset || project?.dataset, project?.title);
       const status = properties.status || project?.display_status;
       const warning = ['suspicious', 'needs_review'].includes(status);
       const marker = L.marker([latitude, longitude], { icon: L.divIcon({ className: 'pl-map-icon', html: `<span class="pl-map-symbol pl-map-symbol--${type}${warning ? ' pl-map-symbol--warning' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true">${paths[type]}</svg></span>`, iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(points);
      const amount = project?.upstream?.nep_php ?? project?.upstream?.house_php;
      const title = project?.title || 'Published project location';
      const location = project?.lgu_associations?.map(item => item.name || item).filter(Boolean).join(', ') || 'Pangasinan';
       marker.bindPopup(`<div class="home-map-popup-card"><span class="home-map-popup-kicker">${escape(friendlyType(type))}</span><strong>${escape(title)}</strong><span class="home-map-popup-status${warning ? ' home-map-popup-status--warning' : ''}">${escape(friendlyStatus(status))}</span><span class="home-map-popup-meta">Location: ${escape(location)}</span><span class="home-map-popup-meta">Published amount: ${escape(money(amount))}</span><span class="home-map-popup-coords">Coordinates: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}</span><a class="home-map-popup-action" href="map.html?project=${encodeURIComponent(projectId)}">Inspect project details</a></div>`, { className: 'home-map-popup', maxWidth: 320 });
    }
    if (bounds.length) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 9 }); else map.setView([16.05, 120.35], 9);
    status.textContent = `${bounds.length} mapped project endpoints in Pangasinan. Select a point for details or open the full map for filters and evidence.`;
  }

  init().catch(error => { status.textContent = `Project map unavailable: ${error.message}`; });
})();
