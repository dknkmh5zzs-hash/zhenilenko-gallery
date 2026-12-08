export const galleryStudioFinal = Object.freeze({direction:2, brightness:140, gloss:45, metal:61, warmth:-62, detail:150});
export function installLighting(viewer) {
  if (viewer.dataset.lightStudy) return;
  viewer.dataset.lightStudy = 'true';
  let scene;
  viewer.registerEffectComposer({
    setRenderer() {}, setMainCamera() {}, setMainScene(value) { scene = value; }
  });
  viewer.unregisterEffectComposer();
  const materials = new Set();
  scene.traverse(object => {
    if (!object.isMesh) return;
    for (const material of [].concat(object.material || [])) {
      if (material.map && material.isMeshStandardMaterial) materials.add(material);
    }
  });
  const reflection = {value:1};
  for (const material of materials) {
    const original = material.onBeforeCompile;
    material.onBeforeCompile = function(shader, renderer) {
      original.call(this, shader, renderer);
      {
        shader.uniforms.studioReflection = reflection;
        shader.fragmentShader = 'uniform float studioReflection;\n' + shader.fragmentShader.replace(
          '#include <lights_fragment_end>', `#include <lights_fragment_end>
          reflectedLight.directSpecular *= studioReflection;
          reflectedLight.indirectSpecular *= studioReflection;`);
      }
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 texel = 1.0 / vec2(textureSize(map, 0));
        vec3 nearMean = 0.25 * (texture2D(map, vMapUv + vec2(texel.x, 0.)).rgb
          + texture2D(map, vMapUv - vec2(texel.x, 0.)).rgb
          + texture2D(map, vMapUv + vec2(0., texel.y)).rgb
          + texture2D(map, vMapUv - vec2(0., texel.y)).rgb);
        vec3 detail = sampledDiffuseColor.rgb - nearMean;
        float strength = 0.10 * (1.0 - smoothstep(0.06, 0.20, length(detail)));
        diffuseColor.rgb *= max(sampledDiffuseColor.rgb + strength * detail, vec3(0.0)) / max(sampledDiffuseColor.rgb, vec3(0.000001));
        float lightness = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float high = max(lightness - 0.22, 0.0);
        float mapped = min(lightness, 0.22) + high / (1.0 + 2.8 * high);
        diffuseColor.rgb *= mapped / max(lightness, 0.000001);`);
        shader.uniforms.tuningWarmth = {value:galleryStudioFinal.warmth / 100};
        shader.uniforms.tuningDetail = {value:0.1 + 0.009 * galleryStudioFinal.detail};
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
    material.needsUpdate = true;
  }
  const panel = viewer.parentElement;
  const controls = document.createElement('details');
  controls.className = 'study-light';
  controls.innerHTML = '<summary>Свет</summary><label>Направление света <input type="range" min="-100" max="100" value="0" aria-label="Направление света"></label><label>Яркость <input type="range" min="70" max="130" value="100" aria-label="Яркость"></label><label>Глянцевость <input type="range" min="0" max="100" value="0" aria-label="Глянцевость"></label><button type="button">Сбросить</button>';
  panel.append(controls);
  const [range, brightness, gloss] = controls.querySelectorAll('input');
  brightness.min = '-40'; brightness.max = '40';
  function setGloss(value) {
    gloss.value = String(value);
    const centered = (value - 50) / 50;
    const calibrated = galleryStudioFinal.gloss + centered * (centered < 0 ? galleryStudioFinal.gloss : 100 - galleryStudioFinal.gloss);
    const t = (calibrated - 50) / 50;
    const roughness = 1 - Math.max(t, 0) * 0.75;
    reflection.value = 1 + Math.min(t, 0);
    for (const material of materials) material.roughness = roughness;
    scene.queueRender();
  }
  gloss.oninput = () => setGloss(Number(gloss.value));
  const initialExposure = viewer.exposure;
  brightness.oninput = () => { viewer.exposure = initialExposure * (galleryStudioFinal.brightness + Number(brightness.value)) / 100; };
  const defaultDirection = 0;
  const offset = Math.PI / 2;
  const initial = scene.environmentRotation.y + offset;
  const explicit = [...materials].filter(m => m.envMap).map(m => [m, m.envMapRotation.y + offset]);
  function setLight(value) {
    range.value = String(Math.round(Math.max(-100, Math.min(100, value))));
    const radians = (Number(range.value) + 24 + galleryStudioFinal.direction) * Math.PI / 100;
    scene.environmentRotation.y = initial + radians;
    for (const [material, start] of explicit) material.envMapRotation.y = start + radians;
    scene.queueRender();
  }
  function resetPanel() {
    setLight(defaultDirection);
    setGloss(50);
    brightness.value = '0';
    brightness.oninput();
  }
  controls.querySelector('button').onclick = resetPanel;
  range.oninput = () => setLight(Number(range.value));
  const touches = new Map();
  let lighting = false, startX, startValue, orbit, target, fov;
  const center = () => [...touches.values()].reduce((sum,t) => sum+t.x,0) / touches.size;
  function handle(event) {
    if (!event.isTrusted || event.pointerType !== 'touch') return;
    if (event.type === 'pointerdown') {
      if (!touches.size) {
        orbit = viewer.getCameraOrbit(); target = viewer.getCameraTarget(); fov = viewer.getFieldOfView();
      }
      touches.set(event.pointerId, {x:event.clientX, target:event.composedPath()[0]});
      if (touches.size === 3 && !lighting) {
        lighting = true;
        for (const [pointerId,t] of touches) {
          t.target.dispatchEvent(new PointerEvent('pointercancel',{pointerId,pointerType:'touch',bubbles:true,composed:true}));
        }
        viewer.cameraControls = false;
        viewer.cameraOrbit = orbit.toString();
        viewer.cameraTarget = target.toString();
        viewer.fieldOfView = fov + 'deg';
        viewer.jumpCameraToGoal();
        startX = center(); startValue = Number(range.value);
      }
    } else if (event.type === 'pointermove') {
      const touch = touches.get(event.pointerId);
      if (touch) touch.x = event.clientX;
      if (lighting && touches.size === 3) setLight(startValue + 180*(center()-startX)/viewer.clientWidth);
    }
    const consume = lighting;
    if (event.type === 'pointerup' || event.type === 'pointercancel') {
      touches.delete(event.pointerId);
      if (!touches.size && lighting) { lighting = false; viewer.cameraControls = true; }
    }
    if (consume) { event.preventDefault(); event.stopImmediatePropagation(); }
  }
  for (const type of ['pointerdown','pointermove','pointerup','pointercancel']) {
    viewer.addEventListener(type,handle,{capture:true,passive:false});
  }
  resetPanel();
}