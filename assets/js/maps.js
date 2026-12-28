// PHANTOM WARRIOR — Maps Explorer page controller
(function () {
  var maps = Array.isArray(window.PW_MAPS) ? window.PW_MAPS : [];
  var tabs = document.getElementById("map-tabs");
  var workspace = document.getElementById("maps-workspace");
  var viewport = document.getElementById("map-viewport");
  var locationsList = document.getElementById("map-locations-list");
  var modeButtons = document.querySelectorAll("[data-map-mode]");

  var detailView = document.getElementById("location-detail-view");
  var backBtn = document.getElementById("loc-back-btn");
  var prevBtn = document.getElementById("loc-prev-btn");
  var nextBtn = document.getElementById("loc-next-btn");
  var detailNum = document.getElementById("loc-detail-num");
  var detailMap = document.getElementById("loc-detail-map");
  var detailTitle = document.getElementById("loc-detail-title");
  var detailHeroImg = document.getElementById("loc-detail-hero-img");
  var detailGallery = document.getElementById("loc-detail-gallery");

  if (!tabs || !viewport || !maps.length) return;

  var state = {
    mapId: maps[0].id,
    mode: "named", // "named" | "unnamed"
    locationIndex: null // null = map view, integer = active location index
  };

  var imgEl = null;
  var markersLayer = null;
  var previewEl = null;
  var activeHoverMarker = null;
  var mapZoom = null;
  var tools = null;
  var openTimer = null;
  var heroStage = detailHeroImg.parentNode;
  var resetHeroZoom = window.PW_ZOOM(heroStage, detailHeroImg).clear;

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function findMap(id) {
    for (var i = 0; i < maps.length; i++) {
      if (maps[i].id === id) return maps[i];
    }
    return maps[0];
  }

  function getInitialMapId() {
    try {
      var params = new URLSearchParams(window.location.search);
      var q = params.get("map");
      if (q) {
        for (var i = 0; i < maps.length; i++) {
          if (maps[i].id === q) return q;
        }
      }
    } catch (e) {}
    return maps[0].id;
  }

  function syncModeButtons() {
    modeButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-map-mode") === state.mode;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("is-active", active);
    });
  }

  function ensureViewportLayers() {
    if (imgEl && markersLayer && previewEl) return;
    viewport.innerHTML = "";

    imgEl = document.createElement("img");
    imgEl.className = "map-image";
    imgEl.width = 1024;
    imgEl.height = 1024;
    imgEl.decoding = "async";

    markersLayer = document.createElement("div");
    markersLayer.className = "map-markers";

    previewEl = document.createElement("div");
    previewEl.className = "map-hover-preview";
    previewEl.setAttribute("aria-hidden", "true");
    previewEl.hidden = true;

    var layer = document.createElement("div");
    layer.className = "map-layer";
    layer.appendChild(imgEl);
    layer.appendChild(markersLayer);
    viewport.appendChild(layer);
    viewport.appendChild(previewEl);
    mapZoom = window.PW_ZOOM(viewport, layer);
    tools = window.PW_TOOLS(viewport, layer, function (marker) {
      if (!marker) return mapZoom.clear();
      mapZoom.focus(parseFloat(marker.style.left) / 100, parseFloat(marker.style.top) / 100, 2.5);
    });
    viewport.addEventListener("wheel", hidePreview, { passive: true });
  }

  function positionPreview(marker) {
    if (!previewEl || previewEl.hidden || !marker) return;

    var vpRect = viewport.getBoundingClientRect();
    var mRect = marker.getBoundingClientRect();
    var pRect = previewEl.getBoundingClientRect();
    var pad = 8;
    var gap = 10;

    var centerX = mRect.left - vpRect.left + mRect.width / 2;
    var left = centerX - pRect.width / 2;
    left = Math.max(pad, Math.min(left, vpRect.width - pRect.width - pad));

    var topAbove = mRect.top - vpRect.top - pRect.height - gap;
    var topBelow = mRect.bottom - vpRect.top + gap;
    var top = topAbove >= pad ? topAbove : topBelow;
    top = Math.max(pad, Math.min(top, vpRect.height - pRect.height - pad));

    previewEl.style.left = left + "px";
    previewEl.style.top = top + "px";
  }

  function showPreview(marker, loc) {
    if (!previewEl) return;
    activeHoverMarker = marker;
    previewEl.innerHTML = "";

    var head = document.createElement("div");
    head.className = "map-preview-head";

    var num = document.createElement("span");
    num.className = "map-preview-num";
    num.textContent = pad2(loc.number);

    var title = document.createElement("span");
    title.className = "map-preview-name";
    title.textContent = loc.name;

    head.appendChild(num);
    head.appendChild(title);
    previewEl.appendChild(head);

    if (loc.image) {
      var thumb = document.createElement("img");
      thumb.className = "map-preview-img";
      thumb.src = loc.image;
      thumb.alt = loc.name;
      thumb.decoding = "async";
      previewEl.appendChild(thumb);
    }

    previewEl.hidden = false;
    positionPreview(marker);
  }

  function hidePreview() {
    activeHoverMarker = null;
    if (!previewEl) return;
    previewEl.hidden = true;
    previewEl.innerHTML = "";
  }

  function renderMapImage(map) {
    ensureViewportLayers();
    var src = state.mode === "unnamed" ? map.unnamedImage : map.namedImage;
    var modeLabel = state.mode === "unnamed" ? "Without Names" : "With Names";

    if (!src) {
      imgEl.removeAttribute("src");
      imgEl.alt = map.name + " (" + modeLabel + ") unavailable";
      return;
    }

    imgEl.classList.remove("is-fading");
    void imgEl.offsetWidth; // restart the fade
    imgEl.classList.add("is-fading");
    imgEl.src = src;
    imgEl.alt = map.name + " map (" + modeLabel + ")";
  }

  function openLocation(index) {
    var map = findMap(state.mapId);
    var locs = map.locations || [];
    if (index < 0 || index >= locs.length) return;

    hidePreview();
    resetHeroZoom();
    state.locationIndex = index;
    var loc = locs[index];

    if (workspace) workspace.hidden = true;
    if (detailView) detailView.hidden = false;

    if (detailNum) detailNum.textContent = pad2(loc.number);
    if (detailMap) detailMap.textContent = map.name;
    if (detailTitle) detailTitle.textContent = loc.name;

    var images = Array.isArray(loc.images) && loc.images.length ? loc.images : (loc.image ? [loc.image] : []);

    if (detailHeroImg) {
      if (images.length) {
        detailHeroImg.src = images[0];
        detailHeroImg.alt = map.name + " — " + pad2(loc.number) + ". " + loc.name;
        detailHeroImg.hidden = false;
      } else {
        detailHeroImg.removeAttribute("src");
        detailHeroImg.alt = "";
        detailHeroImg.hidden = true;
      }
    }

    if (detailGallery) {
      detailGallery.innerHTML = "";
      images.forEach(function (imgSrc, imgIdx) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "loc-gallery-thumb" + (imgIdx === 0 ? " is-active" : "");
        btn.setAttribute("aria-label", loc.name + " image " + (imgIdx + 1));

        var img = document.createElement("img");
        img.src = imgSrc;
        img.alt = loc.name + " view " + (imgIdx + 1);
        img.decoding = "async";
        btn.appendChild(img);

        btn.addEventListener("click", function () {
          resetHeroZoom();
          if (detailHeroImg) detailHeroImg.src = imgSrc;
          detailGallery.querySelectorAll(".loc-gallery-thumb").forEach(function (el) {
            el.classList.remove("is-active");
          });
          btn.classList.add("is-active");
        });

        detailGallery.appendChild(btn);
      });
    }

    if (prevBtn) {
      prevBtn.disabled = index <= 0;
    }
    if (nextBtn) {
      nextBtn.disabled = index >= locs.length - 1;
    }

    if (detailView && detailView.scrollIntoView) {
      detailView.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  // glide into the spot on the map, then open its details
  function visitLocation(index) {
    var loc = findMap(state.mapId).locations[index];
    clearTimeout(openTimer);
    tools.stopSpin();
    hidePreview();
    mapZoom.focus(loc.x / 100, loc.y / 100, 3);
    openTimer = setTimeout(function () { openLocation(index); }, 500);
  }

  function closeLocation() {
    clearTimeout(openTimer);
    if (mapZoom) mapZoom.clear();
    state.locationIndex = null;
    if (detailView) detailView.hidden = true;
    if (workspace) workspace.hidden = false;
  }

  function renderMarkers(map) {
    ensureViewportLayers();
    hidePreview();
    markersLayer.innerHTML = "";

    (map.locations || []).forEach(function (loc, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "map-marker";
      btn.style.left = loc.x + "%";
      btn.style.top = loc.y + "%";
      btn.textContent = String(loc.number);
      btn.setAttribute("aria-label", pad2(loc.number) + ". " + loc.name);

      btn.addEventListener("mouseenter", function () { showPreview(btn, loc); });
      btn.addEventListener("mouseleave", hidePreview);
      btn.addEventListener("focus", function () { showPreview(btn, loc); });
      btn.addEventListener("blur", hidePreview);
      btn.addEventListener("click", function () { visitLocation(idx); });

      markersLayer.appendChild(btn);
    });
  }

  function renderLocations(map) {
    if (locationsList) {
      locationsList.innerHTML = "";
      var locs = map.locations || [];
      if (!locs.length) {
        var emptyLoc = document.createElement("li");
        emptyLoc.className = "location-list-empty";
        emptyLoc.textContent = "No locations available for " + map.name + ".";
        locationsList.appendChild(emptyLoc);
      } else {
        locs.forEach(function (loc, idx) {
          var li = document.createElement("li");
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "location-list-btn";

          var numSpan = document.createElement("span");
          numSpan.className = "location-list-num";
          numSpan.textContent = pad2(loc.number);

          var nameSpan = document.createElement("span");
          nameSpan.className = "location-list-name";
          nameSpan.textContent = loc.name;

          btn.appendChild(numSpan);
          btn.appendChild(nameSpan);
          btn.addEventListener("click", function () { visitLocation(idx); });

          li.appendChild(btn);
          locationsList.appendChild(li);
        });
      }
    }
  }

  function renderAll() {
    var map = findMap(state.mapId);
    closeLocation();
    syncModeButtons();
    renderMapImage(map);
    renderMarkers(map);
    tools.setMap(map.id);
    renderLocations(map);
  }

  function syncTabs() {
    tabs.querySelectorAll(".map-tab").forEach(function (btn) {
      var active = btn.dataset.map === state.mapId;
      btn.setAttribute("aria-pressed", String(active));
      if (active) tabs.scrollLeft = btn.offsetLeft - (tabs.clientWidth - btn.offsetWidth) / 2;
    });
  }

  maps.forEach(function (map) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "map-tab";
    btn.dataset.map = map.id;
    btn.textContent = map.name;
    btn.addEventListener("click", function () {
      state.mapId = map.id;
      syncTabs();
      renderAll();
    });
    tabs.appendChild(btn);
  });

  state.mapId = getInitialMapId();
  syncTabs();
  renderAll();

  modeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var nextMode = btn.getAttribute("data-map-mode");
      if (nextMode !== "named" && nextMode !== "unnamed") return;
      if (state.mode === nextMode) return;
      state.mode = nextMode;
      syncModeButtons();
      renderMapImage(findMap(state.mapId));
    });
  });

  if (backBtn) {
    backBtn.addEventListener("click", closeLocation);
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", function () {
      if (state.locationIndex === null) return;
      if (state.locationIndex > 0) openLocation(state.locationIndex - 1);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      if (state.locationIndex === null) return;
      var locs = findMap(state.mapId).locations || [];
      if (state.locationIndex < locs.length - 1) openLocation(state.locationIndex + 1);
    });
  }

  window.addEventListener("resize", function () {
    if (activeHoverMarker && previewEl && !previewEl.hidden) {
      positionPreview(activeHoverMarker);
    }
  });
})();
