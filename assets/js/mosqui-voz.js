/* ============================================================
   CaszaMosqui — "Hablar con Mosqui": el fumigador 3D que conversa por voz
   Se abre desde la pantalla de bienvenida (inc/bienvenida.php).
   El Mosqui asistente de siempre (chatbot.js) sigue aparte, sin cambios.
   - Voz: agente de ElevenLabs (respuestas con la información verificada de CaszaMosqui).
   - Herramientas que el agente usa en el navegador: mi_ubicacion, buscar_barrio,
     pedir_foto y crear_reporte (solo con el aviso de privacidad aceptado).
   Uso: MosquiVoz.abrir()  → abre la pantalla y empieza a conversar.
   ============================================================ */
(function () {
  'use strict';
  if (window.MosquiVoz) return;

  const BASE = window.BASE_URL || '';
  const API = BASE + '/api/index.php?route=';
  const AGENTE = window.MOSQUI_AGENTE || 'agent_7301m8qea2tee2jreazxgc0pmt4w';
  const SDK_URLS = ['https://cdn.jsdelivr.net/npm/@elevenlabs/client@1.26.0/+esm', 'https://esm.sh/@elevenlabs/client@1.26.0'];
  const V = '20261201-oscuro';

  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();

  /* ---------- Estructura ---------- */
  let raiz, lista, lienzo, estadoTxt, btnHablar, btnHablarTxt, form, input, zonaFoto;
  function construir() {
    if (raiz) return;
    if (!document.querySelector('link[data-mosqui-voz]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = BASE + '/assets/css/mosqui-voz.css?v=' + V; l.dataset.mosquiVoz = '1';
      document.head.appendChild(l);
    }
    raiz = document.createElement('section');
    raiz.className = 'mv';
    raiz.setAttribute('role', 'dialog');
    raiz.setAttribute('aria-modal', 'true');
    raiz.setAttribute('aria-label', 'Hablar con Mosqui, el fumigador de CaszaMosqui');
    raiz.hidden = true;
    raiz.innerHTML = `
      <header class="mv-cabecera">
        <img src="${BASE}/assets/img/logo-mosqui-parche.webp" alt="" width="40" height="49">
        <div><strong>Mosqui</strong><small>El fumigador de CaszaMosqui · asistente de IA por voz</small></div>
        <button type="button" class="mv-cerrar" aria-label="Cerrar y volver a la página">✕</button>
      </header>
      <div class="mv-cuerpo">
        <div class="mv-escenario">
          <div class="mv-lienzo"></div>
          <span class="mv-estado" aria-live="polite"></span>
          <button type="button" class="mv-hablar" aria-pressed="false"><span aria-hidden="true">🎤</span> <span class="mv-hablar-txt">Hablar con Mosqui</span></button>
        </div>
        <div class="mv-charla">
          <div class="mv-mensajes" aria-live="polite"></div>
          <div class="mv-foto" hidden></div>
          <form class="mv-form">
            <input type="text" maxlength="400" autocomplete="off" placeholder="También podés escribirle a Mosqui…" aria-label="Escribile a Mosqui">
            <button type="submit" aria-label="Enviar">➤</button>
          </form>
          <p class="mv-aviso">Asistente de IA: puede equivocarse y no reemplaza la consulta médica. Emergencias: 107.
            <a href="${BASE}/privacidad.php#pv-ia" target="_blank" rel="noopener">Privacidad</a></p>
        </div>
      </div>`;
    document.body.appendChild(raiz);
    lista = raiz.querySelector('.mv-mensajes');
    lienzo = raiz.querySelector('.mv-lienzo');
    estadoTxt = raiz.querySelector('.mv-estado');
    btnHablar = raiz.querySelector('.mv-hablar');
    btnHablarTxt = raiz.querySelector('.mv-hablar-txt');
    form = raiz.querySelector('.mv-form');
    input = form.querySelector('input');
    zonaFoto = raiz.querySelector('.mv-foto');

    raiz.querySelector('.mv-cerrar').addEventListener('click', cerrar);
    raiz.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
    btnHablar.addEventListener('click', () => (voz.conv ? terminarVoz() : iniciarVoz()));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = input.value.trim();
      if (!t) return;
      if (!voz.conv) { nota('Tocá <strong>🎤 Hablar con Mosqui</strong> para empezar la conversación.'); return; }
      input.value = '';
      agregar('usuario', t);
      try { voz.conv.sendUserMessage(t); } catch { nota('⚠️ No se pudo enviar. Probá de nuevo.'); }
    });
  }

  function agregar(rol, texto) {
    const div = document.createElement('div');
    div.className = 'mv-msg mv-' + rol;
    div.textContent = texto;
    lista.appendChild(div);
    lista.scrollTop = lista.scrollHeight;
  }
  function nota(html) {
    const p = document.createElement('p');
    p.className = 'mv-nota';
    p.innerHTML = html;
    lista.appendChild(p);
    lista.scrollTop = lista.scrollHeight;
  }

  /* ---------- Figura 3D ---------- */
  let figura = null, cargando = null;
  function cargarFigura() {
    if (figura || cargando) return cargando;
    cargando = import(BASE + '/assets/js/mosqui-3d.js?v=' + V)
      .then((m) => m.crearMosqui3D(lienzo, { logo: BASE + '/assets/img/logo-mosqui-parche.webp' }))
      .then((f) => { figura = f; raiz.classList.add('con-3d'); f.presentarse(); return f; })
      .catch((e) => { console.warn('Mosqui 3D no disponible', e); raiz.classList.add('sin-3d'); return null; });
    return cargando;
  }
  const gesto = (fn) => { try { figura && fn(figura); } catch {} };

  /* ---------- Datos de la página ---------- */
  let catalogo = null;
  async function cargarCatalogo() {
    if (catalogo) return catalogo;
    const [t, b] = await Promise.all([fetch(API + 'tipos').then((r) => r.json()), fetch(API + 'barrios').then((r) => r.json())]);
    catalogo = { tipos: t.data || [], barrios: b.data || [] };
    return catalogo;
  }
  function buscarEn(items, nombre) {
    const n = norm(nombre);
    if (!n) return null;
    let mejor = items.find((x) => norm(x.nombre) === n) || items.find((x) => norm(x.nombre).includes(n) || n.includes(norm(x.nombre)));
    if (mejor) return mejor;
    const pal = n.split(' ').filter((w) => w.length > 2);
    let max = 0;
    items.forEach((x) => { const k = pal.filter((w) => norm(x.nombre).includes(w)).length; if (k > max) { max = k; mejor = x; } });
    return max ? mejor : null;
  }
  function cargarScript(src, listo) {
    return new Promise((ok) => {
      if (listo()) return ok();
      const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => ok();
      document.head.appendChild(s);
    });
  }

  /* ---------- Foto del criadero (cámara o galería) ---------- */
  let foto = null;   // data URL JPEG confirmada por el vecino
  const LADO_MAX = 1280, PESO_OBJETIVO = 350 * 1024;
  function cargarImagen(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagen')); };
      im.src = url;
    });
  }
  async function comprimir(file) {
    const fuente = await cargarImagen(file);
    let lado = LADO_MAX, calidad = 0.75, blob = null;
    for (let i = 0; i < 6; i++) {
      const k = Math.min(1, lado / Math.max(fuente.width, fuente.height));
      const c = document.createElement('canvas');
      c.width = Math.round(fuente.width * k); c.height = Math.round(fuente.height * k);
      c.getContext('2d').drawImage(fuente, 0, 0, c.width, c.height);
      blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', calidad));
      if (blob && blob.size <= PESO_OBJETIVO) break;
      if (calidad > 0.55) calidad -= 0.1; else lado = Math.round(lado * 0.8);
    }
    if (!blob) throw new Error('foto');
    return await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  }

  // Muestra el aviso y los botones; se resuelve cuando el vecino confirma la foto o elige seguir sin foto.
  function pedirFoto() {
    return new Promise((resolver) => {
      let candidata = null, respondido = false;
      // Si el agente ya dejó de esperar (más de 2 minutos), el resultado se le avisa como contexto.
      const terminar = (texto) => {
        zonaFoto.hidden = true; zonaFoto.innerHTML = '';
        if (!respondido) { respondido = true; resolver(texto); return; }
        try { voz.conv && voz.conv.sendContextualUpdate(texto); } catch {}
      };
      zonaFoto.hidden = false;
      zonaFoto.innerHTML = `
        <p class="mv-foto-aviso"><strong>📷 Antes de la foto:</strong> sacale foto <strong>solo al criadero</strong>, sin caras de personas,
          patentes ni el interior de las casas. La foto se guarda junto al reporte y <strong>solo la ve el equipo municipal</strong>.</p>
        <div class="mv-foto-vista" hidden><img alt="Foto elegida para el reporte"></div>
        <div class="mv-foto-botones">
          <button type="button" data-a="camara">📷 Sacar foto</button>
          <button type="button" data-a="galeria">🖼️ Elegir de la galería</button>
          <button type="button" data-a="confirmar" class="mv-primario" hidden>✅ Adjuntar esta foto</button>
          <button type="button" data-a="sin" class="mv-secundario">Seguir sin foto</button>
        </div>
        <p class="mv-foto-estado" aria-live="polite"></p>
        <input type="file" accept="image/*" capture="environment" hidden data-in="camara">
        <input type="file" accept="image/*" hidden data-in="galeria">`;
      const estado = zonaFoto.querySelector('.mv-foto-estado');
      const vista = zonaFoto.querySelector('.mv-foto-vista');
      const btnConfirmar = zonaFoto.querySelector('[data-a="confirmar"]');
      const elegir = async (ev) => {
        const file = ev.target.files && ev.target.files[0];
        ev.target.value = '';
        if (!file) return;
        estado.textContent = '⏳ Preparando la foto…';
        try {
          candidata = await comprimir(file);
          vista.querySelector('img').src = candidata;
          vista.hidden = false; btnConfirmar.hidden = false;
          zonaFoto.querySelector('[data-a="camara"]').textContent = '📷 Sacar otra';
          estado.textContent = 'Revisá que no se vean caras, patentes ni el interior de una casa. Si está bien, tocá «Adjuntar esta foto».';
        } catch { estado.textContent = '⚠️ No se pudo usar esa foto. Probá con otra o seguí sin foto.'; }
      };
      zonaFoto.querySelectorAll('input[type=file]').forEach((i) => i.addEventListener('change', elegir));
      zonaFoto.addEventListener('click', (e) => {
        const a = e.target.closest('button')?.dataset.a;
        if (a === 'camara' || a === 'galeria') zonaFoto.querySelector(`[data-in="${a}"]`).click();
        if (a === 'confirmar' && candidata) {
          foto = candidata;
          nota('📷 Foto adjuntada. Se envía junto con el reporte, cuando aceptes el aviso de privacidad.');
          terminar('El vecino revisó y confirmó la foto. Se va a enviar junto con el reporte.');
        }
        if (a === 'sin') { foto = null; terminar('El vecino prefirió seguir sin foto.'); }
      });
      zonaFoto.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      // El agente espera hasta 2 minutos: antes de eso se le avisa que sigue eligiendo (los botones quedan)
      setTimeout(() => {
        if (!respondido && !zonaFoto.hidden) { respondido = true; resolver('El vecino todavía está eligiendo la foto. Preguntale si ya está o si prefiere seguir sin foto; cuando confirme, te va a llegar un aviso.'); }
      }, 110000);
    });
  }

  /* ---------- Herramientas del agente ---------- */
  let ubicacion = null;
  const enviados = new Map();
  const herramientas = {
    async mi_ubicacion() {
      if (!('geolocation' in navigator) || !window.isSecureContext) return 'Este navegador no puede dar la ubicación. Pedile al vecino la dirección.';
      await cargarScript(BASE + '/assets/js/geo.js', () => window.CaszaGeo);
      nota('📍 Pidiendo tu ubicación al celular…');
      const pos = await new Promise((ok) => navigator.geolocation.getCurrentPosition(
        (p) => ok(p), () => ok(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }));
      if (!pos) return 'El vecino no dio permiso o no se pudo obtener la ubicación. Pedile la dirección.';
      const { latitude: lat, longitude: lng } = pos.coords;
      const G = window.CaszaGeo;
      if (G && !G.dentroDeZona(lat, lng)) return 'La ubicación queda fuera de El Colorado. Pedile al vecino la dirección del criadero.';
      ubicacion = { lat, lng };
      const { barrios } = await cargarCatalogo();
      const b = G ? G.barrioMasCercano(lat, lng, barrios) : null;
      nota('📍 Ubicación tomada. La ubicación exacta solo la ve el equipo municipal.');
      return b ? `Ubicación tomada. El barrio más cercano es ${b.nombre}. Confirmalo con el vecino y pedile una referencia corta.`
        : 'Ubicación tomada, pero no pude calcular el barrio. Preguntale el barrio al vecino.';
    },
    async buscar_barrio({ calle } = {}) {
      await cargarScript(BASE + '/assets/js/calles.js', () => window.CALLES_POR_BARRIO);
      const C = window.CALLES_POR_BARRIO || {};
      const n = norm(calle).replace(/^(calle|avenida|av|pasaje)\s+/, '');
      if (!n) return 'Falta el nombre de la calle.';
      const hallados = Object.keys(C).filter((b) => C[b].some((c) => { const x = norm(c).replace(/^(av|avenida)\s+/, ''); return x === n || x.includes(n) || n.includes(x); }));
      if (!hallados.length) return `No encontré la calle ${calle} en el plano. Preguntale al vecino en qué barrio está.`;
      if (hallados.length === 1) return `La calle ${calle} está en el barrio ${hallados[0]}. Confirmalo con el vecino.`;
      return `La calle ${calle} pasa por varios barrios: ${hallados.join(', ')}. Preguntale al vecino cuál es.`;
    },
    async pedir_foto() {
      gesto((f) => f.setEstado('escuchando'));
      return await pedirFoto();
    },
    async crear_reporte(p = {}) {
      if (p.acepta_privacidad !== true) return 'No se envió: el vecino todavía no aceptó el aviso de privacidad.';
      const { tipos, barrios } = await cargarCatalogo();
      const tipo = buscarEn(tipos, p.tipo), barrio = buscarEn(barrios, p.barrio);
      if (!tipo) return `No reconocí el tipo "${p.tipo}". Usá uno de los 6 tipos de la lista.`;
      if (!barrio) return `No encontré el barrio "${p.barrio}". Preguntale de nuevo el barrio al vecino.`;
      const referencia = String(p.referencia || '').trim().slice(0, 160);
      const descripcion = String(p.descripcion || '').trim() || `${tipo.nombre} reportado por voz.`;
      const clave = [tipo.id, barrio.id, norm(referencia), norm(descripcion)].join('|');
      if (enviados.has(clave)) return `Este reporte ya estaba guardado con el número ${enviados.get(clave)}.`;
      const cuerpo = {
        tipo_id: Number(tipo.id), barrio_id: Number(barrio.id),
        titulo: `${tipo.nombre}${referencia ? ' en ' + referencia : ''}`.slice(0, 120),
        descripcion: descripcion + ' (Cargado hablando con Mosqui.)',
        referencia, acepta: true,
        cliente_id: (crypto.randomUUID ? crypto.randomUUID() : 'voz-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10)).slice(0, 40),
      };
      if (p.usar_ubicacion && ubicacion) { cuerpo.lat = ubicacion.lat; cuerpo.lng = ubicacion.lng; }
      if (foto) cuerpo.foto = foto;
      gesto((f) => f.setEstado('pensando'));
      try {
        const r = await fetch(API + 'reportes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
        const d = await r.json();
        if (!d.ok) return `No se pudo guardar: ${d.error || 'error del servidor'}. Explicale al vecino y ofrecé corregir el dato.`;
        const id = d.data && d.data.id;
        enviados.set(clave, id);
        tarjeta(id, tipo, barrio, referencia, descripcion, !!cuerpo.lat, !!cuerpo.foto);
        foto = null;
        gesto((f) => f.festejar());
        return `Reporte guardado. Número de reporte: ${id}. Decíselo al vecino.`;
      } catch {
        return 'No hubo conexión con la página. Ofrecé reintentar o usar el formulario.';
      }
    },
  };

  function tarjeta(id, tipo, barrio, ref, desc, conGps, conFoto) {
    const div = document.createElement('div');
    div.className = 'mv-tarjeta';
    div.innerHTML = `<strong>✅ Reporte N.º ${esc(id)}</strong>
      <dl><dt>Criadero</dt><dd>${esc(tipo.icono || '')} ${esc(tipo.nombre)}</dd>
      <dt>Barrio</dt><dd>${esc(barrio.nombre)}</dd>
      ${ref ? `<dt>Referencia</dt><dd>${esc(ref)}</dd>` : ''}
      <dt>Descripción</dt><dd>${esc(desc)}</dd>
      <dt>Foto</dt><dd>${conFoto ? 'Sí (solo la ve el equipo municipal)' : 'Sin foto'}</dd>
      <dt>Ubicación</dt><dd>${conGps ? 'Con GPS (solo la ve el equipo municipal)' : 'Sin GPS'}</dd></dl>
      <small>Guardá el número: el equipo lo va a revisar.</small>`;
    lista.appendChild(div);
    lista.scrollTop = lista.scrollHeight;
  }

  /* ---------- Conversación por voz ---------- */
  const voz = { conv: null, conectando: false, avisado: false };
  async function cargarSDK() {
    for (const url of SDK_URLS) {
      try { const m = await import(url); if (m.Conversation) return m; } catch (e) { console.warn('SDK de voz no disponible en', url, e); }
    }
    throw new Error('sdk');
  }
  function ponerEstado(e) {
    const textos = { conectando: 'Conectando…', escuchando: '👂 Te escucho', hablando: '🗣️ Hablando' };
    estadoTxt.textContent = textos[e] || '';
    gesto((f) => f.setEstado(e === 'hablando' ? 'hablando' : e === 'escuchando' ? 'escuchando' : 'reposo'));
  }
  async function iniciarVoz() {
    if (voz.conv || voz.conectando) return;
    voz.conectando = true; btnHablar.disabled = true; ponerEstado('conectando');
    try {
      // El micrófono se pide primero, mientras sigue vivo el toque de la persona
      try { await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch { nota('🎤 Para hablar con Mosqui hace falta permitir el micrófono (en el candado de la barra de direcciones). También podés escribirle abajo cuando empiece la charla.'); throw new Error('mic'); }
      if (!voz.avisado) {
        voz.avisado = true;
        nota('🔒 Tu voz se procesa con <strong>ElevenLabs</strong> para entenderte y responderte. No se guarda el audio; la transcripción se borra a los 30 días. No digas datos personales.');
      }
      await cargarFigura();
      const { Conversation } = await cargarSDK();
      voz.conv = await Conversation.startSession({
        agentId: AGENTE,
        connectionType: 'websocket',
        clientTools: herramientas,
        onConnect: () => {
          ponerEstado('escuchando');
          btnHablar.setAttribute('aria-pressed', 'true'); btnHablarTxt.textContent = 'Terminar';
          gesto((f) => f.setFuenteVoz(() => (voz.conv && voz.conv.getOutputVolume ? voz.conv.getOutputVolume() : 0)));
        },
        onDisconnect: () => terminarUI(),
        onError: (e) => { console.error(e); nota('⚠️ Se cortó la conversación. Tocá «Hablar con Mosqui» para volver a empezar.'); },
        onModeChange: ({ mode }) => ponerEstado(mode === 'speaking' ? 'hablando' : 'escuchando'),
        onMessage: (m) => {
          const quien = m.source || m.role, txt = (m.message || m.text || '').trim();
          if (txt) agregar(quien === 'ai' || quien === 'agent' ? 'bot' : 'usuario', txt);
        },
      });
    } catch (e) {
      if (e.message !== 'mic') nota(e.message === 'sdk' ? '⚠️ No cargó la voz (revisá la conexión).' : '⚠️ No se pudo conectar la voz ahora. Probá de nuevo en un momento.');
      terminarUI();
    } finally { voz.conectando = false; btnHablar.disabled = false; }
  }
  function terminarUI() {
    voz.conv = null; ponerEstado('');
    btnHablar.setAttribute('aria-pressed', 'false'); btnHablarTxt.textContent = 'Hablar con Mosqui';
    gesto((f) => f.setFuenteVoz(null));
    if (!zonaFoto.hidden) { zonaFoto.hidden = true; zonaFoto.innerHTML = ''; }
  }
  async function terminarVoz() { const c = voz.conv; terminarUI(); try { await c?.endSession(); } catch {} }

  /* ---------- Abrir y cerrar ---------- */
  let foco = null;
  function abrir(opciones = {}) {
    construir();
    foco = document.activeElement;
    raiz.hidden = false;
    document.documentElement.classList.add('con-mosqui-voz');
    cargarFigura().then(() => gesto((f) => { f.reanudar(); }));
    raiz.querySelector('.mv-cerrar').focus({ preventScroll: true });
    if (opciones.hablar !== false) iniciarVoz();
  }
  function cerrar() {
    if (voz.conv) terminarVoz();
    raiz.hidden = true;
    document.documentElement.classList.remove('con-mosqui-voz');
    gesto((f) => f.pausar());
    if (foco && foco.isConnected) foco.focus({ preventScroll: true });
  }

  window.MosquiVoz = { abrir, cerrar, _herramientas: herramientas };
})();
