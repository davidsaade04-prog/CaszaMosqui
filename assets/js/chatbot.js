/* ============================================================
   CaszaMosqui — Chatbot "Mosqui" (ventana flotante)
   Se incluye en cualquier página con:
     <link rel="stylesheet" href=".../assets/css/chatbot.css">
     <script>window.BASE_URL = '...';</script>
     <script src=".../assets/js/chatbot.js"></script>
   Escrito: habla con api/chat.php (base propia + IA opcional).
   Voz: Mosqui 3D (assets/js/mosqui-3d.js) conversa con un agente de ElevenLabs
   y puede cargar reportes hablando (herramientas del navegador más abajo).
   ============================================================ */
(function () {
  const BASE = (window.CHAT_BASE_URL ?? window.BASE_URL ?? '.');
  const SUGERENCIAS_INICIALES = [
    '¿Cuáles son los síntomas del dengue?',
    '¿Qué hago si tengo fiebre?',
    '¿Cómo elimino criaderos en mi casa?',
    '¿Qué repelente conviene usar?',
  ];
  // Agente de voz de ElevenLabs (público). Se puede cambiar con window.MOSQUI_AGENTE.
  const AGENTE = window.MOSQUI_AGENTE || 'agent_7301m8qea2tee2jreazxgc0pmt4w';
  const SDK_URLS = ['https://cdn.jsdelivr.net/npm/@elevenlabs/client@1.26.0/+esm', 'https://esm.sh/@elevenlabs/client@1.26.0'];
  const API = BASE + '/api/index.php?route=';
  const historial = [];   // [{rol:'usuario'|'bot', texto}]
  let enviando = false;

  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Formato simple y seguro: primero se escapa todo, después **negrita**, *cursiva* y listas
  function formatear(texto) {
    const lineas = esc(texto).split('\n');
    let html = '', enLista = null;
    const cerrar = () => { if (enLista) { html += `</${enLista}>`; enLista = null; } };
    for (let l of lineas) {
      l = l.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
      const ul = l.match(/^\s*[-•]\s+(.*)$/), ol = l.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ul || ol) {
        const tipo = ul ? 'ul' : 'ol';
        if (enLista !== tipo) { cerrar(); html += `<${tipo}>`; enLista = tipo; }
        html += `<li>${(ul || ol)[1]}</li>`;
      } else {
        cerrar();
        if (l.trim()) html += `<p>${l}</p>`;
      }
    }
    cerrar();
    return html;
  }

  /* ---------- Estructura ---------- */
  const raiz = document.createElement('div');
  raiz.className = 'mosqui';
  raiz.innerHTML = `
    <button type="button" class="mosqui-lanzador" aria-expanded="false" aria-controls="mosqui-panel">
      <span class="mosqui-lanzador-ico con-cara" aria-hidden="true">🦟</span>
      <span class="mosqui-lanzador-txt">¿Dudas? Preguntale a Mosqui</span>
    </button>
    <section class="mosqui-panel" id="mosqui-panel" role="dialog" aria-label="Mosqui, el fumigador de CaszaMosqui" hidden>
      <header class="mosqui-cabecera">
        <span class="mosqui-avatar" aria-hidden="true">🦟</span>
        <div>
          <strong>Mosqui</strong>
          <small>El fumigador de CaszaMosqui · hablá o escribí</small>
        </div>
        <button type="button" class="mosqui-cerrar" aria-label="Cerrar">✕</button>
      </header>
      <div class="mosqui-escenario">
        <div class="mosqui-lienzo"></div>
        <span class="mosqui-estado" aria-live="polite"></span>
        <button type="button" class="mosqui-hablar" aria-pressed="false">
          <span aria-hidden="true">🎤</span> <span class="mosqui-hablar-txt">Hablar con Mosqui</span>
        </button>
      </div>
      <div class="mosqui-mensajes" aria-live="polite"></div>
      <div class="mosqui-sugerencias"></div>
      <form class="mosqui-form">
        <input type="text" name="mensaje" maxlength="500" autocomplete="off"
               placeholder="Escribí tu pregunta…" aria-label="Tu pregunta">
        <button type="submit" aria-label="Enviar">➤</button>
      </form>
      <p class="mosqui-aviso">Información general: no reemplaza la consulta médica. Emergencias: 107.</p>
    </section>`;
  document.body.appendChild(raiz);

  const lanzador = raiz.querySelector('.mosqui-lanzador');
  const panel = raiz.querySelector('.mosqui-panel');
  const lista = raiz.querySelector('.mosqui-mensajes');
  const sugerencias = raiz.querySelector('.mosqui-sugerencias');
  const form = raiz.querySelector('.mosqui-form');
  const input = form.querySelector('input');
  const lienzo = raiz.querySelector('.mosqui-lienzo');
  const estadoTxt = raiz.querySelector('.mosqui-estado');
  const btnHablar = raiz.querySelector('.mosqui-hablar');
  const btnHablarTxt = btnHablar.querySelector('.mosqui-hablar-txt');

  function agregar(rol, texto, fuente) {
    const div = document.createElement('div');
    div.className = `mosqui-msg mosqui-${rol}`;
    div.innerHTML = rol === 'bot' ? formatear(texto) : `<p>${esc(texto)}</p>`;
    if (rol === 'bot' && fuente === 'ia') {
      div.insertAdjacentHTML('beforeend', '<span class="mosqui-fuente">✨ Respuesta generada con IA</span>');
    }
    if (fuente === 'voz') div.classList.add('mosqui-de-voz');
    lista.appendChild(div);
    lista.scrollTop = lista.scrollHeight;
    historial.push({ rol, texto });
    return div;
  }
  function nota(html) {
    const p = document.createElement('p');
    p.className = 'mosqui-nota';
    p.innerHTML = html;
    lista.appendChild(p);
    lista.scrollTop = lista.scrollHeight;
  }

  function mostrarSugerencias(items) {
    sugerencias.innerHTML = (items || []).map((s) => `<button type="button">${esc(s)}</button>`).join('');
    lista.scrollTop = lista.scrollHeight;   // que la última respuesta no quede tapada
  }

  function escribiendo(on) {
    let el = lista.querySelector('.mosqui-escribiendo');
    if (on && !el) {
      el = document.createElement('div');
      el.className = 'mosqui-msg mosqui-bot mosqui-escribiendo';
      el.innerHTML = '<span></span><span></span><span></span>';
      lista.appendChild(el);
      lista.scrollTop = lista.scrollHeight;
    } else if (!on && el) {
      el.remove();
    }
  }

  /* ---------- Figura 3D (se carga al abrir por primera vez) ---------- */
  let figura = null, cargandoFigura = null;
  function cargarFigura() {
    if (figura || cargandoFigura) return cargandoFigura;
    cargandoFigura = import(BASE + '/assets/js/mosqui-3d.js?v=20261130-fumigador')
      .then((m) => m.crearMosqui3D(lienzo, { logo: BASE + '/assets/img/logo-mosqui-parche.webp' }))
      .then((f) => { figura = f; raiz.classList.add('con-3d'); f.presentarse(); return f; })
      .catch((e) => { console.warn('Mosqui 3D no disponible; queda el ícono.', e); raiz.classList.add('sin-3d'); return null; });
    return cargandoFigura;
  }
  const gesto = (fn) => { try { figura && fn(figura); } catch {} };

  /* ---------- Chat escrito (base verificada + IA) ---------- */
  async function preguntar(texto) {
    texto = texto.trim();
    if (!texto || enviando) return;
    if (voz.conv) { enviarAlAgente(texto); return; }   // con la voz activa, lo escrito va al agente
    if (/^📍|report(ar|e)\b.*(hablando|voz)/i.test(texto)) { iniciarVoz(); return; }
    enviando = true;
    form.querySelector('button').disabled = true;
    mostrarSugerencias([]);
    const previo = historial.slice(-6);
    agregar('usuario', texto);
    input.value = '';
    escribiendo(true);
    gesto((f) => f.setEstado('pensando'));
    try {
      const r = await fetch(BASE + '/api/chat.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: texto, historial: previo }),
      });
      const d = await r.json();
      escribiendo(false);
      if (!d.ok) throw new Error(d.error || 'Error');
      agregar('bot', d.respuesta, d.fuente);
      gesto((f) => { f.setEstado('reposo'); f.hablarSimulado(Math.min(4000, d.respuesta.length * 28)); });
      mostrarSugerencias(d.sugerencias || []);
    } catch (e) {
      escribiendo(false);
      gesto((f) => f.setEstado('reposo'));
      agregar('bot', 'Uy, no pude responder ahora 😕. Probá de nuevo en un momento.');
    } finally {
      enviando = false;
      form.querySelector('button').disabled = false;
      if (!matchMedia('(pointer: coarse)').matches) input.focus();
    }
  }

  /* ---------- Herramientas que el agente de voz usa en el navegador ---------- */
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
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
    // Coincidencia por palabras (por ejemplo "quinientas viviendas" no; "500 viviendas" sí)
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

  let ubicacion = null;     // {lat, lng}: solo se manda si el vecino quiso compartirla
  const enviados = new Map();   // evita guardar dos veces el mismo reporte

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
      nota('📍 Ubicación tomada. La ubicación exacta solo la ve el equipo administrador.');
      return b ? `Ubicación tomada. El barrio más cercano es ${b.nombre}. Confirmalo con el vecino y pedile una referencia corta.`
        : 'Ubicación tomada, pero no pude calcular el barrio. Preguntale el barrio al vecino.';
    },
    async buscar_barrio({ calle } = {}) {
      await cargarScript(BASE + '/assets/js/calles.js', () => window.CALLES_POR_BARRIO);
      const C = window.CALLES_POR_BARRIO || {};
      const n = norm(calle).replace(/^(calle|avenida|av|pasaje)\s+/, '');
      if (!n) return 'Falta el nombre de la calle.';
      const encontrados = Object.keys(C).filter((b) => C[b].some((c) => { const x = norm(c).replace(/^(av|avenida)\s+/, ''); return x === n || x.includes(n) || n.includes(x); }));
      if (!encontrados.length) return `No encontré la calle ${calle} en el plano. Preguntale al vecino en qué barrio está.`;
      if (encontrados.length === 1) return `La calle ${calle} está en el barrio ${encontrados[0]}. Confirmalo con el vecino.`;
      return `La calle ${calle} pasa por varios barrios: ${encontrados.join(', ')}. Preguntale al vecino cuál es.`;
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
      gesto((f) => f.setEstado('pensando'));
      try {
        const r = await fetch(API + 'reportes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
        const d = await r.json();
        if (!d.ok) return `No se pudo guardar: ${d.error || 'error del servidor'}. Explicale al vecino y ofrecé corregir el dato.`;
        const id = d.data && d.data.id;
        enviados.set(clave, id);
        tarjetaReporte(id, tipo, barrio, referencia, descripcion, !!cuerpo.lat);
        gesto((f) => f.festejar());
        document.dispatchEvent(new CustomEvent('casza:reporte-creado', { detail: { id } }));
        return `Reporte guardado. Número de reporte: ${id}. Decíselo al vecino.`;
      } catch (e) {
        return 'No hubo conexión con la página. Ofrecé reintentar o usar el formulario.';
      }
    },
  };

  function tarjetaReporte(id, tipo, barrio, ref, desc, conGps) {
    const div = document.createElement('div');
    div.className = 'mosqui-tarjeta';
    div.innerHTML = `<strong>✅ Reporte N.º ${esc(id)}</strong>
      <dl><dt>Criadero</dt><dd>${esc(tipo.icono || '')} ${esc(tipo.nombre)}</dd>
      <dt>Barrio</dt><dd>${esc(barrio.nombre)}</dd>
      ${ref ? `<dt>Referencia</dt><dd>${esc(ref)}</dd>` : ''}
      <dt>Descripción</dt><dd>${esc(desc)}</dd>
      <dt>Ubicación</dt><dd>${conGps ? 'Con GPS (solo la ve el equipo)' : 'Sin GPS'}</dd></dl>
      <small>Guardá el número: el equipo lo va a revisar.</small>`;
    lista.appendChild(div);
    lista.scrollTop = lista.scrollHeight;
  }

  /* ---------- Conversación por voz (ElevenLabs) ---------- */
  const voz = { conv: null, conectando: false };
  async function cargarSDK() {
    for (const url of SDK_URLS) {
      try { const m = await import(url); if (m.Conversation) return m; } catch (e) { console.warn('SDK de voz no disponible en', url, e); }
    }
    throw new Error('sdk');
  }
  function ponerEstado(e) {
    const textos = { conectando: 'Conectando…', escuchando: '👂 Te escucho', hablando: '🗣️ Hablando', inactivo: '' };
    estadoTxt.textContent = textos[e] ?? '';
    raiz.classList.toggle('en-voz', e === 'escuchando' || e === 'hablando');
    gesto((f) => f.setEstado(e === 'hablando' ? 'hablando' : e === 'escuchando' ? 'escuchando' : 'reposo'));
  }
  async function iniciarVoz() {
    if (voz.conv || voz.conectando) return;
    voz.conectando = true; btnHablar.disabled = true; ponerEstado('conectando');
    await cargarFigura();
    try {
      try { await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch { nota('🎤 Para hablar con Mosqui hace falta permitir el micrófono (en el candado de la barra de direcciones). También podés escribir.'); throw new Error('mic'); }
      if (!voz.avisado) {
        voz.avisado = true;
        nota('🔒 En la conversación por voz, tu voz se procesa con <strong>ElevenLabs</strong> para entenderte y responderte. No se guarda el audio; la transcripción se borra a los 30 días. No digas datos personales. <a href="' + BASE + '/privacidad.php#pv-ia" target="_blank" rel="noopener">Privacidad</a>');
      }
      const { Conversation } = await cargarSDK();
      voz.conv = await Conversation.startSession({
        agentId: AGENTE,
        connectionType: 'websocket',
        clientTools: herramientas,
        onConnect: () => {
          ponerEstado('escuchando');
          btnHablar.setAttribute('aria-pressed', 'true'); btnHablarTxt.textContent = 'Terminar';
          input.placeholder = 'También podés escribirle a Mosqui…';
          gesto((f) => f.setFuenteVoz(() => voz.conv && voz.conv.getOutputVolume ? voz.conv.getOutputVolume() : 0));
        },
        onDisconnect: () => terminarUI(),
        onError: (e) => { console.error(e); nota('⚠️ Se cortó la conversación por voz. Tocá «Hablar con Mosqui» para volver a empezar.'); },
        onModeChange: ({ mode }) => ponerEstado(mode === 'speaking' ? 'hablando' : 'escuchando'),
        onMessage: (m) => {
          const quien = m.source || m.role, txt = (m.message || m.text || '').trim();
          if (!txt) return;
          agregar(quien === 'ai' || quien === 'agent' ? 'bot' : 'usuario', txt, 'voz');
        },
      });
      mostrarSugerencias([]);
    } catch (e) {
      if (e.message !== 'mic') nota(e.message === 'sdk' ? '⚠️ No cargó la voz (revisá la conexión). Podés seguir escribiendo.' : '⚠️ No se pudo conectar la voz ahora. Podés seguir escribiendo.');
      terminarUI();
    } finally { voz.conectando = false; btnHablar.disabled = false; }
  }
  function terminarUI() {
    voz.conv = null; ponerEstado('inactivo');
    btnHablar.setAttribute('aria-pressed', 'false'); btnHablarTxt.textContent = 'Hablar con Mosqui';
    input.placeholder = 'Escribí tu pregunta…';
    gesto((f) => f.setFuenteVoz(null));
  }
  async function terminarVoz() { const c = voz.conv; terminarUI(); try { await c?.endSession(); } catch {} }
  function enviarAlAgente(texto) {
    input.value = '';
    agregar('usuario', texto, 'voz');
    try { voz.conv.sendUserMessage(texto); } catch { nota('⚠️ No se pudo enviar. Probá de nuevo.'); }
  }
  btnHablar.addEventListener('click', () => (voz.conv ? terminarVoz() : iniciarVoz()));

  /* ---------- Abrir y cerrar ---------- */
  function abrir(on) {
    panel.hidden = !on;
    raiz.classList.toggle('abierto', on);
    lanzador.setAttribute('aria-expanded', String(on));
    if (on) {
      cargarFigura();
      gesto((f) => { f.reanudar(); f.saludar(); });
      if (!lista.children.length) {
        agregar('bot', '¡Hola! Soy **Mosqui**, el fumigador de CaszaMosqui 🦟. Tocá **🎤 Hablar con Mosqui** para conversar conmigo o **cargar un reporte de un criadero hablando**, o escribime tu pregunta sobre **dengue, zika y chikungunya**.');
        // Transparencia (UNESCO 2021 / Ley 25.326): de dónde salen las respuestas y qué no escribir
        const aviso = document.createElement('p');
        aviso.className = 'mosqui-transparencia';
        aviso.innerHTML = 'ℹ️ Por escrito respondo con información verificada por el equipo; si no la encuentro, consulto a una IA (Claude, de Anthropic) y lo marco con ✨. '
          + 'Por voz uso un asistente de IA (ElevenLabs) con la misma información. '
          + 'Puedo equivocarme y no reemplazo la consulta médica. <strong>No digas ni escribas datos personales.</strong> '
          + '<a href="' + BASE + '/privacidad.php#pv-ia" target="_blank" rel="noopener">Privacidad</a>';
        lista.appendChild(aviso);
        mostrarSugerencias(['📍 Reportar un criadero hablando', ...SUGERENCIAS_INICIALES]);
      }
      if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => input.focus(), 50);
    } else {
      if (voz.conv) terminarVoz();
      gesto((f) => f.pausar());
    }
  }

  lanzador.addEventListener('click', () => abrir(panel.hidden));
  raiz.querySelector('.mosqui-cerrar').addEventListener('click', () => abrir(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) abrir(false); });
  form.addEventListener('submit', (e) => { e.preventDefault(); preguntar(input.value); });
  sugerencias.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) preguntar(b.textContent);
  });

  // Permite abrir el chat desde cualquier botón/enlace con data-abrir-chat
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-abrir-chat]')) { e.preventDefault(); abrir(true); }
  });
  window.abrirMosqui = () => abrir(true);
})();
