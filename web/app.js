// Page layer: input, drawing and timing. Every rule lives in the Python package.
import { loadMicroPython } from "./vendor/micropython.mjs";

const $ = (id) => document.getElementById(id);
const canvas = $("board");
const ctx = canvas.getContext("2d");
const RADIUS = 9;
const SQUAD = 5;
const CLOCK = 90;
const HIT_RADIUS = 7;
const KEEP_OUT = 14;
const RUN_SECONDS = 4;
const SOURCES = ["__init__.py", "geometry.py", "rules.py", "game.py"];

let py, maps;
const s = { phase: "intro", round: 0, level: null, smokes: [], score: 0, kept: 0, left: CLOCK, angles: [], samples: [], vision: [], drag: null, run: 0, answer: false };
window.smokeline = s; // read by the capture and browser checks

async function boot() {
  const mp = await loadMicroPython({ url: "vendor/micropython.wasm" });
  mp.FS.mkdir("/smokeline");
  for (const name of SOURCES) {
    mp.FS.writeFile(`/smokeline/${name}`, await (await fetch(`py/${name}`)).text());
  }
  py = mp.pyimport("smokeline.game");
  maps = await (await fetch("maps.json")).json();
  $("start").disabled = false;
  $("start").textContent = "Play";
  listTop($("top-intro"));
}

const levelJson = () => JSON.stringify(s.level);
const smokesJson = () => JSON.stringify(s.smokes);

// Each new player gets the next board, so watching the queue does not give the answer away.
function takeGameNumber() {
  const fixed = new URLSearchParams(location.search).get("game");
  if (fixed !== null) return Number(fixed) || 0;
  const n = Number(localStorage.getItem("smokeline.games") || 0);
  localStorage.setItem("smokeline.games", String(n + 1));
  return n;
}

function startGame() {
  s.game = takeGameNumber();
  s.score = 0;
  s.kept = 0;
  s.left = CLOCK;
  $("intro").hidden = true;
  $("end").hidden = true;
  startRound(1);
}

function startRound(number) {
  s.round = number;
  const pool = maps[number];
  s.level = pool[s.game % pool.length];
  s.samples = JSON.parse(py.path(levelJson()));
  s.smokes = [];
  s.angles = [];
  s.answer = false;
  s.phase = "place";
  refreshVision();
  $("round").textContent = `${number}/3`;
  $("reveal").hidden = true;
  $("go").textContent = "Send the squad";
  $("go").disabled = false;
  say(number === 1
    ? `Tap to drop ${s.level.smokes} smokes. Red shows what the watchers see.`
    : `Round ${number}: ${s.level.smokes} smokes, and their vision is now hidden.`);
}

function refreshVision() {
  s.vision = JSON.parse(py.vision(levelJson(), smokesJson()));
}

function send() {
  if (s.phase !== "place") return;
  s.drag = null;
  const result = JSON.parse(py.judge(levelJson(), smokesJson()));
  s.angles = result.angles;
  s.survivors = result.survivors;
  refreshVision();
  s.phase = "run";
  s.run = 0;
  $("go").disabled = true;
  say("Moving…");
}

function finishRun() {
  s.phase = "result";
  const last = s.round === 3 || s.left <= 0;
  const points = py.round_points(s.survivors, s.left, s.round === 3);
  s.score += points;
  s.kept += s.survivors;
  const open = s.angles.length;
  say(open === 0
    ? `Clean. All five through. +${points}`
    : `${open} open angle${open > 1 ? "s" : ""}. ${s.survivors} of ${SQUAD} through. +${points}`);
  $("reveal").hidden = open === 0;
  $("go").textContent = last ? "See score" : "Next round";
  $("go").disabled = false;
}

function reveal() {
  s.answer = true;
  s.smokes = s.level.answer.map((p) => [...p]);
  s.angles = JSON.parse(py.judge(levelJson(), smokesJson())).angles;
  refreshVision();
  $("reveal").hidden = true;
  say("One setup that closes every angle. The solver found it.");
}

function endGame() {
  s.phase = "end";
  $("final").textContent = s.score;
  $("kept").textContent = `${s.kept} of ${SQUAD * 3} runners got through.`;
  $("sign").hidden = false;
  $("initials").value = "";
  listTop($("top-end"));
  $("end").hidden = false;
  $("go").disabled = true;
  $("reveal").hidden = true;
  say("Hand it to the next player.");
}

const readTop = () => JSON.parse(localStorage.getItem("smokeline.top") || "[]");

function listTop(list) {
  list.replaceChildren(...readTop().map(([name, score]) => {
    const item = document.createElement("li");
    item.textContent = `${name}  ${score}`;
    return item;
  }));
}

function sign(event) {
  event.preventDefault();
  const name = ($("initials").value.trim() || "YOU").toUpperCase().slice(0, 3);
  const top = [...readTop(), [name, s.score]].sort((a, b) => b[1] - a[1]).slice(0, 5);
  localStorage.setItem("smokeline.top", JSON.stringify(top));
  $("sign").hidden = true;
  listTop($("top-end"));
}

const say = (text) => { $("hint").textContent = text; };

// ---- input ----

