<?php
/**
 * CaszaMosqui — Pantalla de bienvenida: el logo y la elección de modo (normal o inmersivo)
 * o hablar con Mosqui, el fumigador 3D que conversa por voz (assets/js/mosqui-voz.js).
 * Se muestra cada vez que alguien entra a la página desde afuera (otro sitio, un link,
 * la app instalada o escribiendo la dirección). No aparece al volver al inicio desde otra
 * sección de CaszaMosqui ni con ?modo=normal (el botón "Modo normal" del modo inmersivo).
 * Sin JavaScript también funciona: las dos opciones son enlaces.
 */
if (($_GET['modo'] ?? '') === 'normal') return;

/** Mosquito dibujado (original), con alas que aletean. */
$mosquito = '<svg viewBox="0 0 64 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round">'
    . '<path class="ala ala-a" d="M30 18 C24 4 12 2 8 6 C14 12 22 16 30 18Z" fill="currentColor" fill-opacity=".18" stroke-width="1.2"/>'
    . '<path class="ala ala-b" d="M32 18 C30 6 22 0 17 2 C20 9 26 15 32 18Z" fill="currentColor" fill-opacity=".14" stroke-width="1.2"/>'
    . '<path d="M14 21 L44 19" stroke-width="3.2"/><circle cx="47" cy="18.6" r="3" fill="currentColor" stroke="none"/>'
    . '<path d="M50 18 L61 15" stroke-width="1.3"/>'
    . '<path d="M24 21 L18 32 L14 36 M30 21 L28 33 L26 38 M36 20 L40 31 L44 35" stroke-width="1.1"/></g></svg>';
