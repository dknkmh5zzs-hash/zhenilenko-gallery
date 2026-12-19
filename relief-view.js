import { galleryStudioFinal, installLighting } from '/gallery-light.js?v=dimseven1';
function addScreenControl(slot, panel) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'screen-toggle';
  let expanded = false;
  let pending = false;
  let scrollY = 0;

  function paint() {
    const label = expanded ? 'Свернуть просмотр' : 'Развернуть на весь экран';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-expanded', String(expanded));
    const path = expanded ? 'M20 4l-6 6m0-5v5h5M4 20l6-6m0 5v-5H5' : 'M14 10l6-6m-5 0h5v5M10 14l-6 6m5 0H4v-5';
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="' + path + '"/></svg>';
  }
  function restore() {
    if (!expanded) return;
    expanded = false;
    if (panel.matches(':modal')) {
      panel.close();
      panel.show();
    }
    document.documentElement.classList.remove('relief-expanded');
    window.scrollTo({top:scrollY,behavior:'instant'});
    paint();
    button.focus({preventScroll:true});
  }
  async function collapse() {
    if (document.fullscreenElement === slot) await document.exitFullscreen();
    restore();
  }
  button.addEventListener('click', async () => {
    if (pending) return;
    if (expanded) { await collapse(); return; }
    pending = true;
    scrollY = window.scrollY;
    expanded = true;
    document.documentElement.classList.add('relief-expanded');
    paint();
    try {
      if (!slot.requestFullscreen || !document.fullscreenEnabled) throw new Error();
      await slot.requestFullscreen();
    } catch {
      panel.close();
      panel.showModal();
      button.focus({preventScroll:true});
    } finally { pending = false; }
  });
  panel.addEventListener('cancel', event => { event.preventDefault(); restore(); });
  function onFullscreenChange() {
    if (!document.fullscreenElement && !panel.matches(':modal')) restore();
  }
  function onKeydown(event) {
    if (event.key === 'Escape' && expanded) { event.preventDefault(); collapse(); }
  }
  paint();
  panel.append(button);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('keydown', onKeydown);
  return () => {
    collapse();
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('keydown', onKeydown);
  };
}

// Alpha bounds of each poster and depths of the relief's silhouette edges
// (left, right, bottom, top), relative to the centre of its 3D bounding box.
const posterFraming = {
  '/assets/reliefs/017.glb': [1071, 955, 22, 22, 1049, 933, 0.03244, 0.0165, -0.04628, -0.01134],
  '/assets/reliefs/016.glb': [1159, 947, 22, 22, 1137, 925, -0.03204, -0.03287, -0.04103, -0.01654],
  '/assets/reliefs/015.glb': [1183, 827, 22, 22, 1161, 805, 0.011, -0.02312, -0.02082, 0.01768],
  '/assets/reliefs/014.glb': [1120, 1616, 20, 20, 1100, 1596, -0.03745, -0.03355, 0.00688, -0.01772],
  '/assets/reliefs/013.glb': [1267, 1555, 22, 22, 1245, 1533, -0.00917, -0.0095, 0.02799, 0.01586],
  '/assets/reliefs/012.glb': [1399, 1539, 22, 22, 1377, 1517, -0.05411, -0.02844, -0.05189, -0.03376],
  '/assets/reliefs/002.glb': [814,1438,7,6,808,1431, .015,-.023,.004,-.007],
  '/assets/reliefs/003.glb': [443,1471,7,7,437,1464, -.003,.019,.012,.008],
  '/assets/reliefs/portrait.glb': [1456,1145,7,6,1450,1138, -.045,-.036,-.022,-.031],
  '/assets/reliefs/005.glb': [895, 1033, 4, 4, 891, 1029, 0.03164, -0.00744, 0.0046, 0.01191],
  '/assets/reliefs/006.glb': [423, 1115, 4, 4, 419, 1111, -0.02362, -0.02754, -0.01062, -0.02487],
  '/assets/reliefs/007.glb': [660, 1274, 4, 4, 656, 1270, -0.02584, -0.03552, -0.04213, -0.03149],
  '/assets/reliefs/008.glb': [643, 1325, 4, 4, 639, 1321, -0.02413, -0.02097, -0.02376, -0.00832],
  '/assets/reliefs/009.glb': [608, 1166, 4, 4, 604, 1162, 0.00895, -0.01878, -0.02995, -0.00514],
  '/assets/reliefs/010.glb': [1049, 890, 4, 4, 1045, 886, 0.01574, -0.03734, -0.02722, -0.01742],
  '/assets/reliefs/011.glb': [941, 854, 4, 4, 937, 850, -0.00242, -0.02809, -0.0223, -0.00044]
};

