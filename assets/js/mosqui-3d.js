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
    piel: toon(0xf2c08a), pelo: toon(0x4a2c1a), mameluco: toon(0x1f9d6a), mamelucoOsc: toon(0x157a52),
    gorra: toon(0x1d5fa8), visera: toon(0xf28c28), guante: toon(0xf5b82e), bota: toon(0x2e2e33),
    tanque: toon(0xeef3f8), franja: toon(0x1d5fa8), metal: toon(0x9aa5b1), manguera: toon(0x26292e),
    correa: toon(0x34383f), blanco: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    pupila: new THREE.MeshBasicMaterial({ color: 0x1b1b1f }), boca: new THREE.MeshBasicMaterial({ color: 0x5c1620 }),
    lengua: toon(0xe0636e), mejilla: new THREE.MeshBasicMaterial({ color: 0xf08f7a, transparent: true, opacity: 0.45 }),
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

  /* ---------- Cuerpo ---------- */
  const raiz = new THREE.Group(); scene.add(raiz);
  const cadera = new THREE.Group(); cadera.position.y = 0.78; raiz.add(cadera);
  const R = {};

  // Piernas y botas
  for (const s of [-1, 1]) {
    const pierna = borde(capsula(0.13, 0.42, M.mameluco)); pierna.position.set(s * 0.16, -0.36, 0); cadera.add(pierna);
    const bota = borde(esfera(0.13, M.bota, 1, 0.62, 1.45)); bota.position.set(s * 0.16, -0.72, 0.07); cadera.add(bota);
  }

  // Torso (mameluco)
  const torso = new THREE.Group(); cadera.add(torso); R.torso = torso;
  const tronco = borde(capsula(0.36, 0.42, M.mameluco), 1.035); tronco.position.y = 0.42; tronco.scale.z = 0.8; torso.add(tronco);
  const cinturon = malla(new THREE.CylinderGeometry(0.372, 0.372, 0.07, 40), M.mamelucoOsc); cinturon.position.y = 0.16; cinturon.scale.z = 0.8; torso.add(cinturon);
  const cierre = malla(new THREE.BoxGeometry(0.018, 0.5, 0.01), M.mamelucoOsc); cierre.position.set(0, 0.5, 0.292); torso.add(cierre);
  const cuello = malla(new THREE.TorusGeometry(0.17, 0.045, 12, 32), M.mamelucoOsc); cuello.rotation.x = Math.PI / 2; cuello.position.y = 0.86; torso.add(cuello);
  // Bolsillos
  for (const s of [-1, 1]) { const b = malla(new THREE.BoxGeometry(0.13, 0.11, 0.02), M.mamelucoOsc); b.position.set(s * 0.19, 0.27, 0.27); b.rotation.y = s * 0.45; torso.add(b); }
  // Logo en el pecho
  const logoPecho = parche(0.25);
  if (logoPecho) { logoPecho.position.set(0, 0.6, 0.305); logoPecho.rotation.x = -0.12; torso.add(logoPecho); }

  // Mochila fumigadora (con el logo en la espalda) y correas
  const mochila = new THREE.Group(); mochila.position.set(0, 0.52, -0.33); torso.add(mochila); R.mochila = mochila;
  const tanque = borde(capsula(0.24, 0.34, M.tanque), 1.035); tanque.scale.z = 0.72; mochila.add(tanque);
  for (const y of [0.2, -0.2]) { const f = malla(new THREE.CylinderGeometry(0.246, 0.246, 0.05, 36), M.franja); f.position.y = y; f.scale.z = 0.72; mochila.add(f); }
  const tapa = borde(malla(new THREE.CylinderGeometry(0.08, 0.09, 0.08, 20), M.visera)); tapa.position.y = 0.44; mochila.add(tapa);
  const palanca = malla(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 10), M.metal); palanca.position.set(0.27, -0.02, 0.02); palanca.rotation.z = 0.12; mochila.add(palanca);
  const manija = malla(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), M.correa); manija.position.set(0.31, -0.33, 0.02); manija.rotation.x = Math.PI / 2; mochila.add(manija);
  const logoMochila = parche(0.3);
  if (logoMochila) { logoMochila.position.set(0, 0.0, -0.18); logoMochila.rotation.y = Math.PI; mochila.add(logoMochila); }
  for (const s of [-1, 1]) {
    const correa = malla(new THREE.BoxGeometry(0.07, 0.5, 0.025), M.correa); correa.position.set(s * 0.2, 0.62, 0.27); correa.rotation.x = -0.28; torso.add(correa);
    const hombro = malla(new THREE.TorusGeometry(0.2, 0.03, 8, 20, Math.PI), M.correa); hombro.position.set(s * 0.21, 0.82, -0.03); hombro.rotation.y = Math.PI / 2; torso.add(hombro);
  }

  // Cabeza
  const cabeza = new THREE.Group(); cabeza.position.set(0, 1.25, 0.02); torso.add(cabeza); R.cabeza = cabeza;
  const cuelloPiel = malla(new THREE.CylinderGeometry(0.11, 0.12, 0.2, 20), M.piel); cuelloPiel.position.set(0, 0.95, 0); torso.add(cuelloPiel);
  const craneo = borde(esfera(0.37, M.piel, 1, 0.96, 0.92, 48), 1.03); cabeza.add(craneo);
  for (const s of [-1, 1]) {
    const oreja = borde(esfera(0.075, M.piel, 0.6, 1, 0.8)); oreja.position.set(s * 0.355, 0.0, -0.02); cabeza.add(oreja);
    const patilla = malla(new THREE.BoxGeometry(0.04, 0.14, 0.12), M.pelo); patilla.position.set(s * 0.33, 0.1, 0.03); patilla.rotation.z = s * 0.12; cabeza.add(patilla);
    const mej = esfera(0.06, M.mejilla, 1, 0.7, 0.3); mej.position.set(s * 0.2, -0.09, 0.3); cabeza.add(mej);
  }
  const nuca = esfera(0.355, M.pelo, 1, 0.82, 1); nuca.position.set(0, 0.0, -0.05); cabeza.add(nuca);
  const nariz = borde(esfera(0.08, M.piel, 1, 0.85, 0.9), 1.06); nariz.position.set(0, -0.03, 0.345); cabeza.add(nariz);

  // Ojos grandes (con brillo) y cejas
  R.ojos = []; R.pupilas = []; R.cejas = [];
  for (const s of [-1, 1]) {
    const ojo = new THREE.Group(); ojo.position.set(s * 0.135, 0.06, 0.295); cabeza.add(ojo);
    const blanco = borde(esfera(0.085, M.blanco, 0.9, 1.1, 0.55), 1.08); ojo.add(blanco);
    const pupila = new THREE.Group(); pupila.position.z = 0.04; ojo.add(pupila);
    pupila.add(esfera(0.045, M.pupila, 1, 1.15, 0.5));
    const brillo = esfera(0.014, M.blanco); brillo.position.set(0.015, 0.022, 0.022); pupila.add(brillo);
    R.ojos.push(ojo); R.pupilas.push(pupila);
    const ceja = malla(new THREE.CapsuleGeometry(0.022, 0.09, 4, 10), M.pelo); ceja.rotation.z = Math.PI / 2;
    const cejaG = new THREE.Group(); cejaG.position.set(s * 0.135, 0.185, 0.31); cejaG.add(ceja); cejaG.userData.s = s; cabeza.add(cejaG); R.cejas.push(cejaG);
  }

  // Bigote y boca
  for (const s of [-1, 1]) { const b = borde(esfera(0.075, M.pelo, 1.35, 0.5, 0.6), 1.06); b.position.set(s * 0.075, -0.115, 0.33); b.rotation.z = s * 0.28; cabeza.add(b); }
  const boca = new THREE.Group(); boca.position.set(0, -0.2, 0.285); cabeza.add(boca); R.boca = boca;
  const hueco = esfera(0.075, M.boca, 1.25, 1, 0.45); boca.add(hueco);
  const lengua = esfera(0.045, M.lengua, 1.2, 0.5, 0.5); lengua.position.set(0, -0.035, 0.012); boca.add(lengua);
  const dientes = malla(new THREE.BoxGeometry(0.09, 0.022, 0.02), M.blanco); dientes.position.set(0, 0.045, 0.02); boca.add(dientes);

  // Gorra con visera
  const gorra = new THREE.Group(); gorra.position.set(0, 0.165, -0.02); gorra.rotation.x = -0.16; cabeza.add(gorra);
  gorra.add(borde(malla(new THREE.SphereGeometry(0.385, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.gorra), 1.03));
  const visera = borde(malla(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 36, 1, false, -Math.PI / 2, Math.PI), M.gorra), 1.05);
  visera.position.set(0, 0.02, 0.24); visera.scale.set(0.95, 1, 1.45); visera.rotation.x = 0.22;
  const vincha = malla(new THREE.CylinderGeometry(0.387, 0.387, 0.05, 40, 1, true), M.visera); vincha.position.y = 0.03; gorra.add(vincha); gorra.add(visera);
  const boton = esfera(0.035, M.visera); boton.position.y = 0.38; gorra.add(boton);

  // Brazos: hombro → codo → mano (s = -1 brazo derecho del personaje, a la izquierda de la pantalla)
  function crearBrazo(s) {
    const B = { s };
    B.hombro = new THREE.Group(); B.hombro.position.set(s * 0.42, 0.74, 0); torso.add(B.hombro);
    const sup = borde(capsula(0.1, 0.26, M.mameluco)); sup.position.y = -0.19; B.hombro.add(sup);
    B.codo = new THREE.Group(); B.codo.position.y = -0.4; B.hombro.add(B.codo);
    const ant = borde(capsula(0.09, 0.22, M.mameluco)); ant.position.y = -0.16; B.codo.add(ant);
    const puno = malla(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 18), M.mamelucoOsc); puno.position.y = -0.3; B.codo.add(puno);
    B.mano = new THREE.Group(); B.mano.position.y = -0.38; B.codo.add(B.mano);
    B.mano.add(borde(esfera(0.11, M.guante, 1, 1.05, 0.85), 1.06));
    const pulgar = borde(capsula(0.035, 0.06, M.guante)); pulgar.position.set(-s * 0.09, 0.02, 0.05); pulgar.rotation.z = -s * 0.7; B.mano.add(pulgar);
    return B;
  }
  R.brazoD = crearBrazo(-1); R.brazoI = crearBrazo(1);

  // Lanza fumigadora en la mano derecha
  const lanza = new THREE.Group(); R.brazoD.mano.add(lanza);
  lanza.position.set(0.0, -0.02, 0.06); lanza.rotation.set(0.9, 0, 1.45);
  const caño = malla(new THREE.CylinderGeometry(0.016, 0.016, 0.75, 10), M.metal); caño.position.y = 0.32; lanza.add(caño);
  const empuñadura = malla(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 12), M.correa); lanza.add(empuñadura);
  const pico = borde(malla(new THREE.ConeGeometry(0.035, 0.08, 14), M.visera)); pico.position.y = 0.72; lanza.add(pico);
  R.pico = pico;

  // Manguera: se recalcula cada cuadro entre la mochila y la empuñadura
  const mangueraMalla = malla(new THREE.BufferGeometry(), M.manguera); scene.add(mangueraMalla);
  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pM1 = new THREE.Vector3(), pM2 = new THREE.Vector3();
  function actualizarManguera() {
    mochila.localToWorld(pA.set(-0.2, -0.38, 0.05));
    lanza.localToWorld(pB.set(0, -0.08, 0));
    cadera.localToWorld(pM1.set(-0.42, 0.05, -0.12));
    pM2.copy(pB).add(new THREE.Vector3(-0.05, -0.25, 0));
    const curva = new THREE.CatmullRomCurve3([pA, pM1, pM2, pB]);
    mangueraMalla.geometry.dispose();
    mangueraMalla.geometry = new THREE.TubeGeometry(curva, 24, 0.022, 6, false);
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
    const abierta = festejo ? 0.75 : 0.14 + voz * 0.95;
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
    const BI = R.brazoI, BD = R.brazoD;
    let hx = 0.15, hz = 0.18, ex = -0.25, mz = 0;
    if (hablando) { hx = -0.55 + Math.sin(t * 3.1) * 0.35 * (0.5 + voz); hz = 0.35 + Math.sin(t * 2.3) * 0.15; ex = -0.9 + Math.sin(t * 4.2) * 0.3; mz = Math.sin(t * 5) * 0.3; }
    if (estado === 'pensando') { hx = -1.5; hz = -0.15; ex = -2.0; }
    if (saludo || festejo) { hx = -0.2; hz = 2.5; ex = -0.4; mz = Math.sin(t * 12) * 0.5; }
    BI.hombro.rotation.x = L(BI.hombro.rotation.x, hx, 0.12);
    BI.hombro.rotation.z = L(BI.hombro.rotation.z, hz, 0.12);
    BI.codo.rotation.x = L(BI.codo.rotation.x, ex, 0.12);
    BI.mano.rotation.z = L(BI.mano.rotation.z, mz, 0.2);
    // Brazo derecho: sostiene la lanza; la levanta para rociar al festejar
    BD.hombro.rotation.x = L(BD.hombro.rotation.x, festejo ? -1.0 : -0.35 + (hablando ? Math.sin(t * 2.4) * 0.06 : 0), 0.1);
    BD.hombro.rotation.z = L(BD.hombro.rotation.z, -0.22, 0.1);
    BD.codo.rotation.x = L(BD.codo.rotation.x, festejo ? -0.6 : -1.05, 0.1);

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
    // Encuadre según la forma del escenario: apaisado → de la cintura a la gorra; alto → cuerpo entero
    const r = w / h;
    const [y, z] = r > 1.4 ? [1.62, 4.7] : r > 1.0 ? [1.55, 5.0] : [1.36, 5.6];
    MIRA.y = y;
    camara.position.set(0, y + 0.12, z);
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
    saludarSiempre() { saludoHasta = Infinity; },
    presentarse() { giro = { t0: reloj.elapsedTime, dur: 1.8 }; saludoHasta = reloj.elapsedTime + 3.8; },
    festejar() { festejoHasta = reloj.elapsedTime + 2.6; setTimeout(rociar, 350); },
    pausar() { if (activo) { renderer.setAnimationLoop(null); activo = false; } },
    reanudar() { if (!activo) { reloj.getDelta(); renderer.setAnimationLoop(animar); activo = true; } },
    destruir() { renderer.setAnimationLoop(null); ro.disconnect(); renderer.dispose(); lienzo.remove(); },
    _R: R,
  };
}
