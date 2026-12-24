const board = document.getElementById("board");
const statusEl = document.getElementById("status");
const names = { 1: "Plavi", 2: "Crveni" };
const score = { 1: 0, 2: 0 };
const cells = [];
let grid, turn, over;
let peer, conn, me; // me: 1 = plavi (domaćin), 2 = crveni (gost)

// pahulje
for (let i = 0; i < 45; i++) {
  const f = document.createElement("span");
  f.className = "flake";
  f.textContent = i % 3 ? "❄" : "•";
  f.style.left = Math.random() * 100 + "%";
  f.style.fontSize = 8 + Math.random() * 16 + "px";
  f.style.opacity = 0.3 + Math.random() * 0.6;
  f.style.animationDuration = 7 + Math.random() * 9 + "s";
  f.style.animationDelay = -Math.random() * 16 + "s";
  f.style.setProperty("--drift", Math.random() * 120 - 60 + "px");
  document.getElementById("snow").append(f);
}

// ploča 7x6
for (let i = 0; i < 42; i++) {
  const cell = document.createElement("button");
  cell.className = "cell";
  cell.setAttribute("aria-label", `Stupac ${(i % 7) + 1}, red ${Math.floor(i / 7) + 1}`);
  cell.onclick = () => {
    const col = i % 7;
    if (!conn?.open || turn !== me || over || grid[col]) return;
    conn.send({ type: "move", col });
    drop(col);
  };
  board.append(cell);
  cells.push(cell);
}

function show(text, active) {
  statusEl.textContent = text;
  for (const p of [1, 2]) {
    const el = document.getElementById("s" + p);
    el.classList.toggle("active", p === active);
    el.querySelector("b").textContent = score[p];
  }
}

function reset() {
  grid = Array(42).fill(0);
  turn = 1;
  over = false;
  cells.forEach(c => { c.classList.remove("win"); c.innerHTML = ""; });
  show(turnText(), 1);
}

function line(i, dr, dc) {
  const out = [i];
  for (const s of [1, -1]) {
    let r = Math.floor(i / 7) + dr * s;
    let c = (i % 7) + dc * s;
    while (r >= 0 && r < 6 && c >= 0 && c < 7 && grid[r * 7 + c] === turn) {
      out.push(r * 7 + c);
      r += dr * s;
      c += dc * s;
    }
  }
  return out;
}

function drop(col) {
  if (over) return;
  let row = 5;
  while (row >= 0 && grid[row * 7 + col]) row--;
  if (row < 0) return;

  const i = row * 7 + col;
  grid[i] = turn;
  const disc = document.createElement("span");
  disc.className = "disc p" + turn;
  disc.style.setProperty("--from", -(row + 1) * 115 + "%");
  cells[i].append(disc);

  const wins = [[0, 1], [1, 0], [1, 1], [1, -1]]
    .map(([dr, dc]) => line(i, dr, dc))
    .filter(l => l.length >= 4);

  if (wins.length) {
    over = true;
    score[turn]++;
    wins.flat().forEach(k => cells[k].classList.add("win"));
    show(`🏆 Pobijedio je ${names[turn]}!`, turn);
  } else if (grid.every(Boolean)) {
    over = true;
    show("Neriješeno!");
  } else {
    turn = 3 - turn;
    show(turnText(), turn);
  }
}

function turnText() {
  if (!me) return "Napravi sobu ili upiši kod";
  return turn === me ? "Ti si na potezu!" : "Čekaš protivnika…";
}

const $ = id => document.getElementById(id);

function lobby(disabled) {
  $("host").disabled = $("join").disabled = disabled;
}

function fail(text) {
  peer?.destroy();
  peer = conn = me = null;
  over = true;
  $("lobby").hidden = false;
  lobby(false);
  show(text);
}

function connect(c) {
  conn = c;
  c.on("open", () => {
    $("lobby").hidden = true;
    score[1] = score[2] = 0;
    reset();
  });
  c.on("data", msg => {
    if (msg.type === "move" && turn !== me) drop(msg.col);
    if (msg.type === "reset") reset();
  });
  c.on("close", () => fail("Protivnik je izašao."));
}

$("host").onclick = () => {
  const code = Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, "X");
  lobby(true);
  show("Spajanje…");
  peer = new Peer("zimski-spoji4-" + code);
  peer.on("open", () => show("Kod sobe: " + code + " (pošalji ga prijatelju)"));
  peer.on("connection", c => {
    if (conn) return c.close(); // soba je puna
    me = 1;
    connect(c);
  });
  peer.on("error", () => fail("Greška, probaj ponovo."));
};

$("join").onclick = () => {
  const code = $("code").value.trim().toUpperCase();
  if (code.length !== 5) return show("Upiši kod od 5 znakova.");
  lobby(true);
  show("Spajanje…");
  peer = new Peer();
  peer.on("open", () => {
    me = 2;
    connect(peer.connect("zimski-spoji4-" + code, { reliable: true }));
  });
  peer.on("error", () => fail("Soba nije pronađena ili nema veze."));
};

$("new").onclick = () => {
  if (!conn?.open) return;
  conn.send({ type: "reset" });
  reset();
};

reset();
