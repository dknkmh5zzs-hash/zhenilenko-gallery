// Exact calibration copied from the chair panel. The preceding screenshot preset is in 62ca569.
const chairMetal72 = Object.freeze({ direction:-6, brightness:95, gloss:58, metal:72, warmth:-41, detail:100 });

export function installMetalTuning() {
  const slot = document.querySelector('.relief-slot');
  function attach() {
    const panel = slot.querySelector('.study-light');
    const viewer = slot.querySelector('model-viewer.ready');
    if (!panel || !viewer) return false;
    const [direction, brightness, gloss] = panel.querySelectorAll('input');
    const reset = panel.querySelector('button');
    const label = document.createElement('label');
    label.innerHTML = '<span>Металлизация <output></output></span><input type="range" min="0" max="100" aria-label="Металлизация">';
    reset.before(label);
    const metal = label.querySelector('input');
    const output = label.querySelector('output');
    metal.oninput = () => {
      for (const material of viewer.model.materials) {
        material.pbrMetallicRoughness.setMetallicFactor(Number(metal.value) / 100);
      }
      output.value = metal.value + '%';
      metal.setAttribute('aria-valuetext', output.value);
    };
    const warmth = extraRange('Теплота света');
    const detail = extraRange('Резкость');
    brightness.max = '145';
    detail.max = '150';
    function extraRange(name) {
      const label = document.createElement('label');
      label.textContent = name;
      const input = document.createElement('input');
      input.type = 'range'; input.min = '-100'; input.max = '100';
      input.setAttribute('aria-label', name);
      label.append(input); reset.before(label);
      return input;
    }
    panel.style.maxHeight = 'calc(100% - 64px)';
    panel.style.overflowY = 'auto';
    const warmthUniform = {value:0}, detailUniform = {value:0.1};
    let scene;
    viewer.registerEffectComposer({setRenderer(){},setMainCamera(){},setMainScene(s){scene=s;}});
    viewer.unregisterEffectComposer();
    const materials = new Set();
    scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.map) materials.add(m); });
    for (const m of materials) {
      const original = m.onBeforeCompile;
      m.onBeforeCompile = function(shader, renderer) {
        original.call(this,shader,renderer);
        shader.uniforms.tuningWarmth = warmthUniform;
        shader.uniforms.tuningDetail = detailUniform;
        shader.fragmentShader = `uniform float tuningDetail;
uniform float tuningWarmth;
vec3 tintLight(vec3 light) {
  vec3 tinted = light * exp2(tuningWarmth * vec3(0.55,0.,-0.55));
  vec3 weights = vec3(0.2126,0.7152,0.0722);
  return tinted * (dot(light,weights) / max(dot(tinted,weights),0.0000001));
}
` + shader.fragmentShader.replace('float strength = 0.10', 'float strength = tuningDetail')
          .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#ifdef USE_ENVMAP
  if (tuningWarmth != 0.) {
    iblIrradiance = tintLight(iblIrradiance);
    radiance = tintLight(radiance);
  }
#endif`);
      };
      m.needsUpdate = true;
    }
    warmth.oninput = () => { warmthUniform.value = Number(warmth.value)/100; scene.queueRender(); };
    detail.oninput = () => { detailUniform.value = 0.1 + 0.009 * Number(detail.value); scene.queueRender(); };
    const all = [direction,brightness,gloss,metal,warmth,detail];
    for (const input of all.filter(i=>i!==metal)) {
      const label = input.parentElement;
      const title = document.createElement('span');
      const number = document.createElement('output');
      title.append(input.getAttribute('aria-label')+' ', number);
      label.replaceChildren(title,input);
      const update = () => {number.value=input.value;};
      input.addEventListener('input',update);
    }
    function restore() {
      for (const [input,value] of [[direction,chairMetal74.direction],[brightness,chairMetal74.brightness],[gloss,chairMetal74.gloss],[metal,chairMetal74.metal],[warmth,chairMetal72.warmth],[detail,chairMetal72.detail]]) {
        input.value = String(value);
        input.dispatchEvent(new Event('input'));
      }
    }
    // The direction also changes during the three-finger gesture.
    slot.addEventListener('pointermove', () => queueMicrotask(() => {
      direction.parentElement.querySelector('output').value = direction.value;
    }), true);
    if (navigator.clipboard?.writeText) {
      const copy = document.createElement('button');
      copy.type = 'button'; copy.textContent = 'Скопировать настройки';
      reset.after(copy);
      copy.onclick = async () => {
        const text = all.map(i => i.getAttribute('aria-label') + ' ' + i.value).join(', ');
        try { await navigator.clipboard.writeText(text); copy.textContent = 'Скопировано'; }
        catch { copy.textContent = 'Копирование недоступно'; }
        setTimeout(() => {copy.textContent = 'Скопировать настройки';}, 1800);
      };
    }
    reset.addEventListener('click', restore);
    restore();
    return true;
  }
  if (!attach()) {
    const observer = new MutationObserver(() => {
      if (attach()) observer.disconnect();
    });
    observer.observe(slot, { childList:true, subtree:true, attributes:true, attributeFilter:['class'] });
  }
}