function boardPoint(event) {
  const box = canvas.getBoundingClientRect();
  return [((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100];
}

canvas.addEventListener("pointerdown", (event) => {
  if (s.phase !== "place") return;
  const [x, y] = boardPoint(event);
  let index = s.smokes.findIndex(([sx, sy]) => Math.hypot(sx - x, sy - y) <= HIT_RADIUS);
  const isNew = index < 0;
  if (isNew) {
    if (s.smokes.length >= s.level.smokes) return say("No smokes left. Drag one, or tap it to pick it up.");
    const spot = JSON.parse(py.place(levelJson(), x, y));
    if (!spot) return say("Too close to a watcher. Smokes cannot go inside the dashed ring.");
    index = s.smokes.push(spot) - 1;
    refreshVision();
  }
  s.drag = { index, isNew, x, y, moved: false };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!s.drag || s.phase !== "place") return;
  const [x, y] = boardPoint(event);
  if (!s.drag.moved && Math.hypot(x - s.drag.x, y - s.drag.y) < 2) return;
  s.drag.moved = true;
  const spot = JSON.parse(py.place(levelJson(), x, y));
  if (!spot) return;
  s.smokes[s.drag.index] = spot;
  refreshVision();
});

canvas.addEventListener("pointerup", () => {
  if (s.drag && !s.drag.moved && !s.drag.isNew) {
    s.smokes.splice(s.drag.index, 1);
    refreshVision();
  }
  s.drag = null;
});
canvas.addEventListener("pointercancel", () => { s.drag = null; });

$("start").addEventListener("click", startGame);
$("again").addEventListener("click", () => { $("end").hidden = true; $("intro").hidden = false; s.phase = "intro"; listTop($("top-intro")); });
$("sign").addEventListener("submit", sign);
$("reveal").addEventListener("click", reveal);
$("go").addEventListener("click", () => {
  if (s.phase === "place") send();
  else if (s.phase === "result") {
    if (s.round < 3 && s.left > 0) startRound(s.round + 1);
    else endGame();
  }
});

// ---- drawing ----

function polygon(points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function line(points, color, width, dash = []) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function dot(x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawBoard(now) {
  ctx.clearRect(0, 0, 100, 100);
  for (let i = 10; i < 100; i += 10) {
    line([[i, 0], [i, 100]], "rgba(223,233,242,.05)", 0.2);
    line([[0, i], [100, i]], "rgba(223,233,242,.05)", 0.2);
  }
  if (!s.level) return;
  const revealed = s.phase !== "place";
  if (revealed || s.round === 1) {
    for (const shape of s.vision) {
      polygon(shape);
      ctx.fillStyle = "rgba(255,92,77,.13)";
      ctx.fill();
    }
  }
  line(s.level.route, "rgba(53,224,194,.55)", 0.8, [2, 2]);
  if (revealed) {
    for (const angle of s.angles) {
      if (!s.answer && s.phase === "run" && s.run < angle.from) continue;
      line(s.samples.slice(angle.from, angle.to + 1), "#ff5c4d", 1.6);
      line([s.level.defenders[angle.defender], s.samples[angle.from]], "rgba(255,200,87,.9)", 0.35);
    }
  }
  for (const [x, y, w, h] of s.level.walls) {
    ctx.fillStyle = "#44586e";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#5b7390";
    ctx.fillRect(x, y, w, 1);
  }
  for (const [x, y] of s.level.defenders) {
    ctx.beginPath();
    ctx.arc(x, y, KEEP_OUT, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,92,77,.45)";
    ctx.lineWidth = 0.3;
    ctx.setLineDash([1.2, 1.6]);
    ctx.stroke();
    ctx.setLineDash([]);
    dot(x, y, 2.6, "#ff5c4d");
    dot(x, y, 1, "#0c1420");
  }
  s.smokes.forEach(([x, y], i) => {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + now / 2600 + i;
      dot(x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, RADIUS - 3.4, "rgba(214,226,238,.30)");
    }
    dot(x, y, RADIUS - 1.5, "rgba(214,226,238,.55)");
    ctx.beginPath();
    ctx.arc(x, y, RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = s.answer ? "#ffc857" : "#dfe9f2";
    ctx.lineWidth = 0.35;
    ctx.stroke();
  });
  drawSquad();
}

// The squad moves in file; the runner in front falls where each open angle begins.
function drawSquad() {
  const end = s.samples.length - 1;
  const head = s.phase === "place" ? 0 : s.phase === "run" ? s.run : end;
  const shots = s.phase === "place" || s.answer ? [] : s.angles.slice(0, SQUAD);
  const fallen = shots.filter((angle) => angle.from <= head);
  for (const angle of fallen) {
    const [x, y] = s.samples[angle.from];
    line([[x - 1.6, y - 1.6], [x + 1.6, y + 1.6]], "#ffc857", 0.7);
    line([[x - 1.6, y + 1.6], [x + 1.6, y - 1.6]], "#ffc857", 0.7);
  }
  for (let i = fallen.length; i < SQUAD; i++) {
    const at = Math.max(0, Math.floor(head) - (i - fallen.length) * 4);
    const [x, y] = s.samples[at];
    dot(Math.max(2, Math.min(98, x)), y, 1.7, "#35e0c2");
  }
}

let previous = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - previous) / 1000);
  previous = now;
  if (s.phase === "place") {
    s.left = Math.max(0, s.left - dt);
    if (s.left === 0) send();
  } else if (s.phase === "run") {
    s.run += (dt / RUN_SECONDS) * (s.samples.length - 1);
    if (s.run >= s.samples.length - 1) finishRun();
  }
  $("clock").textContent = Math.ceil(s.left);
  $("clock").parentElement.classList.toggle("low", s.left <= 15);
  $("score").textContent = s.score;
  const size = Math.round(canvas.clientWidth * devicePixelRatio);
  if (size && canvas.width !== size) canvas.width = canvas.height = size;
  ctx.setTransform(canvas.width / 100, 0, 0, canvas.width / 100, 0, 0);
  drawBoard(now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
boot().catch((error) => {
  $("start").textContent = "Could not load";
  say(`Load failed: ${error.message}`);
});
