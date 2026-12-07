const viewer = document.querySelector('model-viewer');
const statusLine = document.querySelector('#status');
const picture = document.querySelector('#view');
const controls = document.querySelector('#angles');
let angle = 0;
function turn(step) {
  angle = (angle + step + 36) % 36;
  picture.src = '/assets/views/' + String(angle).padStart(2, '0') + '.webp';
}
controls.addEventListener('click', event => {
  if (event.target.hasAttribute('value')) turn(Number(event.target.value));
});
let start = null;
picture.onpointerdown = event => { start = event.clientX; picture.setPointerCapture(event.pointerId); };
picture.onpointermove = event => {
  if (start === null || Math.abs(event.clientX - start) < 12) return;
  turn(Math.sign(event.clientX - start));
  start = event.clientX;
};
picture.onpointerup = picture.onpointercancel = () => { start = null; };
const loadButton = document.querySelector('#load-model');
loadButton.addEventListener('click', async () => {
  if (!document.createElement('canvas').getContext('webgl2')) {
    statusLine.textContent = 'В этом браузере доступен обзор по ракурсам. Используйте кнопки поворота.';
    loadButton.hidden = true;
    return;
  }
  loadButton.disabled = true;
  statusLine.textContent = 'Загрузка 3D-модели…';
  const failed = () => {
    loadButton.hidden = true;
    statusLine.textContent = 'Доступен обзор по ракурсам. Можно также открыть исходный просмотр.';
  };
  viewer.addEventListener('error', failed, {once:true});
  viewer.addEventListener('load', () => {
    picture.hidden = controls.hidden = true;
    statusLine.textContent = 'Вращайте скульптуру мышью, пальцем или клавишами со стрелками.';
  }, {once:true});
  try {
    await import('/assets/viewer.js');
    viewer.setAttribute('src', '/assets/model.glb');
  } catch { failed(); }
});

const arLink = document.querySelector('#space');
const fallback = 'https://dknkmh5zzs-hash.github.io/sculpt-ar/zhenelenko/';
if (arLink.relList.supports('ar')) {
  arLink.rel = 'ar';
  arLink.href = '/assets/model.usdz';
} else if (/Android/i.test(navigator.userAgent)) {
  // Scene Viewer fetches the GLB outside the signed-in browser session.
  const model = location.hostname === 'oleg-zhenilenko-gallery.latterjuice.chatgpt.site'
    ? fallback + 'model.glb' : new URL('/assets/model.glb', location.href).href;
  arLink.href = 'intent://arvr.google.com/scene-viewer/1.0?file=' + encodeURIComponent(model)
    + '&mode=ar_preferred#Intent;scheme=https;package=com.google.android.googlequicksearchbox;'
    + 'action=android.intent.action.VIEW;S.browser_fallback_url=' + encodeURIComponent(fallback) + ';end;';
} else {
  arLink.addEventListener('click', event => {
    event.preventDefault();
    statusLine.textContent = 'Для просмотра в пространстве откройте галерею в Safari на iPhone или на Android с поддержкой AR. Здесь доступно вращение скульптуры.';
  });
}
