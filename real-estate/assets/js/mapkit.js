/*
 * Felles kartverktøy for nettsiden og administrasjonspanelet:
 * - laster Leaflet og kartdataene ved behov
 * - gatekartet (OpenStreetMap) med reserve til vårt eget grunnkart hvis det ikke kan hentes
 * - gruppering av nåler som står tett (antallet vises i en rund markør)
 * Bytter dere senere til en betalt kartleverandør, er det nok å endre TILE_URL og TILE_ATTRIBUTION her.
 */
window.MAPKIT = (function () {
  "use strict";

  var TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  var TILE_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  var cache = {};

  function json(url) {
    if (!cache[url]) {
      cache[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
      cache[url].catch(function () { delete cache[url]; });
    }
    return cache[url];
  }

  /* Leaflet (skript og stil) bare når et kart faktisk trengs; prefix er "" på nettsiden og "../" i panelet */
  var leafletLoading = null;
  function loadLeaflet(prefix) {
    prefix = prefix || "";
    if (window.L) return Promise.resolve();
    var css = prefix + "assets/vendor/leaflet/leaflet.css";
    if (!document.querySelector('link[href="' + css + '"]')) {
      var k = document.createElement("link"); k.rel = "stylesheet"; k.href = css;
      var first = document.querySelector('link[rel="stylesheet"]');
      if (first) document.head.insertBefore(k, first); else document.head.appendChild(k);
    }
    if (!leafletLoading) {
      leafletLoading = new Promise(function (res, rej) {
        var s = document.createElement("script"); s.src = prefix + "assets/vendor/leaflet/leaflet.js";
        s.onload = res; s.onerror = function () { leafletLoading = null; rej(new Error("leaflet")); };
        document.head.appendChild(s);
      });
    }
    return leafletLoading;
  }

  function isDark() {
    var root = document.documentElement, t = root.getAttribute("data-theme");
    return t === "dark" || (t !== "light" && !!window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  }

  /* ---------- geometri ---------- */
  function inRing(lat, lon, ring) {
    var c = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var a = ring[i], b = ring[j];
      if ((a[0] > lat) !== (b[0] > lat) && lon < (b[1] - a[1]) * (lat - a[0]) / (b[0] - a[0]) + a[1]) c = !c;
    }
    return c;
  }
  function inGeom(lat, lon, geom) {
    for (var p = 0; p < geom.length; p++) {
      if (!inRing(lat, lon, geom[p][0])) continue;
      var hole = false;
      for (var h = 1; h < geom[p].length; h++) if (inRing(lat, lon, geom[p][h])) hole = true;
      if (!hole) return true;
    }
    return false;
  }
  function km(a, b) {
    var dy = (a[0] - b[0]) * 111.2, dx = (a[1] - b[1]) * 111.2 * Math.cos(a[0] * Math.PI / 180);
    return Math.sqrt(dx * dx + dy * dy);
  }
  function govAt(data, lat, lon) {
    if (!data) return null;
    for (var i = 0; i < data.govs.length; i++) if (inGeom(lat, lon, data.govs[i].geom)) return data.govs[i];
    return null;
  }
  /* stedet en bolig vises på: egen posisjon, ellers midten av byen/bydelen, ellers midten av provinsen */
  function coordOf(l, data) {
    if (typeof l.lat === "number" && typeof l.lng === "number") return [l.lat, l.lng];
    if (!data) return null;
    var sp = (data.sitePlaces || {})[l.gov] || {};
    if (sp[l.place]) return sp[l.place];
    for (var i = 0; i < data.govs.length; i++) if (data.govs[i].id === l.gov) return data.govs[i].center;
    return null;
  }

  /* ---------- tall og tekst ---------- */
  function short(n) {
    if (n >= 1e9) return (Math.round(n / 1e8) / 10) + " مليار";
    if (n >= 1e6) return (Math.round(n / 1e5) / 10) + " مليون";
    if (n >= 1e4) return Math.round(n / 1e3) + " ألف";
    return Number(n || 0).toLocaleString("en-US");
  }
  function pinPrice(l) { return short(l.price) + (l.currency === "SYP" ? " ل.س" : " $"); }
  function nListings(n) {
    if (n === 0) return "لا توجد عقارات";
    if (n === 1) return "عقار واحد";
    if (n === 2) return "عقاران";
    return n <= 10 ? n + " عقارات" : n + " عقاراً";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  /* ---------- gatekart med reserve ---------- */
  function streets(map, opts) {
    opts = opts || {};
    var layer = L.tileLayer(TILE_URL, { pane: opts.pane || "tilePane", minZoom: opts.minZoom || 0, maxZoom: 19, maxNativeZoom: 19, attribution: TILE_ATTRIBUTION });
    var api = { layer: layer, ok: true }, loaded = 0, failed = 0;
    layer.on("tileload", function () { loaded++; if (loaded === 1 && opts.onLoad) opts.onLoad(); });
    layer.on("tileerror", function () {
      failed++;
      if (!loaded && failed >= 3 && api.ok) {
        api.ok = false;
        if (map.hasLayer(layer)) map.removeLayer(layer);
        if (opts.onFail) opts.onFail();
      }
    });
    if (opts.add !== false) layer.addTo(map);
    return api;
  }

  /* ---------- eget grunnkart: naboland, provinser og omriss ---------- */
  function baseMap(map, data, opts) {
    opts = opts || {};
    var dark = isDark();
    var C = dark ? { land: "#1b2a2c", line: "#2d3e41", gov: "#1d3133", govLine: "#0f1a1c", outline: "#a6dccb", label: "#d6efe7" }
      : { land: "#eef1f1", line: "#d3dcdd", gov: "#f7fbfa", govLine: "#ffffff", outline: "#1e5b61", label: "#133a40" };
    [["base", 150], ["baseLabels", 170]].forEach(function (p) {
      if (map.getPane(p[0])) return;
      var pane = map.createPane(p[0]); pane.style.zIndex = p[1]; pane.style.pointerEvents = "none";
    });
    map.getContainer().classList.toggle("mk-dark", dark);
    var g = L.layerGroup().addTo(map);
    data.context.forEach(function (c) { g.addLayer(L.polygon(c.geom, { pane: "base", color: C.line, weight: 1, fillColor: C.land, fillOpacity: 1, interactive: false })); });
    data.govs.forEach(function (x) {
      g.addLayer(L.polygon(x.geom, { pane: "base", color: C.govLine, weight: 1.5, fillColor: C.gov, fillOpacity: 1, interactive: false }));
      if (opts.labels !== false) {
        g.addLayer(L.marker(x.center, { pane: "baseLabels", interactive: false, keyboard: false,
          icon: L.divIcon({ className: "mk-gov-label", html: "<span>" + esc(x.name) + "</span>", iconSize: [0, 0] }) }));
      }
    });
    g.addLayer(L.polygon(data.outline, { pane: "base", color: C.outline, weight: 1.6, fill: false, interactive: false }));
    return g;
  }

  /*
   * Detaljer i grunnkartet når man zoomer inn: nahiya-grenser, byer, bydeler og landsbyer
   * (bare synlige der gatekartet ikke lastes, siden gatekartet ligger over).
   */
  function baseDetail(map, data, prefix) {
    var el = map.getContainer(), drawn = {}, govData = {}, villages = null, bounds = {};
    var dots = L.canvas({ pane: "baseLabels" });
    function label(p, k) {
      return L.marker([p[1], p[2]], { pane: "baseLabels", interactive: false, keyboard: false,
        icon: L.divIcon({ className: "mk-lbl k" + k, html: "<span>" + esc(p[0]) + "</span>", iconSize: [0, 0] }) });
    }
    function draw(id, d) {
      drawn[id] = true;
      d.subs.forEach(function (s) {
        L.polygon(s.geom, { pane: "base", color: "#1e5b61", weight: 1, opacity: 0.45, dashArray: "3 4", fill: false, interactive: false }).addTo(map);
        s.places.forEach(function (p) {
          var k = p[3];
          L.circleMarker([p[1], p[2]], { renderer: dots, radius: k === 0 ? 4 : k === 2 ? 2.2 : 3, color: "#fff", weight: 1, fillColor: k === 2 ? "#5f8f8a" : "#133a40", fillOpacity: 1, interactive: false }).addTo(map);
          if (k !== 2) label(p, k).addTo(map);
        });
      });
    }
    function update() {
      var z = map.getZoom();
      el.classList.toggle("mk-z9", z >= 9); el.classList.toggle("mk-z11", z >= 11); el.classList.toggle("mk-z12", z >= 12);
      if (villages) { map.removeLayer(villages); villages = null; }
      if (z < 9) return;
      var b = map.getBounds();
      data.govs.forEach(function (g) {
        if (!bounds[g.id]) bounds[g.id] = L.polygon(g.geom).getBounds();
        if (!b.intersects(bounds[g.id])) return;
        json((prefix || "") + "assets/map/gov/" + g.id + ".json").then(function (d) {
          govData[g.id] = d;
          if (!drawn[g.id]) draw(g.id, d);
          showVillages();
        }).catch(function () {});
      });
    }
    /* navn på landsbyer bare helt innzoomet, og bare de som er i bildet */
    function showVillages() {
      if (villages) { map.removeLayer(villages); villages = null; }
      if (map.getZoom() < 12) return;
      var b = map.getBounds(), list = [];
      Object.keys(govData).forEach(function (id) {
        govData[id].subs.forEach(function (s) { s.places.forEach(function (p) { if (p[3] === 2 && b.contains([p[1], p[2]])) list.push(p); }); });
      });
      villages = L.layerGroup(list.slice(0, 150).map(function (p) { return label(p, 2); })).addTo(map);
    }
    map.on("zoomend moveend", update);
    update();
  }

  /*
   * Gruppering av nåler: nåler som ligger nærmere hverandre enn rx × ry piksler på skjermen (prisnålene er brede og lave)
   * blir én rund markør med antallet. Trykk på den zoomer inn; står alle på samme sted
   * (eller kartet er helt innzoomet), vises en liste i stedet.
   * items: [{ at: [lat, lng], ... }]
   * opts.icon(items, spot) → L.divIcon, opts.title(items) → tekst, opts.popup(items) → HTML
   */
  function cluster(map, opts) {
    opts = opts || {};
    var rx = opts.rx || 68, ry = opts.ry || 40, layer = L.layerGroup().addTo(map), items = [];
    function same(list) {
      var a = list[0].at;
      return list.every(function (x) { return Math.abs(x.at[0] - a[0]) < 1e-5 && Math.abs(x.at[1] - a[1]) < 1e-5; });
    }
    function refresh() {
      layer.clearLayers();
      if (!items.length) return;
      var z = map.getZoom(), groups = [], cells = {};
      items.forEach(function (it) {
        var p = map.project(it.at, z), gx = Math.floor(p.x / rx), gy = Math.floor(p.y / ry), hit = null;
        for (var dx = -1; dx <= 1 && !hit; dx++) {
          for (var dy = -1; dy <= 1 && !hit; dy++) {
            var list = cells[(gx + dx) + ":" + (gy + dy)];
            if (!list) continue;
            for (var k = 0; k < list.length; k++) {
              if (Math.abs(list[k].p.x - p.x) < rx && Math.abs(list[k].p.y - p.y) < ry) { hit = list[k]; break; }
            }
          }
        }
        if (hit) hit.items.push(it);
        else { var g = { p: p, items: [it] }; groups.push(g); (cells[gx + ":" + gy] = cells[gx + ":" + gy] || []).push(g); }
      });
      groups.forEach(function (g) {
        var spot = g.items.length === 1 || same(g.items), at;
        if (spot) at = g.items[0].at;
        else {
          var la = 0, lo = 0;
          g.items.forEach(function (x) { la += x.at[0]; lo += x.at[1]; });
          at = [la / g.items.length, lo / g.items.length];
        }
        var m = L.marker(at, { icon: opts.icon(g.items, spot), keyboard: true, riseOnHover: true, title: opts.title ? opts.title(g.items, spot) : "" });
        m.on("click", function () {
          var maxed = map.getZoom() >= map.getMaxZoom() - 0.25;
          if (g.items.length > 1 && !spot && !maxed) {
            map.flyToBounds(L.latLngBounds(g.items.map(function (x) { return x.at; })), { padding: [60, 60], maxZoom: map.getMaxZoom(), duration: 0.5 });
            return;
          }
          if (opts.onClick && opts.onClick(g.items, m) === false) return;
          if (opts.popup) {
            m.unbindPopup();
            m.bindPopup(opts.popup(g.items), opts.popupOptions || { className: "atlas-popup", maxWidth: 300, minWidth: 240, autoPanPadding: [24, 24] }).openPopup();
          }
        });
        layer.addLayer(m);
      });
    }
    map.on("zoomend viewreset", refresh);
    return {
      layer: layer,
      set: function (list) { items = (list || []).filter(function (x) { return x && x.at; }); refresh(); },
      refresh: refresh,
      items: function () { return items; }
    };
  }

  /* en bolig som liten rad med bilde (lister og bobler i kartene på nettsiden) */
  function listingItem(l) {
    var S = window.SITE;
    return '<a class="atlas-item" href="property.html?id=' + encodeURIComponent(l.id) + '" data-id="' + esc(l.id) + '">' +
      '<img loading="lazy" src="' + esc(S.thumb(l.images[0])) + '" data-full="' + esc(S.img(l.images[0])) + '" alt="" width="96" height="72">' +
      '<span class="atlas-item-text"><span class="atlas-item-deal ' + (l.deal === "rent" ? "is-rent" : "is-sale") + '">' + S.dealLabel(l.deal) + "</span>" +
      "<strong>" + esc(l.title) + "</strong><small>" + esc(S.locationLabel(l)) + "</small>" +
      '<span class="atlas-item-price">' + S.priceHTML(l) + "</span></span></a>";
  }
  function listingPopup(list) {
    var S = window.SITE, l = list[0].l || list[0];
    return '<div class="atlas-pop">' + (list.length > 1 ? '<p class="atlas-pop-title">' + esc(S.placeShort(l.place)) + " · " + nListings(list.length) + "</p>" : "") +
      list.map(function (x) { return listingItem(x.l || x); }).join("") + "</div>";
  }
  function listingTitle(list, spot) {
    var S = window.SITE, l = list[0].l || list[0];
    if (list.length === 1) return l.title;
    return nListings(list.length) + (spot ? " في " + S.placeShort(l.place) : "، اضغط للتكبير");
  }

  /* felles nål: pris for én bolig, antall for flere; farge etter salg/leie */
  function dealKind(list) {
    var s = 0, r = 0;
    list.forEach(function (x) { if ((x.l || x).deal === "rent") r++; else s++; });
    return s && r ? "is-mixed" : r ? "is-rent" : "is-sale";
  }
  function pinIcon(list, spot) {
    var kind = dealKind(list);
    if (list.length === 1) return L.divIcon({ className: "atlas-pin " + kind, html: "<span>" + esc(pinPrice(list[0].l || list[0])) + "</span>", iconSize: [0, 0] });
    if (spot) return L.divIcon({ className: "atlas-pin " + kind, html: "<span>" + esc(nListings(list.length)) + "</span>", iconSize: [0, 0] });
    var n = list.length, size = n < 10 ? 38 : n < 100 ? 44 : 50;
    return L.divIcon({ className: "mk-cluster " + kind, html: "<span>" + n + "</span>", iconSize: [size, size] });
  }

  return {
    TILE_URL: TILE_URL, TILE_ATTRIBUTION: TILE_ATTRIBUTION,
    json: json, loadLeaflet: loadLeaflet, isDark: isDark,
    inRing: inRing, inGeom: inGeom, km: km, govAt: govAt, coordOf: coordOf,
    short: short, pinPrice: pinPrice, nListings: nListings,
    streets: streets, baseMap: baseMap, baseDetail: baseDetail, cluster: cluster, pinIcon: pinIcon, dealKind: dealKind,
    listingItem: listingItem, listingPopup: listingPopup, listingTitle: listingTitle, esc: esc
  };
})();
