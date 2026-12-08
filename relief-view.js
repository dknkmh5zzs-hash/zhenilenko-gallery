async function openRelief(slot) {
  if (slot.dataset.busy) return;
  slot.dataset.busy = 'true';
  const poster = slot.querySelector('.relief-poster');
  const status = slot.querySelector('[role=status]');
  status.textContent = 'Загрузка 3D…';
  const viewer = document.createElement('model-viewer');
  function fallback() {
    viewer.remove();
    poster.hidden = false;
    status.textContent = 'Доступна фотография. Повторить загрузку можно нажатием.';
    delete slot.dataset.busy;
  }
  try {
    await import('/assets/viewer.js');
    viewer.setAttribute('alt', poster.querySelector('img').alt);
    for (const key of ['camera-controls','ar']) viewer.setAttribute(key,'');
    viewer.setAttribute('ar-placement','wall');
    viewer.setAttribute('ar-modes','webxr scene-viewer quick-look');
    viewer.setAttribute('ios-src',slot.dataset.model.replace(/\.glb$/, '.usdz'));
    viewer.setAttribute('environment-image','neutral');
    viewer.orbitSensitivity = 0.7;
    if (slot.dataset.model === '/assets/reliefs/portrait.glb') viewer.exposure = 0.8;
    viewer.setAttribute('touch-action','pan-y');
    viewer.setAttribute('interaction-prompt','none');
    viewer.setAttribute('camera-orbit','0deg 90deg 100%');
    viewer.setAttribute('loading','eager');
    const button = document.createElement('button');
    button.slot = 'ar-button';
    button.textContent = 'Посмотреть на стене';
    button.title = 'Масштаб можно изменить';
    viewer.append(button);
    viewer.addEventListener('error',fallback,{once:true});
    viewer.addEventListener('load', () => {
      for (const material of viewer.model.materials) {
        material.pbrMetallicRoughness.setMetallicFactor(0);
        material.pbrMetallicRoughness.setRoughnessFactor(1);
      }
      viewer.classList.add('ready');
      poster.hidden = true;
      status.textContent = '';
      if (!slot.hasAttribute('data-open')) viewer.focus({preventScroll:true});
    },{once:true});
    slot.append(viewer);
    viewer.src = slot.dataset.model;
  } catch { fallback(); }
}
for (const slot of document.querySelectorAll('.relief-slot')) {
  slot.querySelector('a').addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openRelief(slot);
  });
  if (slot.hasAttribute('data-open')) openRelief(slot);
}
