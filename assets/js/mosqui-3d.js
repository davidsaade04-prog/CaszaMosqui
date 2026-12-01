/* ============================================================
   CaszaMosqui — Mosqui 3D: el fumigador animado (estilo dibujo animado)
   Figura hecha en código con Three.js: mameluco con el logo en el pecho,
   gorra, bigote y mochila fumigadora con el logo en la espalda.
   Mueve la boca con la voz, parpadea, mira, gesticula y festeja.
   Uso:
     const m = await crearMosqui3D(contenedor, { logo: 'assets/img/logo-mosqui-parche.webp' });
     m.setEstado('reposo' | 'escuchando' | 'hablando' | 'pensando');
     m.setFuenteVoz(() => volumen0a1);   // o null
     m.hablarSimulado(ms); m.festejar(); m.saludar(); m.pausar(); m.reanudar();
   ============================================================ */
import * as THREE from '../vendor/three/three.module.min.js';

export async function crearMosqui3D(contenedor, opciones = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  contenedor.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  const MIRA = new THREE.Vector3(0, 1.5, 0);
  camara.position.set(0, 1.62, 4.5);
  camara.lookAt(MIRA);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6f8f86, 1.6));
  const sol = new THREE.DirectionalLight(0xffffff, 1.9); sol.position.set(2.2, 4, 3.5); scene.add(sol);
  const contra = new THREE.DirectionalLight(0x9be7ff, 1.1); contra.position.set(-2.5, 2.5, -3); scene.add(contra);

  /* ---------- Materiales "toon" ---------- */
  const grad = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: grad });
  const M = {
    piel: toon(0xf3c9a0), pelo: toon(0x5a3820), mameluco: toon(0x5b82c2), mamelucoOsc: toon(0x41659f),
    guante: toon(0x34363b), bota: toon(0x2b2b30), tanque: toon(0xf1f3f5), negro: toon(0x1f2125),
    metal: toon(0x9aa5b1), manguera: toon(0x1c1d21), correa: toon(0x26282d), hebilla: toon(0xa7adb5),
    mascara: toon(0x6f747b), filtro: toon(0xd6d0c2), filtroAro: toon(0xe0b43a), iris: toon(0x6b3e1e),
    lente: new THREE.MeshPhongMaterial({ color: 0xdbe7ee, transparent: true, opacity: 0.55, shininess: 90 }),
    blanco: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    pupila: new THREE.MeshBasicMaterial({ color: 0x1b1b1f }), boca: new THREE.MeshBasicMaterial({ color: 0x4a1218 }),
    lengua: toon(0xe0636e), mejilla: new THREE.MeshBasicMaterial({ color: 0xf2937e, transparent: true, opacity: 0.3 }),
    borde: new THREE.MeshBasicMaterial({ color: 0x14202a, side: THREE.BackSide }),
  };

  const malla = (geo, mat) => new THREE.Mesh(geo, mat);
  const esfera = (r, mat, sx = 1, sy = 1, sz = 1, seg = 32) => { const m = malla(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat); m.scale.set(sx, sy, sz); return m; };
  const capsula = (r, largo, mat) => malla(new THREE.CapsuleGeometry(r, largo, 8, 20), mat);
  // Contorno de dibujo animado: copia invertida un poco más grande
  const borde = (m, k = 1.045) => { const b = new THREE.Mesh(m.geometry, M.borde); b.scale.setScalar(k); m.add(b); return m; };

  /* ---------- Logo como textura ---------- */
  let texLogo = null;
  if (opciones.logo) {
    try {
      texLogo = await new THREE.TextureLoader().loadAsync(opciones.logo);
      texLogo.colorSpace = THREE.SRGBColorSpace; texLogo.anisotropy = 4;
    } catch (e) { console.warn('Mosqui 3D: no cargó el logo', e); }
  }
  const parche = (ancho) => {
    if (!texLogo) return null;
    const alto = ancho * (texLogo.image.height / texLogo.image.width);
    return malla(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map: texLogo, transparent: true, alphaTest: 0.08 }));
  };

  const LANZA = [0.35, 0, -0.25];
  /* ---------- Cuerpo ---------- */
  const raiz = new THREE.Group(); scene.add(raiz);
  const cadera = new THREE.Group(); cadera.position.y = 0.78; raiz.add(cadera);
  const R = {};

  // Piernas y botas
  for (const s of [-1, 1]) {
    const pierna = borde(capsula(0.13, 0.42, M.mameluco)); pierna.position.set(s * 0.16, -0.36, 0); cadera.add(pierna);
    const bota = borde(esfera(0.13, M.bota, 1, 0.62, 1.45)); bota.position.set(s * 0.16, -0.72, 0.07); cadera.add(bota);
  }

  // Torso (camisa-mameluco azul de trabajo)
  const torso = new THREE.Group(); cadera.add(torso); R.torso = torso;
  const tronco = borde(capsula(0.36, 0.42, M.mameluco), 1.035); tronco.position.y = 0.42; tronco.scale.z = 0.8; torso.add(tronco);
  const cinturon = malla(new THREE.CylinderGeometry(0.372, 0.372, 0.06, 40), M.mamelucoOsc); cinturon.position.y = 0.14; cinturon.scale.z = 0.8; torso.add(cinturon);
  const cierre = malla(new THREE.BoxGeometry(0.016, 0.62, 0.01), M.mamelucoOsc); cierre.position.set(0, 0.45, 0.293); torso.add(cierre);
  // Cuello de camisa: dos solapas
  for (const s of [-1, 1]) { const sol = borde(malla(new THREE.BoxGeometry(0.15, 0.1, 0.025), M.mameluco), 1.08); sol.position.set(s * 0.09, 0.84, 0.17); sol.rotation.set(-0.5, s * 0.35, s * -0.55); torso.add(sol); }
  // Bolsillos con tapa
  for (const s of [-1, 1]) {
    const b = malla(new THREE.BoxGeometry(0.15, 0.13, 0.02), M.mamelucoOsc); b.position.set(s * 0.17, 0.3, 0.275); b.rotation.y = s * 0.4; torso.add(b);
    const t = malla(new THREE.BoxGeometry(0.16, 0.035, 0.03), M.mameluco); t.position.set(s * 0.17, 0.37, 0.285); t.rotation.y = s * 0.4; torso.add(t);
  }
  // Logo de CaszaMosqui en el pecho (lado izquierdo del personaje, a la derecha de la pantalla)
  const logoPecho = parche(0.15);
  if (logoPecho) { logoPecho.position.set(0.125, 0.47, 0.3); logoPecho.rotation.y = 0.28; torso.add(logoPecho); }
  // Máscara respiradora colgando del cuello (como en la imagen)
  const mascara = new THREE.Group(); mascara.position.set(0, 0.68, 0.31); mascara.rotation.x = 0.15; torso.add(mascara);
  mascara.add(borde(esfera(0.085, M.mascara, 1.1, 1, 0.75), 1.06));
  for (const s of [-1, 1]) {
    const f = borde(malla(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 24), M.filtro), 1.06); f.rotation.x = Math.PI / 2; f.rotation.z = s * 0.3; f.position.set(s * 0.12, -0.01, 0.01); mascara.add(f);
    const aro = malla(new THREE.TorusGeometry(0.062, 0.012, 8, 24), M.filtroAro); aro.rotation.y = s * -0.3; aro.position.set(s * 0.125, -0.01, 0.045); mascara.add(aro);
  }
  const valvula = esfera(0.03, M.negro); valvula.position.set(0, -0.03, 0.065); mascara.add(valvula);
  const tira = malla(new THREE.TorusGeometry(0.2, 0.012, 6, 30), M.negro); tira.rotation.x = Math.PI / 2 - 0.5; tira.position.set(0, 0.86, 0.06); torso.add(tira);

  // Mochila fumigadora blanca con tapa negra, palanca y el logo
  const mochila = new THREE.Group(); mochila.position.set(0, 0.55, -0.33); torso.add(mochila); R.mochila = mochila;
  const tanque = borde(capsula(0.25, 0.36, M.tanque), 1.035); tanque.scale.z = 0.72; mochila.add(tanque);
  const tapa = borde(malla(new THREE.CylinderGeometry(0.12, 0.13, 0.1, 24), M.negro)); tapa.position.y = 0.46; mochila.add(tapa);
  const baseT = malla(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 36), M.negro); baseT.position.y = -0.36; baseT.scale.z = 0.72; mochila.add(baseT);
  const palanca = malla(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 10), M.negro); palanca.position.set(0.29, -0.02, 0.0); mochila.add(palanca);
  const manija = malla(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 10), M.negro); manija.position.set(0.29, 0.38, 0.06); manija.rotation.x = Math.PI / 2; mochila.add(manija);
  const logoMochila = parche(0.32);
  if (logoMochila) { logoMochila.position.set(0, 0.02, -0.185); logoMochila.rotation.y = Math.PI; mochila.add(logoMochila); }
  const logoCostado = parche(0.2);
  if (logoCostado) { logoCostado.position.set(0.255, 0.05, -0.02); logoCostado.rotation.y = Math.PI / 2; mochila.add(logoCostado); }
  for (const s of [-1, 1]) {
    const correa = malla(new THREE.BoxGeometry(0.075, 0.55, 0.025), M.correa); correa.position.set(s * 0.27, 0.58, 0.25); correa.rotation.set(-0.25, 0, s * 0.06); torso.add(correa);
    const heb = malla(new THREE.BoxGeometry(0.085, 0.04, 0.03), M.hebilla); heb.position.set(s * 0.275, 0.42, 0.27); torso.add(heb);
    const hombro = malla(new THREE.TorusGeometry(0.2, 0.034, 8, 20, Math.PI), M.correa); hombro.position.set(s * 0.25, 0.82, -0.03); hombro.rotation.y = Math.PI / 2; torso.add(hombro);
  }

  // Cabeza (joven, sonriente, pelo castaño despeinado y antiparras en la frente)
  const cabeza = new THREE.Group(); cabeza.position.set(0, 1.25, 0.02); torso.add(cabeza); R.cabeza = cabeza;
  const cuelloPiel = malla(new THREE.CylinderGeometry(0.11, 0.12, 0.2, 20), M.piel); cuelloPiel.position.set(0, 0.95, 0); torso.add(cuelloPiel);
  const craneo = borde(esfera(0.36, M.piel, 0.95, 1.04, 0.92, 48), 1.03); cabeza.add(craneo);
  const menton = esfera(0.2, M.piel, 1, 0.8, 0.9); menton.position.set(0, -0.2, 0.12); cabeza.add(menton);
  for (const s of [-1, 1]) {
    const oreja = borde(esfera(0.075, M.piel, 0.6, 1, 0.8)); oreja.position.set(s * 0.335, 0.0, -0.02); cabeza.add(oreja);
    const mej = esfera(0.06, M.mejilla, 1, 0.7, 0.3); mej.position.set(s * 0.19, -0.08, 0.3); cabeza.add(mej);
  }
  const nariz = borde(esfera(0.06, M.piel, 0.9, 1, 1), 1.06); nariz.position.set(0, -0.02, 0.34); cabeza.add(nariz);
  // Pelo: casquete y mechones
  const casquete = malla(new THREE.SphereGeometry(0.375, 40, 20, 0, Math.PI * 2, 0, 1.5), M.pelo);
  casquete.rotation.x = -0.62; casquete.position.set(0, 0.03, -0.02); casquete.scale.set(0.97, 1.05, 0.95); cabeza.add(borde(casquete, 1.03));
  // Mechones del flequillo, peinados hacia adelante y al costado (despeinado)
  const mechones = [[-0.22, 0.33, 0.13, 0.9, 1.25], [-0.09, 0.37, 0.16, 0.5, 1.35], [0.05, 0.38, 0.16, -0.2, 1.4], [0.18, 0.35, 0.14, -0.7, 1.3], [0.28, 0.28, 0.08, -1.1, 1.2],
    [-0.05, 0.4, 0.05, 0.4, 1.0], [0.12, 0.4, 0.0, -0.5, 1.0]];
  for (const [x, y, z, rz, rx] of mechones) { const m = borde(esfera(0.085, M.pelo, 0.8, 1.35, 0.6, 16), 1.05); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); cabeza.add(m); }
  // Antiparras sobre la frente
  const antiparras = new THREE.Group(); antiparras.position.set(0, 0.26, 0.0); antiparras.rotation.x = -0.2; cabeza.add(antiparras);
  const banda = malla(new THREE.TorusGeometry(0.372, 0.022, 8, 48), M.negro); banda.rotation.x = Math.PI / 2 - 0.3; banda.position.set(0, 0.25, 0.0); banda.scale.set(0.96, 0.95, 1); cabeza.add(banda);
  for (const s of [-1, 1]) {
    const marco = borde(esfera(0.1, M.negro, 1.15, 0.72, 0.45, 24), 1.05); marco.position.set(s * 0.105, 0, 0.28); marco.rotation.y = s * 0.3; antiparras.add(marco);
    const vidrio = esfera(0.092, M.lente, 1.15, 0.7, 0.45, 24); vidrio.position.set(s * 0.108, 0, 0.3); vidrio.rotation.y = s * 0.3; antiparras.add(vidrio);
  }

  // Ojos grandes (iris marrón, con brillo) y cejas gruesas
  R.ojos = []; R.pupilas = []; R.cejas = [];
  for (const s of [-1, 1]) {
    const ojo = new THREE.Group(); ojo.position.set(s * 0.13, 0.07, 0.29); cabeza.add(ojo);
    const blanco = borde(esfera(0.09, M.blanco, 0.92, 1.12, 0.55), 1.07); ojo.add(blanco);
    const pupila = new THREE.Group(); pupila.position.z = 0.04; ojo.add(pupila);
    pupila.add(esfera(0.055, M.iris, 1, 1.1, 0.5));
    const centro = esfera(0.03, M.pupila, 1, 1.1, 0.5); centro.position.z = 0.012; pupila.add(centro);
    const brillo = esfera(0.016, M.blanco); brillo.position.set(0.018, 0.025, 0.026); pupila.add(brillo);
    R.ojos.push(ojo); R.pupilas.push(pupila);
    const ceja = malla(new THREE.CapsuleGeometry(0.026, 0.1, 4, 10), M.pelo); ceja.rotation.z = Math.PI / 2;
    const cejaG = new THREE.Group(); cejaG.position.set(s * 0.135, 0.185, 0.31); cejaG.add(ceja); cejaG.userData.s = s; cabeza.add(cejaG); R.cejas.push(cejaG);
  }

  // Boca sonriente (se abre al hablar)
  const boca = new THREE.Group(); boca.position.set(0, -0.1, 0.305); cabeza.add(boca); R.boca = boca;
  // Media esfera: borde de arriba recto (dientes) y abajo curvo = sonrisa
  const hueco = malla(new THREE.SphereGeometry(0.085, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.boca); hueco.scale.set(1.7, 1.1, 0.5); boca.add(hueco);
  const lengua = esfera(0.05, M.lengua, 1.5, 0.45, 0.5); lengua.position.set(0, -0.065, 0.015); boca.add(lengua);
  const dientes = malla(new THREE.BoxGeometry(0.2, 0.035, 0.02), M.blanco); dientes.position.set(0, -0.016, 0.03); boca.add(dientes);

  // Brazos: hombro → codo → mano (s = -1 brazo derecho del personaje, a la izquierda de la pantalla)
  function crearBrazo(s) {
    const B = { s };
    B.hombro = new THREE.Group(); B.hombro.position.set(s * 0.42, 0.74, 0); torso.add(B.hombro);
    const sup = borde(capsula(0.1, 0.26, M.mameluco)); sup.position.y = -0.19; B.hombro.add(sup);
    B.codo = new THREE.Group(); B.codo.position.y = -0.4; B.hombro.add(B.codo);
    const ant = borde(capsula(0.092, 0.22, M.mameluco)); ant.position.y = -0.16; B.codo.add(ant);
    const puno = malla(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 18), M.guante); puno.position.y = -0.3; B.codo.add(puno);
    B.mano = new THREE.Group(); B.mano.position.y = -0.38; B.codo.add(B.mano);
    B.mano.add(borde(esfera(0.1, M.guante, 1, 1, 0.75), 1.06));
    for (let i = 0; i < 4; i++) { // dedos del guante
      const d = borde(capsula(0.027, 0.07, M.guante), 1.08); d.position.set(s * (-0.06 + i * 0.04), -0.11 - (i === 1 || i === 2 ? 0.015 : 0), 0); d.rotation.z = s * (0.15 - i * 0.1); B.mano.add(d);
    }
    const pulgar = borde(capsula(0.03, 0.06, M.guante)); pulgar.position.set(-s * 0.09, -0.01, 0.04); pulgar.rotation.z = -s * 0.8; B.mano.add(pulgar);
    return B;
  }
  R.brazoD = crearBrazo(-1); R.brazoI = crearBrazo(1);

  // Lanza fumigadora negra en la mano izquierda (a la derecha de la pantalla)
  const lanza = new THREE.Group(); R.brazoI.mano.add(lanza);
  lanza.position.set(0.0, -0.04, 0.05); lanza.rotation.set(LANZA[0], LANZA[1], LANZA[2]);
  const caño = malla(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 10), M.negro); caño.position.y = 0.34; lanza.add(caño);
  const empuñadura = malla(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 12), M.negro); lanza.add(empuñadura);
  const gatillo = malla(new THREE.BoxGeometry(0.02, 0.06, 0.04), toon(0xc0392b)); gatillo.position.set(0, 0.1, 0.04); lanza.add(gatillo);
  const pico = borde(malla(new THREE.ConeGeometry(0.035, 0.08, 14), toon(0xc8a050))); pico.position.y = 0.77; lanza.add(pico);
  R.pico = pico;

  // Manguera: se recalcula cada cuadro entre la mochila y la empuñadura
  const mangueraMalla = malla(new THREE.BufferGeometry(), M.manguera); scene.add(mangueraMalla);
  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pM1 = new THREE.Vector3(), pM2 = new THREE.Vector3();
  function actualizarManguera() {
    mochila.localToWorld(pA.set(0.2, -0.38, 0.05));
    lanza.localToWorld(pB.set(0, -0.09, 0));
    cadera.localToWorld(pM1.set(0.44, 0.05, -0.1));
    pM2.copy(pB).add(new THREE.Vector3(0.03, -0.22, 0));
    const curva = new THREE.CatmullRomCurve3([pA, pM1, pM2, pB]);
    mangueraMalla.geometry.dispose();
    mangueraMalla.geometry = new THREE.TubeGeometry(curva, 24, 0.024, 6, false);
  }

  // Nubecita de fumigación (para festejar)
  const nube = new THREE.Group(); scene.add(nube);
  const gotas = [];
  for (let i = 0; i < 14; i++) {
    const g = esfera(0.05, new THREE.MeshBasicMaterial({ color: 0xdff7ff, transparent: true, opacity: 0 }), 1, 1, 1, 12);
    nube.add(g); gotas.push({ m: g, v: new THREE.Vector3(), vida: 0 });
  }
  function rociar() {
    const base = new THREE.Vector3(); pico.getWorldPosition(base);
    const dir = new THREE.Vector3(0, 1, 0).applyQuaternion(pico.getWorldQuaternion(new THREE.Quaternion()));
    gotas.forEach((g, i) => {
      g.m.position.copy(base); g.vida = 1 + i * 0.04;
      g.v.copy(dir).multiplyScalar(0.9 + Math.random() * 0.6).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.3, (Math.random() - 0.5) * 0.4));
    });
  }

  /* ---------- Estado y animación ---------- */
  let estado = 'reposo', fuenteVoz = null, simHasta = 0, festejoHasta = 0, saludoHasta = 0, giro = null;
  let voz = 0, ultimoParpadeo = 0, proximoParpadeo = 2, mirada = new THREE.Vector2(), miradaObj = new THREE.Vector2(), proximaMirada = 1;
  let arrastre = null, giroUsuario = 0;
  const reloj = new THREE.Clock();
  const L = (a, b, k) => a + (b - a) * k;

  function vozActual(t) {
    if (fuenteVoz) { try { const v = Number(fuenteVoz()) || 0; return Math.min(1, v * 2.2); } catch { return 0; } }
    if (t < simHasta) { // habla simulada para respuestas escritas
      const s = Math.abs(Math.sin(t * 13.1) * 0.6 + Math.sin(t * 7.3) * 0.4);
      return (Math.sin(t * 2.1) > -0.7 ? s : 0) * 0.85;
    }
    return 0;
  }

  function animar() {
    const dt = Math.min(reloj.getDelta(), 0.05), t = reloj.elapsedTime;
    const hablando = estado === 'hablando' || t < simHasta;
    const objetivoVoz = hablando ? vozActual(t) : 0;
    voz = objetivoVoz > voz ? L(voz, objetivoVoz, 0.6) : L(voz, objetivoVoz, 0.25);
    const festejo = t < festejoHasta, saludo = t < saludoHasta;

    // Giro: intro de 360° (muestra la mochila), arrastre del usuario y balanceo
    let base = -0.22 + Math.sin(t * 0.45) * 0.06;
    if (giro) { const p = Math.min(1, (t - giro.t0) / giro.dur); base += (1 - Math.cos(p * Math.PI)) * Math.PI; if (p >= 1) giro = null; }
    if (!arrastre) giroUsuario = L(giroUsuario, 0, 0.02);
    raiz.rotation.y = base + giroUsuario;
    raiz.position.y = festejo ? Math.abs(Math.sin(t * 9)) * 0.08 : 0;

    // Respiración y torso
    torso.scale.y = 1 + Math.sin(t * 2) * 0.008;
    torso.rotation.z = L(torso.rotation.z, hablando ? Math.sin(t * 1.7) * 0.03 : 0, 0.1);

    // Cabeza: asiente al hablar, se inclina al escuchar, mira arriba al pensar
    let cx = Math.sin(t * 0.9) * 0.02, cz = 0, cy = Math.sin(t * 0.6) * 0.06;
    if (hablando) { cx += Math.sin(t * 6.5) * 0.05 * (0.4 + voz); cz = Math.sin(t * 1.9) * 0.06; }
    if (estado === 'escuchando') { cz = 0.13; cx -= 0.04; }
    if (estado === 'pensando') { cx = -0.18; cz = -0.08; cy = 0.15; }
    cabeza.rotation.x = L(cabeza.rotation.x, cx, 0.12);
    cabeza.rotation.z = L(cabeza.rotation.z, cz, 0.08);
    cabeza.rotation.y = L(cabeza.rotation.y, cy, 0.08);

    // Boca
    const abierta = festejo ? 0.85 : 0.42 + voz * 0.75;
    boca.scale.y = L(boca.scale.y, abierta, 0.5);
    boca.scale.x = L(boca.scale.x, festejo ? 1.25 : 1 - voz * 0.15, 0.4);

    // Parpadeo
    if (t - ultimoParpadeo > proximoParpadeo) { ultimoParpadeo = t; proximoParpadeo = 2 + Math.random() * 3.5; }
    const fp = (t - ultimoParpadeo) / 0.14;
    const cierre = fp < 1 ? Math.sin(fp * Math.PI) : 0;
    R.ojos.forEach((o) => { o.scale.y = festejo ? 0.55 : 1 - cierre * 0.92; });

    // Mirada
    if (t > proximaMirada) { proximaMirada = t + 1.2 + Math.random() * 2.5; miradaObj.set((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.025); }
    const objMirada = estado === 'pensando' ? new THREE.Vector2(0.02, 0.03) : (estado === 'escuchando' || hablando) ? new THREE.Vector2(0, 0) : miradaObj;
    mirada.lerp(objMirada, 0.1);
    R.pupilas.forEach((p) => { p.position.x = mirada.x; p.position.y = mirada.y; });

    // Cejas: suben con los picos de voz y al escuchar
    const subir = festejo ? 0.03 : estado === 'escuchando' ? 0.02 : voz > 0.55 ? 0.022 : 0;
    R.cejas.forEach((c, i) => {
      const extra = estado === 'pensando' && i === 1 ? 0.03 : 0;
      c.position.y = L(c.position.y, 0.185 + subir + extra, 0.15);
      c.rotation.z = L(c.rotation.z, (estado === 'pensando' && i === 0 ? -0.25 : 0) * c.userData.s + (subir ? -0.12 * c.userData.s : 0), 0.15);
    });

    // Brazo izquierdo: gestos al hablar, saludo, festejo, mano al mentón al pensar
    // Brazo derecho (izquierda de la pantalla): saluda y gesticula, como en la imagen
    const G = R.brazoD, W = R.brazoI;
    let hx = 0.15, hz = 0.18, ex = -0.25, mz = 0;
    if (hablando) { hx = -0.55 + Math.sin(t * 3.1) * 0.35 * (0.5 + voz); hz = 0.35 + Math.sin(t * 2.3) * 0.15; ex = -0.9 + Math.sin(t * 4.2) * 0.3; mz = Math.sin(t * 5) * 0.3; }
    if (estado === 'pensando') { hx = -1.5; hz = -0.15; ex = -2.0; }
    if (saludo || festejo) { hx = -0.25; hz = 2.45; ex = -0.35; mz = Math.sin(t * 12) * 0.45; }
    G.hombro.rotation.x = L(G.hombro.rotation.x, hx, 0.12);
    G.hombro.rotation.z = L(G.hombro.rotation.z, -hz, 0.12);
    G.codo.rotation.x = L(G.codo.rotation.x, ex, 0.12);
    G.mano.rotation.z = L(G.mano.rotation.z, -mz, 0.2);
    // Brazo izquierdo (derecha de la pantalla): sostiene la lanza; la levanta para rociar al festejar
    W.hombro.rotation.x = L(W.hombro.rotation.x, festejo ? -1.0 : -0.3 + (hablando ? Math.sin(t * 2.4) * 0.06 : 0), 0.1);
    W.hombro.rotation.z = L(W.hombro.rotation.z, 0.2, 0.1);
    W.codo.rotation.x = L(W.codo.rotation.x, festejo ? -0.6 : -0.9, 0.1);

    // Gotas de fumigación
    gotas.forEach((g) => {
      if (g.vida <= 0) { g.m.material.opacity = 0; return; }
      g.vida -= dt * 0.9; g.m.position.addScaledVector(g.v, dt); g.v.multiplyScalar(0.96); g.v.y += dt * 0.15;
      g.m.scale.setScalar(1 + (1 - g.vida) * 2.5); g.m.material.opacity = Math.max(0, Math.min(0.75, g.vida)) * 0.75;
    });

    scene.updateMatrixWorld();
    actualizarManguera();
    renderer.render(scene, camara);
  }

  /* ---------- Tamaño, arrastre y ciclo ---------- */
  function redimensionar() {
    const w = contenedor.clientWidth || 300, h = contenedor.clientHeight || 240;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camara.aspect = w / h;
    // Encuadre: de las rodillas a la gorra, más cerca en pantallas apaisadas bajas
    const ancho = w / h > 1.4;
    MIRA.y = ancho ? 1.62 : 1.5;
    camara.position.set(0, MIRA.y + 0.12, ancho ? 4.7 : 4.5);
    camara.lookAt(MIRA);
    camara.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(redimensionar); ro.observe(contenedor); redimensionar();

  const lienzo = renderer.domElement;
  lienzo.style.touchAction = 'pan-y';
  lienzo.addEventListener('pointerdown', (e) => { arrastre = { x: e.clientX, g: giroUsuario }; lienzo.setPointerCapture(e.pointerId); });
  lienzo.addEventListener('pointermove', (e) => { if (arrastre) giroUsuario = arrastre.g + (e.clientX - arrastre.x) * 0.012; });
  const soltar = () => { arrastre = null; };
  lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', soltar);

  let activo = true;
  renderer.setAnimationLoop(animar);

  return {
    setEstado(e) { estado = e || 'reposo'; },
    setFuenteVoz(fn) { fuenteVoz = fn || null; },
    hablarSimulado(ms) { simHasta = reloj.elapsedTime + Math.min(ms, 8000) / 1000; },
    saludar() { saludoHasta = reloj.elapsedTime + 2.2; },
    presentarse() { giro = { t0: reloj.elapsedTime, dur: 1.8 }; saludoHasta = reloj.elapsedTime + 3.8; },
    festejar() { festejoHasta = reloj.elapsedTime + 2.6; setTimeout(rociar, 350); },
    pausar() { if (activo) { renderer.setAnimationLoop(null); activo = false; } },
    reanudar() { if (!activo) { reloj.getDelta(); renderer.setAnimationLoop(animar); activo = true; } },
    destruir() { renderer.setAnimationLoop(null); ro.disconnect(); renderer.dispose(); lienzo.remove(); },
    _R: R,
  };
}
