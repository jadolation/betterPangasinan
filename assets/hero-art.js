(() => {
  'use strict';
  const heroes = [...document.querySelectorAll('.hero')];
  if (!heroes.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const artwork = ['hero-boats.png', 'capitol-building.png', 'portal-emblem.png'];
  const placement = [
    { position: 'right bottom 18px', size: 'contain' },
    { position: 'calc(100% + 70px) bottom', size: 'auto 95%' },
    { position: 'right center', size: 'auto 78%' }
  ];
  artwork.slice(1).forEach(source => { const image = new Image(); image.src = `assets/${source}`; });
  let index = 0;
  window.setInterval(() => {
    index = (index + 1) % artwork.length;
    heroes.forEach(hero => {
      hero.classList.add('hero-art-fading');
      window.setTimeout(() => {
        hero.style.setProperty('--hero-art-image', `url("${artwork[index]}")`);
        hero.style.setProperty('--hero-art-position', placement[index].position);
        const mobile = window.matchMedia('(max-width: 720px)').matches;
        const mobileBoat = index === 0 && mobile;
        const mobileCapitol = index === 1 && mobile;
        const mobileEmblem = index === 2 && mobile;
        hero.style.setProperty('--hero-art-size', mobileBoat ? 'auto 105%' : mobileCapitol ? 'cover' : mobileEmblem ? 'auto 68%' : placement[index].size);
        hero.style.setProperty('--hero-art-position', mobileBoat ? 'center bottom 8px' : mobileCapitol ? 'center bottom' : mobileEmblem ? 'center center' : placement[index].position);
        hero.classList.toggle('hero-art-salt', index === 2);
        hero.classList.toggle('hero-art-capitol', index === 1);
        hero.classList.remove('hero-art-fading');
      }, 300);
    });
  }, 5000);
})();
