/* ===== Mi Lista — lista de compras compartida ===== */
(function () {
  'use strict';

  // Categorías de fábrica. Se pueden renombrar, borrar y agregar otras desde la app;
  // a partir de ahí viven en la planilla, iguales para todos los celulares.
  var BASE = [
    { id: 'carniceria', name: 'Carnicería', emoji: '🥩', ord: 1 },
    { id: 'verduleria', name: 'Verdulería', emoji: '🥬', ord: 2 },
    { id: 'bebidas', name: 'Bebidas', emoji: '🥤', ord: 3 },
    { id: 'supermercado', name: 'Supermercado', emoji: '🛒', ord: 4 }
  ];

  // Sugerencias de un toque. Solo para las de fábrica; las nuevas no tienen.
  var SUG = {
    carniceria: ['Carne picada', 'Pollo', 'Milanesas', 'Bife', 'Chorizo', 'Jamón', 'Costillas', 'Salchichas'],
    verduleria: ['Tomate', 'Papa', 'Cebolla', 'Banana', 'Manzana', 'Lechuga', 'Zanahoria', 'Limón'],
    bebidas: ['Agua', 'Gaseosa', 'Jugo', 'Cerveza', 'Vino', 'Soda'],
    supermercado: ['Leche', 'Pan', 'Huevos', 'Fideos', 'Arroz', 'Aceite', 'Azúcar', 'Yerba', 'Café', 'Queso',
                   'Papel higiénico', 'Detergente', 'Lavandina', 'Shampoo']
  };

  var EMOJIS = ['🛒', '🥩', '🥬', '🥤', '🍞', '🥛', '🧀', '🧊',
                '🧼', '🧻', '🧴', '🐟', '🍎', '🥕', '🥚', '🍝',
                '🍚', '☕', '🍪', '🍫', '🍷', '🥫', '🌶️', '🧂',
                '🐶', '🐱', '💊', '🧹', '🧺', '🎁', '📦', '🔧'];

  var SIN_CAT = { id: '__sin__', name: 'Sin categoría', emoji: '📦', ord: 9e15 };

  var KEY = 'milista.v1';
  var KEY_CATS = 'milista.cats.v1';
  var KEY_CAT = 'milista.cat';
  var KEY_URL = 'milista.url';
  var PAUSA = 700;      // espera antes de mandar cambios
  var REFRESCO = 10000; // cada cuánto busca cambios de los demás

  // Link de invitación: milista.../?lista=<dirección de la planilla>
  // Se guarda en el celular y se borra de la barra de direcciones.
  (function () {
    try {
      var u = new URLSearchParams(location.search).get('lista');
      if (u && /^https:\/\/.+/i.test(u.trim())) {
        localStorage.setItem(KEY_URL, u.trim());
        history.replaceState(null, '', location.pathname);
      }
    } catch (e) {}
  })();

  var items = load();
  var cats = loadCats();
  var activeCat = (function () {
    var g = localStorage.getItem(KEY_CAT);
    return vivas().some(function (c) { return c.id === g; }) ? g : (vivas()[0] || BASE[0]).id;
  })();

  var $ = function (id) { return document.getElementById(id); };
  var chipsEl = $('chips');
  var listEl = $('list');
  var emptyEl = $('empty');
  var barEl = $('bar');
  var countEl = $('count');
  var fillEl = $('fill');
  var clearBtn = $('clearDone');
  var formEl = $('addForm');
  var inputEl = $('nameInput');
  var suggestEl = $('suggest');
  var toastEl = $('toast');
  var askEl = $('ask');
  var cfgEl = $('cfg');
  var catsEl = $('cats');
  var catsListEl = $('catsList');
  var syncBtn = $('syncBtn');
  var syncText = $('syncText');

  /* ---------- datos ---------- */

  function vivas() {
    return cats.filter(function (c) { return !c.del; })
      .sort(function (a, b) { return a.ord - b.ord; });
  }

  function cat(id) {
    for (var i = 0; i < cats.length; i++) if (cats[i].id === id && !cats[i].del) return cats[i];
    return null;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var data = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(data)) return [];
      return data.filter(function (it) {
        return it && typeof it.name === 'string';
      }).map(function (it) {
        return {
          id: String(it.id),
          name: it.name,
          // se guarda tal cual: si la categoría todavía no llegó de la planilla,
          // el producto espera en "Sin categoría" en vez de cambiarse de lugar solo
          cat: String(it.cat || ''),
          done: !!it.done,
          upd: Number(it.upd) || 0,
          del: !!it.del,
          pend: !!it.pend
        };
      });
    } catch (e) {
      return [];
    }
  }

  function loadCats() {
    var guardadas = [];
    try {
      var raw = localStorage.getItem(KEY_CATS);
      var data = raw ? JSON.parse(raw) : null;
      if (Array.isArray(data)) {
        guardadas = data.filter(function (c) { return c && c.id; }).map(function (c) {
          return {
            id: String(c.id),
            name: String(c.name || ''),
            emoji: String(c.emoji || '📦'),
            ord: Number(c.ord) || 0,
            upd: Number(c.upd) || 0,
            del: !!c.del,
            pend: !!c.pend
          };
        });
      }
    } catch (e) {}

    if (!guardadas.length) {
      return BASE.map(function (c) {
        return { id: c.id, name: c.name, emoji: c.emoji, ord: c.ord, upd: 0, del: false, pend: false };
      });
    }
    return guardadas;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {}
  }

  function saveCats() {
    try { localStorage.setItem(KEY_CATS, JSON.stringify(cats)); } catch (e) {}
  }

  function vivos() {
    return items.filter(function (it) { return !it.del; });
  }

  function norm(s) {
    return s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function buzz(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} }
  }

  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('toast--on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('toast--on'); }, 2200);
  }

  function tocado(x) {
    x.upd = Date.now();
    x.pend = true;
  }

  function nuevoId() {
    return String(Date.now()) + Math.random().toString(36).slice(2, 7);
  }

  /* ---------- sincronización con la planilla ---------- */

  function endpoint() {
    var u = localStorage.getItem(KEY_URL);
    if (u === null || u === undefined) u = (window.MILISTA_URL || '');
    return String(u).trim();
  }

  var syncing = false, otraVez = false, pausa = null;

  function estado(tipo, texto) {
    if (!endpoint()) { syncBtn.hidden = true; return; }
    syncBtn.hidden = false;
    syncBtn.className = 'sync sync--' + tipo;
    syncText.textContent = texto;
  }

  function aRemoto(it) {
    return {
      id: it.id, nombre: it.name, categoria: it.cat,
      comprado: !!it.done, borrado: !!it.del
    };
  }

  function catARemoto(c) {
    return { id: c.id, nombre: c.name, emoji: c.emoji, orden: c.ord, borrado: !!c.del };
  }

  function aplicar(remotos, sello) {
    var locales = {};
    items.forEach(function (it) { locales[it.id] = it; });

    var out = [];
    remotos.forEach(function (r) {
      if (!r || !r.id) return;
      var id = String(r.id);
      var l = locales[id];
      delete locales[id];
      // si cambió acá mientras hablábamos con la planilla, gana lo de acá
      if (l && l.pend && sello[id] !== l.upd) { out.push(l); return; }
      out.push({
        id: id,
        name: String(r.nombre || ''),
        cat: String(r.categoria || ''),
        done: !!r.comprado,
        upd: Number(r.actualizado) || 0,
        del: !!r.borrado,
        pend: false
      });
    });

    // lo que la planilla no conoce: se mantiene solo si todavía está sin mandar
    Object.keys(locales).forEach(function (id) {
      if (locales[id].pend) out.push(locales[id]);
    });

    items = out;
    save();
  }

  function aplicarCats(remotas, sello) {
    if (!Array.isArray(remotas)) return;   // planilla con el script viejo: no se tocan

    var porId = {};
    cats.forEach(function (c) { porId[c.id] = c; });

    remotas.forEach(function (r) {
      if (!r || !r.id) return;
      var id = String(r.id);
      var l = porId[id];
      if (l && l.pend && sello[id] !== l.upd) return;  // cambió acá mientras tanto
      porId[id] = {
        id: id,
        name: String(r.nombre || ''),
        emoji: String(r.emoji || '📦'),
        ord: Number(r.orden) || 0,
        upd: Number(r.actualizado) || 0,
        del: !!r.borrado,
        pend: false
      };
    });

    // Las locales que la planilla no conoce se quedan: son las de fábrica que
    // nadie tocó todavía, iguales en todos los celulares.
    cats = Object.keys(porId).map(function (k) { return porId[k]; });
    saveCats();
    if (!cat(activeCat)) {
      activeCat = (vivas()[0] || BASE[0]).id;
      try { localStorage.setItem(KEY_CAT, activeCat); } catch (e) {}
    }
  }

  function firma() {
    var a = items.map(function (it) {
      return it.id + '|' + it.name + '|' + it.cat + '|' + (it.done ? 1 : 0) + '|' + (it.del ? 1 : 0);
    }).sort().join('\n');
    var b = cats.map(function (c) {
      return c.id + '|' + c.name + '|' + c.emoji + '|' + c.ord + '|' + (c.del ? 1 : 0);
    }).sort().join('\n');
    return a + '\n##\n' + b;
  }

  function sync(manual) {
    var url = endpoint();
    if (!url) { estado('local', ''); return; }
    if (syncing) { otraVez = true; return; }
    syncing = true;

    var envio = items.filter(function (it) { return it.pend; });
    var envioCats = cats.filter(function (c) { return c.pend; });
    var sello = {}, selloCats = {};
    envio.forEach(function (it) { sello[it.id] = it.upd; });
    envioCats.forEach(function (c) { selloCats[c.id] = c.upd; });
    estado('va', (envio.length || envioCats.length) ? 'Guardando…' : 'Actualizando…');

    // corta sola si la red se cuelga
    var corte = null, señal;
    if (window.AbortController) {
      var ac = new AbortController();
      señal = ac.signal;
      corte = setTimeout(function () { ac.abort(); }, 15000);
    }

    // sin encabezados propios: así el navegador no pide permiso extra (CORS simple)
    fetch(url, {
      method: 'POST',
      body: JSON.stringify({ cambios: envio.map(aRemoto), categorias: envioCats.map(catARemoto) }),
      signal: señal
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.ok || !Array.isArray(data.items)) {
          throw new Error((data && data.error) || 'respuesta rara');
        }
        var antes = firma();
        aplicarCats(data.categorias, selloCats);
        aplicar(data.items, sello);
        // solo redibuja si algo cambió: si no, un toque podría caer justo
        // en el momento en que la pantalla se rehace sola
        if (firma() !== antes) render();
        estado('ok', 'Lista compartida');
      })
      .catch(function () {
        estado('no', 'Sin conexión');
        if (manual) toast('No se pudo conectar con la planilla');
      })
      .then(function () {
        if (corte) clearTimeout(corte);
        syncing = false;
        if (otraVez) { otraVez = false; sync(); }
      });
  }

  function syncLuego() {
    if (!endpoint()) return;
    estado('va', 'Guardando…');
    clearTimeout(pausa);
    pausa = setTimeout(function () { sync(); }, PAUSA);
  }

  /* ---------- productos ---------- */

  var flashId = null;

  function addItem(name) {
    name = name.replace(/\s+/g, ' ').trim();
    if (!name) return;
    name = name.charAt(0).toUpperCase() + name.slice(1);

    var dupe = null;
    var vis = vivos();
    for (var i = 0; i < vis.length; i++) {
      if (norm(vis[i].name) === norm(name)) { dupe = vis[i]; break; }
    }
    if (dupe) {
      flashId = dupe.id;
      if (dupe.done) { dupe.done = false; tocado(dupe); syncLuego(); }
      save();
      render('dupe');
      toast('"' + dupe.name + '" ya está en la lista');
      buzz(40);
      return;
    }

    var it = {
      id: nuevoId(),
      name: name,
      cat: activeCat,
      done: false,
      upd: Date.now(),
      del: false,
      pend: true
    };
    items.push(it);
    flashId = it.id;
    save();
    render('new');
    syncLuego();
    buzz(15);
  }

  function toggle(id) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        items[i].done = !items[i].done;
        tocado(items[i]);
        buzz(items[i].done ? 25 : 12);
        break;
      }
    }
    save();
    render();
    syncLuego();
  }

  function remove(id) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) { items[i].del = true; tocado(items[i]); break; }
    }
    save();
    render();
    syncLuego();
  }

  function confirmAsk(text, onYes) {
    $('askText').textContent = text;
    if (typeof askEl.showModal === 'function') {
      askEl.showModal();
      var yes = function () { cerrar(); onYes(); };
      var no = function () { cerrar(); };
      function cerrar() {
        askEl.close();
        $('askYes').removeEventListener('click', yes);
        $('askNo').removeEventListener('click', no);
      }
      $('askYes').addEventListener('click', yes);
      $('askNo').addEventListener('click', no);
    } else if (window.confirm(text)) {
      onYes();
    }
  }

  /* ---------- categorías ---------- */

  var editando = null;   // id de la categoría que se está editando, o 'nueva'

  function catPorNombre(nombre, menosId) {
    return vivas().some(function (c) {
      return c.id !== menosId && norm(c.name) === norm(nombre);
    });
  }

  function agregarCat(nombre, emoji) {
    nombre = nombre.replace(/\s+/g, ' ').trim();
    if (!nombre) return false;
    nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
    if (catPorNombre(nombre, null)) { toast('Ya existe "' + nombre + '"'); return false; }

    var maxOrd = 0;
    vivas().forEach(function (c) { if (c.ord > maxOrd && c.ord < 9e14) maxOrd = c.ord; });
    var c = {
      id: nuevoId(), name: nombre, emoji: emoji || '📦',
      ord: maxOrd + 1, upd: Date.now(), del: false, pend: true
    };
    cats.push(c);
    saveCats();
    activeCat = c.id;
    try { localStorage.setItem(KEY_CAT, activeCat); } catch (e) {}
    syncLuego();
    buzz(15);
    toast('Categoría "' + nombre + '" agregada');
    return true;
  }

  function editarCat(id, nombre, emoji) {
    nombre = nombre.replace(/\s+/g, ' ').trim();
    if (!nombre) return false;
    nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
    if (catPorNombre(nombre, id)) { toast('Ya existe "' + nombre + '"'); return false; }

    var c = cat(id);
    if (!c) return false;
    c.name = nombre;
    c.emoji = emoji || c.emoji;
    tocado(c);
    saveCats();
    syncLuego();
    buzz(15);
    return true;
  }

  function borrarCat(id) {
    var c = cat(id);
    if (!c) return;
    var quedan = vivas().filter(function (x) { return x.id !== id; });
    if (!quedan.length) {
      toast('Tiene que quedar al menos una categoría');
      return;
    }

    var dentro = vivos().filter(function (it) { return it.cat === id; });
    var destino = quedan[0];
    var texto = '¿Borrar la categoría "' + c.name + '"?';
    if (dentro.length) {
      texto += ' Sus ' + dentro.length + ' producto' + (dentro.length === 1 ? '' : 's') +
               ' pasa' + (dentro.length === 1 ? '' : 'n') + ' a "' + destino.name + '".';
    }

    confirmAsk(texto, function () {
      dentro.forEach(function (it) { it.cat = destino.id; tocado(it); });
      c.del = true;
      tocado(c);
      if (activeCat === id) {
        activeCat = destino.id;
        try { localStorage.setItem(KEY_CAT, activeCat); } catch (e) {}
      }
      save();
      saveCats();
      editando = null;
      render();
      renderCats();
      syncLuego();
      buzz(30);
      toast('Categoría borrada');
    });
  }

  /* ---------- pantalla de categorías ---------- */

  function filaEmojis(elegido, alElegir) {
    var cont = document.createElement('div');
    cont.className = 'emojis';
    EMOJIS.forEach(function (e) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'emojis__b' + (e === elegido ? ' emojis__b--on' : '');
      b.textContent = e;
      b.setAttribute('aria-label', 'Dibujito ' + e);
      b.addEventListener('click', function () {
        elegido = e;
        cont.querySelectorAll('.emojis__b').forEach(function (x) {
          x.classList.toggle('emojis__b--on', x.textContent === e);
        });
        alElegir(e);
      });
      cont.appendChild(b);
    });
    return cont;
  }

  function formCat(cEdit) {
    // cEdit = categoría a editar, o null para una nueva
    var emoji = cEdit ? cEdit.emoji : '📦';

    var caja = document.createElement('div');
    caja.className = 'catedit';

    var campo = document.createElement('input');
    campo.className = 'catedit__input';
    campo.type = 'text';
    campo.maxLength = 24;
    campo.placeholder = 'Nombre de la categoría';
    campo.setAttribute('aria-label', 'Nombre de la categoría');
    campo.value = cEdit ? cEdit.name : '';
    caja.appendChild(campo);

    caja.appendChild(filaEmojis(emoji, function (e) { emoji = e; }));

    var fila = document.createElement('div');
    fila.className = 'catedit__row';

    var cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'catedit__no';
    cancelar.textContent = 'Cancelar';
    cancelar.addEventListener('click', function () { editando = null; renderCats(); });

    var guardar = document.createElement('button');
    guardar.type = 'button';
    guardar.className = 'catedit__yes';
    guardar.textContent = cEdit ? 'Guardar' : 'Agregar';
    guardar.addEventListener('click', function () {
      var ok = cEdit ? editarCat(cEdit.id, campo.value, emoji) : agregarCat(campo.value, emoji);
      if (!ok) { campo.focus(); return; }
      editando = null;
      render();
      renderCats();
    });

    fila.appendChild(cancelar);
    fila.appendChild(guardar);
    caja.appendChild(fila);

    setTimeout(function () { campo.focus(); }, 50);
    return caja;
  }

  function renderCats() {
    catsListEl.innerHTML = '';
    var lista = vivas();

    lista.forEach(function (c) {
      if (editando === c.id) {
        catsListEl.appendChild(formCat(c));
        return;
      }

      var cuantos = vivos().filter(function (it) { return it.cat === c.id; }).length;

      var row = document.createElement('div');
      row.className = 'item catrow';

      var tap = document.createElement('button');
      tap.type = 'button';
      tap.className = 'item__tap';
      tap.innerHTML = '<span class="catrow__emoji" aria-hidden="true"></span>' +
                      '<span class="item__name"></span>' +
                      '<span class="catrow__n"></span>';
      tap.querySelector('.catrow__emoji').textContent = c.emoji;
      tap.querySelector('.item__name').textContent = c.name;
      tap.querySelector('.catrow__n').textContent = cuantos ? cuantos : '';
      tap.setAttribute('aria-label', 'Cambiar ' + c.name);
      tap.addEventListener('click', function () { editando = c.id; renderCats(); });

      var lapiz = document.createElement('button');
      lapiz.type = 'button';
      lapiz.className = 'item__del catrow__edit';
      lapiz.textContent = '✎';
      lapiz.setAttribute('aria-label', 'Cambiar ' + c.name);
      lapiz.addEventListener('click', function () { editando = c.id; renderCats(); });

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'item__del';
      del.textContent = '✕';
      del.setAttribute('aria-label', 'Borrar la categoría ' + c.name);
      del.addEventListener('click', function () { borrarCat(c.id); });

      row.appendChild(tap);
      row.appendChild(lapiz);
      row.appendChild(del);
      catsListEl.appendChild(row);
    });

    if (editando === 'nueva') {
      catsListEl.appendChild(formCat(null));
    } else {
      var mas = document.createElement('button');
      mas.type = 'button';
      mas.className = 'catnueva';
      mas.textContent = '+  Agregar categoría';
      mas.addEventListener('click', function () { editando = 'nueva'; renderCats(); });
      catsListEl.appendChild(mas);
    }
  }

  function abrirCats() {
    editando = null;
    renderCats();
    if (typeof catsEl.showModal === 'function') catsEl.showModal();
  }

  /* ---------- render ---------- */

  function renderChips() {
    chipsEl.innerHTML = '';
    vivas().forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', c.id === activeCat ? 'true' : 'false');
      b.innerHTML = '<span class="chip__emoji"></span>';
      b.querySelector('.chip__emoji').textContent = c.emoji;
      b.appendChild(document.createTextNode(c.name));
      b.addEventListener('click', function () {
        activeCat = c.id;
        try { localStorage.setItem(KEY_CAT, activeCat); } catch (e) {}
        renderChips();
        renderSuggest();
        inputEl.focus();
      });
      chipsEl.appendChild(b);
    });
  }

  function renderSuggest() {
    suggestEl.innerHTML = '';
    var lista = SUG[activeCat] || [];
    var vis = vivos();
    var libres = lista.filter(function (s) {
      return !vis.some(function (it) { return norm(it.name) === norm(s); });
    }).slice(0, 8);
    libres.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sug';
      b.textContent = '+ ' + s;
      b.addEventListener('click', function () { addItem(s); });
      suggestEl.appendChild(b);
    });
  }

  function renderList(anim) {
    listEl.innerHTML = '';
    var vis = vivos();

    // las categorías conocidas, y al final las que todavía no llegaron de la planilla
    var grupos = vivas().slice();
    if (vis.some(function (it) { return !cat(it.cat); })) grupos.push(SIN_CAT);

    grupos.forEach(function (c) {
      var ofCat = vis.filter(function (it) {
        return c === SIN_CAT ? !cat(it.cat) : it.cat === c.id;
      });
      if (!ofCat.length) return;

      ofCat.sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0); });
      var pend = ofCat.filter(function (it) { return !it.done; }).length;

      var g = document.createElement('section');
      g.className = 'group';

      var h = document.createElement('div');
      h.className = 'group__head';
      h.innerHTML =
        '<span class="group__emoji"></span>' +
        '<span class="group__name"></span>' +
        '<span class="group__rule"></span>' +
        '<span class="group__n">' + pend + '</span>';
      h.querySelector('.group__emoji').textContent = c.emoji;
      h.querySelector('.group__name').textContent = c.name;
      g.appendChild(h);

      ofCat.forEach(function (it) {
        var row = document.createElement('div');
        row.className = 'item' + (it.done ? ' item--done' : '');
        if (it.id === flashId && anim) row.classList.add(anim === 'dupe' ? 'item--dupe' : 'item--new');

        var tap = document.createElement('button');
        tap.type = 'button';
        tap.className = 'item__tap';
        tap.setAttribute('aria-pressed', it.done ? 'true' : 'false');
        tap.innerHTML = '<span class="box" aria-hidden="true">✓</span><span class="item__name"></span>';
        tap.querySelector('.item__name').textContent = it.name;
        tap.addEventListener('click', function () { toggle(it.id); });

        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'item__del';
        del.setAttribute('aria-label', 'Borrar ' + it.name);
        del.textContent = '✕';
        del.addEventListener('click', function (ev) {
          ev.stopPropagation();
          remove(it.id);
        });

        row.appendChild(tap);
        row.appendChild(del);
        g.appendChild(row);
      });

      listEl.appendChild(g);
    });

    flashId = null;
  }

  function renderBar() {
    var vis = vivos();
    var total = vis.length;
    var done = vis.filter(function (it) { return it.done; }).length;

    emptyEl.hidden = total > 0;
    barEl.hidden = total === 0;

    countEl.textContent = done + ' de ' + total + ' comprado' + (total === 1 ? '' : 's');
    fillEl.style.width = total ? Math.round((done / total) * 100) + '%' : '0%';
    clearBtn.disabled = done === 0;
  }

  function render(anim) {
    renderChips();
    renderList(anim);
    renderBar();
    renderSuggest();
  }

  /* ---------- eventos ---------- */

  formEl.addEventListener('submit', function (e) {
    e.preventDefault();
    addItem(inputEl.value);
    inputEl.value = '';
    inputEl.focus();
  });

  clearBtn.addEventListener('click', function () {
    var listos = vivos().filter(function (it) { return it.done; });
    if (!listos.length) return;
    var n = listos.length;
    confirmAsk('¿Borrar los ' + n + ' producto' + (n === 1 ? '' : 's') + ' ya comprado' + (n === 1 ? '' : 's') + '?', function () {
      listos.forEach(function (it) { it.del = true; tocado(it); });
      save();
      render();
      syncLuego();
      toast('Listo, lista limpia');
      buzz(30);
    });
  });

  syncBtn.addEventListener('click', function () { sync(true); });

  $('catsBtn').addEventListener('click', abrirCats);
  $('catsClose').addEventListener('click', function () { catsEl.close(); });
  catsEl.addEventListener('close', function () { editando = null; });

  /* ---------- configuración de la lista compartida ---------- */

  // No hay botón a la vista: se abre dejando apretado el título un segundo y medio.
  // Es para emergencias (cambió la dirección de la planilla), no para el uso diario.
  (function () {
    var titulo = $('titulo'), reloj = null;

    function abrir() {
      $('cfgUrl').value = endpoint();
      $('cfgState').textContent = endpoint() ? '' : 'Ahora la lista se guarda solo en este celular.';
      if (typeof cfgEl.showModal === 'function') cfgEl.showModal();
      buzz(20);
    }
    function empezar() { reloj = setTimeout(abrir, 1500); }
    function cortar() { clearTimeout(reloj); }

    titulo.addEventListener('pointerdown', empezar);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
      titulo.addEventListener(ev, cortar);
    });
    titulo.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  })();

  $('cfgCancel').addEventListener('click', function () { cfgEl.close(); });

  $('cfgSave').addEventListener('click', function () {
    var v = $('cfgUrl').value.trim();
    if (v && !/^https:\/\/.+/i.test(v)) {
      $('cfgState').textContent = 'La dirección tiene que empezar con https://';
      return;
    }
    try { localStorage.setItem(KEY_URL, v); } catch (e) {}
    cfgEl.close();
    if (v) { estado('va', 'Conectando…'); sync(true); }
    else { syncBtn.hidden = true; toast('Lista solo en este celular'); }
  });

  $('cfgOff').addEventListener('click', function () {
    try { localStorage.setItem(KEY_URL, ''); } catch (e) {}
    cfgEl.close();
    syncBtn.hidden = true;
    toast('Lista solo en este celular');
  });

  /* ---------- arranque ---------- */

  render();

  if (endpoint()) {
    estado('va', 'Conectando…');
    sync();
    setInterval(function () {
      if (document.visibilityState === 'visible') sync();
    }, REFRESCO);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') sync();
    });
    window.addEventListener('online', function () { sync(); });
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
