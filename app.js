const primeEl = document.getElementById("prime");
const generatorEl = document.getElementById("generator");
const aliceSecretEl = document.getElementById("aliceSecret");
const bobSecretEl = document.getElementById("bobSecret");
const mitmEl = document.getElementById("mitm");
const simulateBtn = document.getElementById("simulate");
const randomizeBtn = document.getElementById("randomize");

const metricsEl = document.getElementById("metrics");
const transcriptEl = document.getElementById("transcript");
const detailsEl = document.getElementById("details");
const graphCanvas = document.getElementById("graph");
const graphCtx = graphCanvas.getContext("2d");

let lastScenario = null;

function resizeGraph() {
  const rect = graphCanvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  graphCanvas.width = Math.floor(rect.width * dpr);
  graphCanvas.height = Math.floor(rect.height * dpr);
  graphCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function modExp(base, exp, mod) {
  let result = 1n;
  let b = BigInt(base) % BigInt(mod);
  let e = BigInt(exp);
  const m = BigInt(mod);

  while (e > 0n) {
    if (e & 1n) result = (result * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }

  return Number(result);
}

function isPrime(n) {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let i = 3; i * i <= n; i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

function approxEntropyBits(p) {
  return Math.log2(Math.max(2, p - 1));
}

function checkInputs(p, g, a, b) {
  if (!Number.isFinite(p) || !Number.isFinite(g) || !Number.isFinite(a) || !Number.isFinite(b)) {
    throw new Error("All numeric fields must be valid numbers.");
  }
  if (!isPrime(p)) throw new Error("Prime modulus p must be prime for this demo.");
  if (g <= 1 || g >= p) throw new Error("Generator g must satisfy 1 < g < p.");
  if (a <= 1 || b <= 1) throw new Error("Secrets must be > 1.");
}

function simulate() {
  const p = Number(primeEl.value);
  const g = Number(generatorEl.value);
  const a = Number(aliceSecretEl.value);
  const b = Number(bobSecretEl.value);
  const mitm = mitmEl.checked;

  checkInputs(p, g, a, b);

  const A = modExp(g, a, p);
  const B = modExp(g, b, p);

  const transcript = [];
  let aliceShared;
  let bobShared;
  let attackerLeft = null;
  let attackerRight = null;

  transcript.push(`Public params: p=${p}, g=${g}`);
  transcript.push(`Alice computes A=g^a mod p = ${A}`);
  transcript.push(`Bob computes B=g^b mod p = ${B}`);

  if (!mitm) {
    transcript.push(`Alice -> Bob sends A=${A}`);
    transcript.push(`Bob -> Alice sends B=${B}`);

    aliceShared = modExp(B, a, p);
    bobShared = modExp(A, b, p);

    transcript.push(`Alice shared secret: sA=B^a mod p = ${aliceShared}`);
    transcript.push(`Bob shared secret: sB=A^b mod p = ${bobShared}`);
  } else {
    const attackerSecretL = 123;
    const attackerSecretR = 457;
    const M1 = modExp(g, attackerSecretL, p);
    const M2 = modExp(g, attackerSecretR, p);

    transcript.push(`MITM intercepts A and B, substitutes M1=${M1}, M2=${M2}`);
    transcript.push(`Alice receives forged B'=M1=${M1}`);
    transcript.push(`Bob receives forged A'=M2=${M2}`);

    aliceShared = modExp(M1, a, p);
    bobShared = modExp(M2, b, p);
    attackerLeft = modExp(A, attackerSecretL, p);
    attackerRight = modExp(B, attackerSecretR, p);

    transcript.push(`Alice derived sA=${aliceShared}`);
    transcript.push(`Bob derived sB=${bobShared}`);
    transcript.push(`Attacker secret with Alice=${attackerLeft}`);
    transcript.push(`Attacker secret with Bob=${attackerRight}`);
  }

  const details = {
    public: { p, g },
    private: { alice: a, bob: b },
    publicKeys: { A, B },
    shared: { aliceShared, bobShared },
    mitm,
    attackerSecrets: mitm ? { left: attackerLeft, right: attackerRight } : null
  };

  const entropyBits = approxEntropyBits(p);
  const bruteSpace = p - 1;

  lastScenario = {
    transcript,
    details,
    success: !mitm && aliceShared === bobShared,
    mitm,
    entropyBits,
    bruteSpace
  };
}

function drawGraph() {
  resizeGraph();
  const w = graphCanvas.clientWidth;
  const h = graphCanvas.clientHeight;

  graphCtx.fillStyle = "#09111b";
  graphCtx.fillRect(0, 0, w, h);

  if (!lastScenario) return;

  const nodes = {
    alice: { x: w * 0.18, y: h * 0.5, color: "#7cc8ff" },
    bob: { x: w * 0.82, y: h * 0.5, color: "#7cc8ff" },
    attacker: { x: w * 0.5, y: h * 0.28, color: "#ff9a7a" }
  };

  function drawNode(name, n) {
    graphCtx.fillStyle = n.color;
    graphCtx.beginPath();
    graphCtx.arc(n.x, n.y, 24, 0, Math.PI * 2);
    graphCtx.fill();

    graphCtx.fillStyle = "#101722";
    graphCtx.font = "12px Inter, sans-serif";
    graphCtx.textAlign = "center";
    graphCtx.fillText(name, n.x, n.y + 4);
  }

  function arrow(from, to, label, color) {
    graphCtx.strokeStyle = color;
    graphCtx.fillStyle = color;
    graphCtx.lineWidth = 2;

    graphCtx.beginPath();
    graphCtx.moveTo(from.x, from.y);
    graphCtx.lineTo(to.x, to.y);
    graphCtx.stroke();

    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const headX = to.x - Math.cos(angle) * 22;
    const headY = to.y - Math.sin(angle) * 22;

    graphCtx.beginPath();
    graphCtx.moveTo(headX, headY);
    graphCtx.lineTo(headX - Math.cos(angle - 0.4) * 10, headY - Math.sin(angle - 0.4) * 10);
    graphCtx.lineTo(headX - Math.cos(angle + 0.4) * 10, headY - Math.sin(angle + 0.4) * 10);
    graphCtx.closePath();
    graphCtx.fill();

    const lx = (from.x + to.x) / 2;
    const ly = (from.y + to.y) / 2 - 10;
    graphCtx.fillStyle = "#d5e5f8";
    graphCtx.font = "12px Inter, sans-serif";
    graphCtx.fillText(label, lx, ly);
  }

  drawNode("Alice", nodes.alice);
  drawNode("Bob", nodes.bob);

  if (lastScenario.mitm) {
    drawNode("Mallory", nodes.attacker);
    arrow(nodes.alice, nodes.attacker, "A", "#ff9a7a");
    arrow(nodes.attacker, nodes.bob, "A'", "#ff9a7a");
    arrow(nodes.bob, nodes.attacker, "B", "#ff9a7a");
    arrow(nodes.attacker, nodes.alice, "B'", "#ff9a7a");
  } else {
    arrow(nodes.alice, nodes.bob, "A", "#84f0c6");
    arrow(nodes.bob, nodes.alice, "B", "#84f0c6");
  }

  graphCtx.textAlign = "left";
}

function render() {
  if (!lastScenario) return;

  transcriptEl.textContent = lastScenario.transcript.join("\n");
  detailsEl.textContent = JSON.stringify(lastScenario.details, null, 2);

  const compromised = lastScenario.mitm ? "yes" : "no";
  const sharedMatch = lastScenario.details.shared.aliceShared === lastScenario.details.shared.bobShared;

  metricsEl.innerHTML = [
    `<strong>Shared Secret Match:</strong> ${sharedMatch ? "yes" : "no"}`,
    `<strong>MITM Active:</strong> ${compromised}`,
    `<strong>Approx Search Space:</strong> ${lastScenario.bruteSpace.toLocaleString()} candidates`,
    `<strong>Approx Entropy:</strong> ${lastScenario.entropyBits.toFixed(2)} bits`
  ].join("<br>");

  drawGraph();
}

function run() {
  try {
    simulate();
    render();
  } catch (err) {
    metricsEl.innerHTML = `<strong>Error:</strong> ${err.message}`;
    transcriptEl.textContent = "";
    detailsEl.textContent = "";
  }
}

simulateBtn.addEventListener("click", run);
randomizeBtn.addEventListener("click", () => {
  const p = Number(primeEl.value);
  aliceSecretEl.value = String(2 + Math.floor(Math.random() * (p - 4)));
  bobSecretEl.value = String(2 + Math.floor(Math.random() * (p - 4)));
  run();
});
window.addEventListener("resize", drawGraph);

run();