?>
<div class="bienvenida" data-js-bienvenida role="dialog" aria-modal="true" aria-labelledby="bienvenida-titulo">
  <script>
    // Decidir antes de que se pinte: si viene de otra sección de CaszaMosqui, no preguntar.
    (function () {
      var d = document.querySelector('[data-js-bienvenida]');
      var interno = false;
      try { interno = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
      if (interno) { d.remove(); return; }
      document.documentElement.classList.add('con-bienvenida');
    })();
  </script>
  <div class="bv-fondo" aria-hidden="true"><span class="bv-piso"></span><span class="bv-luz"></span></div>
  <span class="bv-mosquito bv-mosquito-1" aria-hidden="true"><?= $mosquito ?></span>
  <span class="bv-mosquito bv-mosquito-2" aria-hidden="true"><?= $mosquito ?></span>

  <div class="bv-contenido">
    <div class="bv-logo">
      <img src="<?= e(BASE_URL) ?>/assets/img/logo-casza-hero.webp" alt="CaszaMosqui" width="1172" height="896" fetchpriority="high">
      <span class="bv-brillo" aria-hidden="true"></span>
    </div>
    <p class="bv-ceja">El Colorado, Formosa</p>
    <h1 id="bienvenida-titulo">¿Cómo querés recorrer CaszaMosqui?</h1>

    <div class="bv-opciones">
      <a class="bv-opcion" href="<?= e(BASE_URL) ?>/?modo=normal" data-js-modo-normal>
        <span class="bv-opcion-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M8 13h8M8 16.5h5"/></svg>
        </span>
        <span class="bv-opcion-txt">
          <strong>Modo normal</strong>
          <span>La página de siempre: mapa de riesgo, reportes y toda la información, ordenada para leer.</span>
        </span>
        <span class="bv-flecha" aria-hidden="true">→</span>
      </a>
      <a class="bv-opcion bv-opcion-3d" href="<?= e(BASE_URL) ?>/inmersivo.php" data-js-modo-inmersivo>
        <span class="bv-nuevo">Nuevo</span>
        <span class="bv-opcion-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9z"/><path d="M3.5 7.5 12 12.2l8.5-4.7M12 12.2v9"/></svg>
        </span>
        <span class="bv-opcion-txt">
          <strong>Modo inmersivo</strong>
          <span>El Colorado en 3D: cada barrio es una torre de luz y tenés todas las opciones flotando sobre el mapa.</span>
        </span>
        <span class="bv-flecha" aria-hidden="true">→</span>
      </a>
      <a class="bv-opcion bv-opcion-mosqui" href="<?= e(BASE_URL) ?>/?modo=normal" data-js-modo-mosqui>
        <span class="bv-nuevo">Nuevo · por voz</span>
        <span class="bv-mosqui-figura" aria-hidden="true" data-js-bv-mosqui-3d>
          <img src="<?= e(BASE_URL) ?>/assets/img/logo-mosqui-parche.webp" alt="" width="314" height="384" loading="lazy">
        </span>
        <span class="bv-opcion-txt">
          <strong>Hablar con Mosqui</strong>
          <span>Charlá por voz con el fumigador de CaszaMosqui: sacate las dudas sobre el dengue o cargá un reporte hablando, con foto si querés.</span>
        </span>
        <span class="bv-flecha" aria-hidden="true">→</span>
      </a>
    </div>
    <p class="bv-pie">Podés cambiar de modo cuando quieras.</p>
  </div>
</div>
<script>
  (function () {
    var d = document.querySelector('[data-js-bienvenida]');
    if (!d || !d.isConnected) return;
    var html = document.documentElement;
    var normal = d.querySelector('[data-js-modo-normal]');
    var inmersivo = d.querySelector('[data-js-modo-inmersivo]');
    var mosqui = d.querySelector('[data-js-modo-mosqui]');
    var reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function entrarNormal(ev) {
      if (ev) ev.preventDefault();
      d.classList.add('saliendo');
      setTimeout(function () {
        if (figuraBv) { try { figuraBv.destruir(); } catch (e) {} figuraBv = null; }
        d.remove();
        html.classList.remove('con-bienvenida');
        var t = document.getElementById('hero-titulo');
        if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
      }, reducir ? 0 : 650);
    }
    normal.addEventListener('click', entrarNormal);
    d.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') entrarNormal(ev);
      if (ev.key === 'Tab') {               // el foco queda dentro de las dos opciones
        var a = [normal, inmersivo, mosqui], i = a.indexOf(document.activeElement);
        ev.preventDefault();
        a[(i + (ev.shiftKey ? a.length - 1 : 1)) % a.length].focus();
      }
    });
    // Ir al modo inmersivo con una transición de "entrada" al mapa
    inmersivo.addEventListener('click', function (ev) {
      if (reducir || ev.metaKey || ev.ctrlKey) return;
      ev.preventDefault();
      d.classList.add('al-3d');
      setTimeout(function () { location.href = inmersivo.href; }, 700);
    });
    // Precargar el motor 3D solo si la persona muestra interés en el modo inmersivo
    var precargado = false;
    function precargar() {
      if (precargado) return; precargado = true;
      ['/assets/vendor/three/three.module.min.js', '/assets/img/plano-holo.webp'].forEach(function (u) {
        var l = document.createElement('link'); l.rel = 'prefetch'; l.href = (window.BASE_URL || <?= json_encode(BASE_URL) ?>) + u; document.head.appendChild(l);
      });
    }
    ['pointerenter', 'focus', 'touchstart'].forEach(function (e) { inmersivo.addEventListener(e, precargar, { passive: true }); });
    // Hablar con Mosqui: el fumigador 3D saluda en la tarjeta; al tocarla se entra a la página
    // y se abre la conversación por voz (el Mosqui asistente de siempre sigue aparte).
    var base = window.BASE_URL || <?= json_encode(BASE_URL) ?>;
    var figuraBv = null, scriptVoz = null;
    function cargarVoz() {
      if (scriptVoz) return scriptVoz;
      scriptVoz = new Promise(function (ok, no) {
        if (window.MosquiVoz) return ok();
        var s = document.createElement('script'); s.src = base + '/assets/js/mosqui-voz.js?v=20261201-voz';
        s.onload = ok; s.onerror = no; document.head.appendChild(s);
      });
      return scriptVoz;
    }
    ['pointerenter', 'focus', 'touchstart'].forEach(function (e) { mosqui.addEventListener(e, cargarVoz, { passive: true }); });
    mosqui.addEventListener('click', function (ev) {
      if (ev.metaKey || ev.ctrlKey) return;
      ev.preventDefault();
      entrarNormal();
      cargarVoz().then(function () { window.MosquiVoz.abrir(); }).catch(function () {
        if (window.abrirMosqui) window.abrirMosqui();   // sin voz: queda el chat escrito
      });
    });
    var caja = d.querySelector('[data-js-bv-mosqui-3d]');
    if (!reducir && caja && window.WebGLRenderingContext) {
      setTimeout(function () {
        if (!d.isConnected) return;
        import(base + '/assets/js/mosqui-3d.js?v=20261201-voz').then(function (m) {
          return m.crearMosqui3D(caja, { logo: base + '/assets/img/logo-mosqui-parche.webp' });
        }).then(function (f) {
          if (!d.isConnected) { f.destruir(); return; }
          figuraBv = f; caja.classList.add('con-3d'); f.saludarSiempre();
        }).catch(function () {});
      }, 900);
    }
    d.setAttribute('tabindex', '-1');
    d.focus({ preventScroll: true });
  })();
</script>
