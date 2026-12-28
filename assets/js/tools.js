// Strategy tools: pen, arrow, squad markers, zone simulator, random drop, PNG save.
window.PW_TOOLS = function (box, layer, focusOn) {
  var NS = "http://www.w3.org/2000/svg", COLORS = ["#ffd400", "#3baeff", "#3ddc68", "#ff8a1f"];
  var boards = {}, board, mapId, tool = "move", color = COLORS[0], spinTimer;

  var svg = make("svg", { "class": "map-draw", viewBox: "0 0 1000 1000" });
  layer.insertBefore(svg, layer.querySelector(".map-markers"));

  var bar = document.createElement("div");
  bar.className = "tool-bar";
  box.parentNode.insertBefore(bar, box);
  var note = document.createElement("p");
  note.className = "tool-note";
  note.setAttribute("aria-live", "polite");
  box.parentNode.insertBefore(note, box.nextSibling);

  function make(tag, attrs) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }
  function button(label, fn, parent) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "tool-btn";
    b.textContent = label;
    b.addEventListener("click", fn);
    (parent || bar).appendChild(b);
    return b;
  }
  var tools = {};
  function setTool(name, hint) {
    tool = name;
    for (var k in tools) tools[k].setAttribute("aria-pressed", String(k === name));
    box.classList.toggle("drawing", name !== "move");
    note.textContent = hint || "";
  }
  tools.move = button("Move", function () { setTool("move"); });
  tools.pen = button("Pen", function () { setTool("pen", "Map par drag karke draw karo."); });
  tools.arrow = button("Arrow", function () { setTool("arrow", "Start se end tak drag karo."); });
  tools.zone = button("Zone", function () { setTool("zone", "Map par click karke zone rakho. Shrink se agla zone banega."); });

  var swatches = COLORS.map(function (c, i) {
    var b = button("", function () {
      color = c;
      swatches.forEach(function (s) { s.setAttribute("aria-pressed", String(s === b)); });
    });
    b.className = "tool-swatch";
    b.style.background = c;
    b.setAttribute("aria-label", "Color " + (i + 1));
    b.setAttribute("aria-pressed", String(i === 0));
    return b;
  });

  button("Shrink", function () {
    var z = board.zones[board.zones.length - 1];
    if (!z) { addZone(500, 500, 450); note.textContent = "Zone ban gaya. Shrink dobara dabao."; return; }
    var r = +z.getAttribute("r") * 0.6, a = Math.random() * Math.PI * 2, d = Math.random() * (+z.getAttribute("r") - r);
    addZone(+z.getAttribute("cx") + Math.cos(a) * d, +z.getAttribute("cy") + Math.sin(a) * d, r);
  });
  button("Squad", function () {
    if (board.squad.length) {
      board.squad.forEach(remove);
      board.squad = [];
      return;
    }
    COLORS.forEach(function (c, i) {
      var g = make("g", { "class": "squad", transform: "translate(" + (425 + i * 50) + ",500)" });
      g.appendChild(make("circle", { r: 20, fill: c, stroke: "#000", "stroke-width": 3 }));
      var t = make("text", { "text-anchor": "middle", y: 7, "font-size": 20, "font-weight": 800, fill: "#000" });
      t.textContent = "P" + (i + 1);
      g.appendChild(t);
      board.g.appendChild(g);
      board.squad.push(g);
    });
    note.textContent = "Players ko drag karke position set karo.";
  });
  button("Undo", function () {
    var el = board.history.pop();
    if (!el) return;
    remove(el);
    board.zones = board.zones.filter(function (z) { return z !== el; });
  });
  button("Clear", function () {
    board.g.textContent = "";
    board.history = []; board.zones = []; board.squad = [];
  });
  button("Random Drop", spin).classList.add("is-hot");
  button("Save PNG", save);

  function remove(el) { if (el.parentNode) el.parentNode.removeChild(el); }
  function add(el) {
    // squad stays on top of drawings
    board.g.insertBefore(el, board.g.querySelector(".squad"));
    board.history.push(el);
    return el;
  }
  function addZone(cx, cy, r) {
    board.zones.push(add(make("circle", { cx: cx, cy: cy, r: r, fill: "rgba(59,174,255,.12)", stroke: "#fff", "stroke-width": 4 })));
  }
  function toSvg(e) {
    var p = svg.createSVGPoint();
    p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  }
  function arrowPath(a, b, w) {
    var ang = Math.atan2(b.y - a.y, b.x - a.x), len = w * 4;
    function head(off) { return (b.x - len * Math.cos(ang + off)) + " " + (b.y - len * Math.sin(ang + off)); }
    return "M" + a.x + " " + a.y + "L" + b.x + " " + b.y + "M" + head(0.5) + "L" + b.x + " " + b.y + "L" + head(-0.5);
  }

  var drag = null;
  svg.addEventListener("pointerdown", function (e) {
    var squad = e.target.closest(".squad");
    if (e.button !== 0 || (!squad && tool === "move")) return;
    e.stopPropagation();
    e.preventDefault();
    var p = toSvg(e);
    if (squad) drag = { squad: squad };
    else if (tool === "zone") { addZone(p.x, p.y, 280); return; }
    else {
      var w = Math.max(2, 7 / (+layer.style.getPropertyValue("--z") || 1));
      var path = add(make("path", { d: "M" + p.x + " " + p.y, fill: "none", stroke: color, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      drag = { path: path, start: p, w: w, type: tool };
    }
    drag.id = e.pointerId;
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener("pointermove", function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var p = toSvg(e);
    if (drag.squad) drag.squad.setAttribute("transform", "translate(" + p.x + "," + p.y + ")");
    else if (drag.type === "arrow") drag.path.setAttribute("d", arrowPath(drag.start, p, drag.w));
    else drag.path.setAttribute("d", drag.path.getAttribute("d") + "L" + p.x + " " + p.y);
  });
  function end() { drag = null; }
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);

  function stopSpin() {
    clearTimeout(spinTimer);
    layer.querySelectorAll(".is-pick").forEach(function (m) { m.classList.remove("is-pick"); });
  }
  function spin() {
    stopSpin();
    var marks = layer.querySelectorAll(".map-marker");
    if (!marks.length) return;
    var target = Math.floor(Math.random() * marks.length), steps = marks.length * 2 + target, i = 0;
    focusOn(null);
    (function tick() {
      marks.forEach(function (m) { m.classList.remove("is-pick"); });
      var m = marks[i % marks.length];
      m.classList.add("is-pick");
      if (i === steps) {
        note.textContent = "Drop here: " + m.getAttribute("aria-label");
        focusOn(m);
        return;
      }
      i++;
      spinTimer = setTimeout(tick, 60 + 250 * Math.pow(i / steps, 3));
    })();
  }

  function save() {
    var img = layer.querySelector(".map-image");
    if (!img.naturalWidth) { note.textContent = "Map picture load nahi hui, save nahi ho sakta."; return; }
    var size = 2000, c = document.createElement("canvas"), ctx = c.getContext("2d");
    c.width = c.height = size;
    var k = Math.min(size / img.naturalWidth, size / img.naturalHeight);
    var w = img.naturalWidth * k, h = img.naturalHeight * k;
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
    var copy = svg.cloneNode(true);
    copy.setAttribute("width", size);
    copy.setAttribute("height", size);
    var over = new Image();
    over.onload = function () {
      ctx.drawImage(over, 0, 0);
      try {
        var a = document.createElement("a");
        a.href = c.toDataURL("image/png");
        a.download = mapId + "-strategy.png";
        a.click();
        note.textContent = "PNG save ho gaya.";
      } catch (e) {
        note.textContent = "File ko double-click se kholne par browser PNG save block karta hai. Local server ya hosting se kholo.";
      }
    };
    over.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  }

  setTool("move");

  return {
    stopSpin: stopSpin,
    setMap: function (id) {
      stopSpin();
      mapId = id;
      // each map keeps its own drawing until the page is refreshed
      board = boards[id] || (boards[id] = { g: make("g", {}), history: [], zones: [], squad: [] });
      svg.textContent = "";
      svg.appendChild(board.g);
      note.textContent = "";
    }
  };
};
