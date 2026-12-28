// Wheel zoom at the cursor, drag to move, pinch on touch, double-click to reset.
window.PW_ZOOM = function (box, layer) {
  var MAX = 8, s = 1, x = 0, y = 0, pts = {}, moved = false;

  var reset = document.createElement("button");
  reset.type = "button";
  reset.className = "zoom-reset";
  reset.hidden = true;
  box.appendChild(reset);

  function apply() {
    x = Math.min(0, Math.max(x, box.clientWidth * (1 - s)));
    y = Math.min(0, Math.max(y, box.clientHeight * (1 - s)));
    layer.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")";
    layer.style.setProperty("--z", s);
    reset.hidden = s === 1;
    reset.textContent = s.toFixed(1) + "× Reset";
    box.classList.toggle("is-zoomed", s > 1);
  }
  function point(e) {
    var r = box.getBoundingClientRect();
    return { x: e.clientX - r.left - box.clientLeft, y: e.clientY - r.top - box.clientTop };
  }
  function zoomAt(p, factor) {
    var next = Math.min(MAX, Math.max(1, s * factor));
    x = p.x - (p.x - x) * next / s;
    y = p.y - (p.y - y) * next / s;
    s = next;
    apply();
  }
  function clear() { s = 1; x = 0; y = 0; apply(); }

  box.addEventListener("wheel", function (e) {
    e.preventDefault();
    var d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    zoomAt(point(e), Math.exp(-d * 0.002));
  }, { passive: false });

  box.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || e.target === reset) return;
    if (!Object.keys(pts).length) moved = false;
    pts[e.pointerId] = point(e);
  });
  box.addEventListener("pointermove", function (e) {
    var old = pts[e.pointerId];
    if (!old) return;
    var now = point(e), ids = Object.keys(pts);
    if (ids.length === 1) {
      if (!moved && Math.hypot(now.x - old.x, now.y - old.y) < 5) return;
      if (s === 1) return;
      x += now.x - old.x;
      y += now.y - old.y;
      apply();
    } else {
      var other = pts[ids[0] == e.pointerId ? ids[1] : ids[0]];
      var before = Math.hypot(old.x - other.x, old.y - other.y);
      var after = Math.hypot(now.x - other.x, now.y - other.y);
      if (before) zoomAt({ x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }, after / before);
    }
    if (!moved) box.setPointerCapture(e.pointerId);
    moved = true;
    pts[e.pointerId] = now;
  });
  function end(e) { delete pts[e.pointerId]; }
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);

  // A drag must not count as a click on a marker
  box.addEventListener("click", function (e) {
    if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; }
  }, true);
  box.addEventListener("dblclick", function (e) { if (!e.target.closest("button")) clear(); });
  box.addEventListener("dragstart", function (e) { e.preventDefault(); });
  reset.addEventListener("click", clear);
  window.addEventListener("resize", apply);

  // fx, fy are 0..1 positions on the picture
  function focus(fx, fy, scale) {
    layer.classList.add("is-gliding");
    s = scale;
    x = box.clientWidth * (0.5 - fx * s);
    y = box.clientHeight * (0.5 - fy * s);
    apply();
    setTimeout(function () { layer.classList.remove("is-gliding"); }, 450);
  }

  return { clear: clear, focus: focus };
};