const isOriginalScan = model => /\/0(?:0[5-9]|1[0-7])\.glb$/.test(model);

function frameLikePoster(viewer, model) {
  const profile = posterFraming[model];
  if (!profile) return;
  const [width,height,left,top,right,bottom,zLeft,zRight,zBottom,zTop] = profile;
  const w = viewer.clientWidth, h = viewer.clientHeight;
  if (!w || !h) return;
  const fit = Math.min(w / width, h / height);
  const halfFov = viewer.getFieldOfView() * Math.PI / 360;
  const focal = h / (2 * Math.tan(halfFov));
  const size = viewer.getDimensions();
  const center = viewer.getBoundingBoxCenter();
  const targetHeight = (bottom - top) * fit;
  const radius = Math.max(focal * size.y / targetHeight + (zTop + zBottom) / 2,
    focal * size.x / (isOriginalScan(model) ? (right - left) * fit : w * .985) + (zLeft + zRight) / 2);
  const offsetX = (left + right - width) * fit / 2;
  const offsetY = (height - bottom - top) * fit / 2;
  const x = center.x + size.x * (zRight-zLeft) / (4*radius) - offsetX * radius / focal;
  const y = center.y + size.y * (zTop-zBottom) / (4*radius) - offsetY * radius / focal;
  viewer.cameraTarget = x + 'm ' + y + 'm ' + center.z + 'm';
  viewer.cameraOrbit = '0deg 90deg ' + radius + 'm';
  viewer.jumpCameraToGoal();
}

let closeActiveRelief;
async function openRelief(slot) {
  if (slot.dataset.busy) return;
  closeActiveRelief?.();
  slot.dataset.busy = 'true';
  const poster = slot.querySelector('.relief-poster');
  const status = slot.querySelector('[role=status]');
  status.textContent = 'Загрузка 3D…';
  const viewer = document.createElement('model-viewer');
  const panel = document.createElement('dialog');
  panel.className = 'relief-panel';
  panel.setAttribute('aria-label', poster.querySelector('img').alt);
  panel.open = true;
  let removeControl, timer;
  let closed = false;
  function close(message = '') {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    if (closeActiveRelief === close) closeActiveRelief = undefined;
    removeControl?.();
    viewer.removeAttribute('src');
    panel.remove();
    viewer.remove();
    poster.hidden = false;
    status.textContent = message;
    delete slot.dataset.busy;
  }
  function fallback() {
    if (/\/01[2-7]\.glb$/.test(slot.dataset.model)) slot.dataset.retry = String(Number(slot.dataset.retry || 0) + 1);
    close('Не удалось открыть 3D. Фото доступно; нажмите, чтобы повторить.');
  }
  closeActiveRelief = close;
  timer = setTimeout(fallback, 55000);
  try {
    await import('/assets/viewer.js');
    if (closed) return;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      close('В этом браузере нет поддержки 3D. Доступна фотография.');
      return;
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    viewer.setAttribute('alt', poster.querySelector('img').alt);
    for (const key of ['camera-controls','ar']) viewer.setAttribute(key,'');
    viewer.setAttribute('ar-placement','wall');
    viewer.setAttribute('ar-modes','webxr scene-viewer quick-look');
    const version = isOriginalScan(slot.dataset.model) ? '?v=original1' : '';
    viewer.setAttribute('ios-src',slot.dataset.model.replace(/\.glb$/, '.usdz') + version);
    viewer.setAttribute('environment-image','/works/002/studio-light.hdr');
    viewer.orbitSensitivity = 0.7;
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
      if (closed) return;
      clearTimeout(timer);
      viewer.classList.add('ready');
      poster.hidden = true;
      status.textContent = '';
      try {
        for (const material of viewer.model?.materials ?? []) {
          material.pbrMetallicRoughness.setMetallicFactor(galleryStudioFinal.metal / 100);
          material.pbrMetallicRoughness.setRoughnessFactor(1);
        }
      } catch (error) { console.warn('Relief materials:', error); }
      try { frameLikePoster(viewer, slot.dataset.model); }
      catch (error) { console.warn('Relief framing:', error); }
      try { installLighting(viewer, isOriginalScan(slot.dataset.model) ? 80 : galleryStudioFinal.brightness); }
      catch (error) { console.warn('Relief lighting controls:', error); }
      if (!slot.hasAttribute('data-open')) viewer.focus({preventScroll:true});
    },{once:true});
    panel.append(viewer);
    slot.append(panel);
    removeControl = addScreenControl(slot, panel);
    viewer.src = slot.dataset.model + version + (slot.dataset.retry ? '&retry=' + slot.dataset.retry : '');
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
