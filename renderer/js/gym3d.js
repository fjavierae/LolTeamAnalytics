// Personajes en 3D para los minijuegos. Los modelos (.glb) son archivos locales de la carpeta «personajes»: no van en el
// repositorio ni en el instalador. La cámara es ortográfica e inclinada de forma que un punto del suelo cae exactamente
// en el mismo píxel que en el lienzo 2D, así la lógica y el ratón no cambian.
import { W, H } from './gymsim.js';

const TILT = (56 * Math.PI) / 180;
export const SIN = Math.sin(TILT), COS = Math.cos(TILT);
export const HEIGHT = 150; // alto con el que se dibuja cualquier personaje, en unidades del juego

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// archivo de cada campeón: el nombre del .glb puede ser el id, el nombre en inglés o el nombre en castellano
export function matchModels(files, champs) {
  const out = {};
  for (const f of files) {
    const n = norm(f.replace(/\.glb$/i, ''));
    const c = Object.values(champs).find((x) => [x.id, x.nameEn, x.name].some((v) => norm(v) === n));
    if (c) out[c.key] = f;
  }
  return out;
}

// súbditos, torres, Barón y Heraldo, por el nombre del archivo
export function matchElements(files) {
  const f = (re) => files.find((x) => re.test(x)) || null;
  const side = (s) => ({ melee: f(new RegExp(`^melee.*${s}`, 'i')), caster: f(new RegExp(`^(ranged|caster).*${s}`, 'i')), siege: f(new RegExp(`^(siege|cannon).*${s}`, 'i')) });
  const turrets = files.filter((x) => /turret|torre/i.test(x)).sort();
  return { order: side('order'), chaos: side('chaos'), turret: turrets[0] || null, baron: f(/baron/i), herald: f(/herald|heraldo/i) };
}

// los nombres de las animaciones cambian de un campeón a otro: se buscan de la más típica a la más genérica
const PREF = {
  idle: [/^idle1(_base)?$/i, /^idle_?base$/i, /^idle_loop$/i, /idle1/i, /^idle(_in)?$/i, /idle/i],
  run: [/^run(_?base|\.anm)?$/i, /^run\d?$/i, /^run/i, /run/i],
  attack: [/^attack1(_0)?$/i, /^spell1_attack1$/i, /^attack1/i, /attack/i],
  death: [/^death$/i, /death/i],
};
const TRANSITION = /_to_?|towalk|torun|toidle|wndup|_in\d?$/i;
export function pickClip(names, kind) {
  for (const re of PREF[kind]) {
    const hit = names.find((n) => re.test(n) && !TRANSITION.test(n)) || (kind === 'idle' ? null : names.find((n) => re.test(n)));
    if (hit) return hit;
  }
  return names[0] || null;
}

const cache = new Map(); // archivo -> promesa del glTF ya leído
function loadModel(file) {
  if (!cache.has(file)) {
    const p = window.api.modelGet(file).then((bytes) => new Promise((resolve, reject) => {
      if (!bytes) { reject(new Error(`no se puede leer ${file}`)); return; }
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      new window.LTA3.GLTFLoader().parse(buf, '', resolve, reject);
    }));
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return cache.get(file);
}

export function createStage(canvas) {
  const { THREE, cloneSkinned } = window.LTA3;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1220');
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 8000);
  cam.position.set(0, 3000 * SIN, 3000 * COS); cam.lookAt(0, 0, 0);
  const grid = new THREE.GridHelper(4000, 40, '#1b2a44', '#15213a'); scene.add(grid);
  const actors = new Map();
  let dead = false;
  const place = (o, x, y) => o.position.set(x - W / 2, 0, (y - H / 2) / SIN);

  function build(gltf, height) {
    const model = cloneSkinned(gltf.scene);
    // las texturas de LoL ya llevan la luz pintada: se muestran sin iluminación, como en el juego
    model.traverse((m) => {
      if (!m.isMesh) return;
      m.frustumCulled = false;
      const flat = (mat) => new THREE.MeshBasicMaterial({ map: mat.map || null, color: mat.map ? '#ffffff' : '#8a93a8', alphaTest: 0.35, side: THREE.DoubleSide });
      m.material = Array.isArray(m.material) ? m.material.map(flat) : flat(m.material);
    });
    const names = gltf.animations.map((a) => a.name), mixer = new THREE.AnimationMixer(model), act = {};
    for (const k of Object.keys(PREF)) { const clip = gltf.animations.find((a) => a.name === pickClip(names, k)); if (clip) act[k] = mixer.clipAction(clip); }
    if (act.idle) act.idle.play();
    mixer.update(0); model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model), h = box.max.y - box.min.y;
    const k = h > 0 && Number.isFinite(h) ? height / h : 1;
    model.scale.multiplyScalar(k); model.position.y = -box.min.y * k;
    const group = new THREE.Group(); group.add(model); scene.add(group);
    return { group, mixer, act, cur: 'idle', angle: 0 };
  }

  return {
    // list: [{ key, file, x, y, fx, fy, h (alto), state: 'idle'|'run'|'attack', dur }]
    sync(list, dt) {
      if (dead) return;
      const seen = new Set();
      for (const d of list) {
        seen.add(d.key);
        let a = actors.get(d.key);
        if (!a) {
          a = { loading: true }; actors.set(d.key, a);
          loadModel(d.file).then((g) => { if (!dead && actors.get(d.key) === a) Object.assign(a, build(g, d.h || HEIGHT), { loading: false }); }).catch((e) => { a.failed = true; console.warn('modelo', d.file, e.message); });
        }
        if (a.loading) continue;
        place(a.group, d.x, d.y);
        if (d.fx != null && (d.fx !== d.x || d.fy !== d.y)) a.angle = Math.atan2(d.fx - d.x, (d.fy - d.y) / SIN);
        a.group.rotation.y = a.angle;
        const next = a.act[d.state] ? d.state : 'idle';
        if (next !== a.cur && a.act[next]) {
          const to = a.act[next], from = a.act[a.cur];
          to.reset();
          if (next === 'attack') { to.setLoop(THREE.LoopOnce, 1); to.clampWhenFinished = true; to.timeScale = d.dur ? to.getClip().duration / d.dur : 1; }
          to.play(); if (from) from.crossFadeTo(to, 0.08, false);
          a.cur = next;
        }
        a.mixer.update(dt);
      }
      for (const [key, a] of actors) if (!seen.has(key)) { if (a.group) scene.remove(a.group); actors.delete(key); }
      renderer.render(scene, cam);
    },
    // vuelve a lanzar el ataque cuando la animación ha terminado
    loop(key) { const a = actors.get(key), x = a && a.act && a.act.attack; if (x && a.cur === 'attack' && !x.isRunning()) x.reset().play(); },
    ready: (key) => { const a = actors.get(key); return !!a && !a.loading && !a.failed; },
    preload: (files) => Promise.allSettled(files.map(loadModel)),
    dispose() { dead = true; actors.clear(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
