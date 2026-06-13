const W = 1200;
const H = 760;
const PLAYER_SPEED = 142;
const SPRINT_SPEED = 224;

const ROOMS = [
  { id: 'ward', name: 'Children’s Ward', x: 70, y: 80, w: 315, h: 245, color: '#16212c', clue: 'A crayon map names the phone tower as “Mother’s throat.”', objective: 'Find the rusted ward key.', item: 'Ward Key' },
  { id: 'atrium', name: 'Glass Atrium', x: 430, y: 56, w: 345, h: 305, color: '#10251f', clue: 'Rain runs upward on the glass. The world is rehearsing an old tragedy.', objective: 'Tune your radio beside the dead fountain.', item: 'Tuned Radio' },
  { id: 'morgue', name: 'Basement Morgue', x: 836, y: 96, w: 285, h: 250, color: '#211824', clue: 'Toe tags list tomorrow’s date, including your name.', objective: 'Steal the silver fuse from drawer 13.', item: 'Silver Fuse' },
  { id: 'records', name: 'Records Archive', x: 130, y: 402, w: 370, h: 250, color: '#221f13', clue: 'Case 7: the town traded memory for silence after the first broadcast.', objective: 'Read the black file and remember the tower code.', item: 'Tower Code' },
  { id: 'chapel', name: 'Flooded Chapel', x: 570, y: 390, w: 290, h: 278, color: '#142027', clue: 'The choir hums from under the water: “End the signal, or become it.”', objective: 'Take the bell-heart from the altar.', item: 'Bell Heart' },
  { id: 'tower', name: 'Signal Tower', x: 910, y: 430, w: 225, h: 250, color: '#271414', clue: 'The signal is a door made of grief. You can close it from inside.', objective: 'Install every relic and sever Hollow Signal.', item: 'Ending' },
];

const DOORS = [
  { x: 385, y: 177, w: 45, h: 44 }, { x: 775, y: 192, w: 61, h: 48 }, { x: 278, y: 325, w: 52, h: 77 },
  { x: 500, y: 510, w: 70, h: 58 }, { x: 860, y: 520, w: 50, h: 75 }, { x: 812, y: 350, w: 70, h: 60 },
];

const PROPS = Array.from({ length: 115 }, (_, i) => ({ x: (i * 97) % (W - 90) + 45, y: (i * 193) % (H - 80) + 40, r: ((i * 17) % 26) + 8, t: i % 4 }));
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const input = { x: 0, y: 0, sprint: false, touchX: 0, touchY: 0, touchSprint: false };
let state;

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function inRect(p, r, pad = 0) { return p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad; }
function roomAt(p) { return ROOMS.find((r) => inRect(p, r)); }
function resetState() {
  state = { player: { x: 216, y: 200 }, monster: { x: 1010, y: 560 }, time: 0, fear: 16, battery: 100, inventory: [], activeRoom: 'ward', message: 'HOLLOW SIGNAL: Find six relics, keep quiet, survive the thing between rooms.', won: false, dead: false, shake: 0 };
  syncHud();
}

function syncHud() {
  const room = ROOMS.find((r) => r.id === state.activeRoom) || ROOMS[0];
  $('roomName').textContent = room.name;
  $('fearBar').style.width = `${state.fear}%`;
  $('batteryBar').style.width = `${state.battery}%`;
  $('message').textContent = state.message;
  $('objective').textContent = state.won ? 'Signal Severed' : state.dead ? 'You Are Static' : room.objective;
  $('inventory').textContent = `${state.inventory.length}/6 relics • ${state.inventory.join(' • ') || 'empty hands'}`;
}

function update(dt) {
  if (state.dead || state.won) return;
  state.time += dt;
  const mag = Math.hypot(input.x, input.y) || 1;
  const sprinting = input.sprint && state.battery > 4;
  const speed = sprinting ? SPRINT_SPEED : PLAYER_SPEED;
  state.player.x = clamp(state.player.x + (input.x / mag) * speed * dt, 35, W - 35);
  state.player.y = clamp(state.player.y + (input.y / mag) * speed * dt, 35, H - 35);
  const room = roomAt(state.player);
  if (room) state.activeRoom = room.id;
  state.battery = clamp(state.battery + (sprinting ? -18 : 5) * dt, 0, 100);
  const noise = sprinting ? 1.65 : Math.hypot(input.x, input.y) > 0 ? 0.7 : 0.18;
  const chase = dist(state.player, state.monster) < 430 || noise > 1;
  const angle = Math.atan2(state.player.y - state.monster.y, state.player.x - state.monster.x) + Math.sin(state.time * 1.9) * 0.22;
  const mSpeed = (chase ? 114 : 58) + state.inventory.length * 7;
  state.monster.x = clamp(state.monster.x + Math.cos(angle) * mSpeed * dt, 20, W - 20);
  state.monster.y = clamp(state.monster.y + Math.sin(angle) * mSpeed * dt, 20, H - 20);
  const danger = clamp(1 - dist(state.player, state.monster) / 360, 0, 1);
  state.fear = clamp(state.fear + (danger * 34 + (roomAt(state.player) ? -8 : 12)) * dt, 0, 100);
  state.shake = danger * 8;
  if (dist(state.player, state.monster) < 28 || state.fear >= 100) {
    state.dead = true;
    state.message = 'The broadcast learned your breathing. Tap restart and try a quieter route.';
  }
}

function interact() {
  if (state.dead || state.won) return;
  const room = ROOMS.find((r) => r.id === state.activeRoom);
  if (!room) return;
  if (dist(state.player, { x: room.x + room.w / 2, y: room.y + room.h / 2 }) > 120) {
    state.message = `Move deeper into ${room.name} to search.`;
  } else if (room.id === 'tower' && state.inventory.length >= 5) {
    state.inventory.push(room.item);
    state.won = true;
    state.message = 'You climb inside the antenna and swallow the scream. Dawn returns to Black Pines.';
  } else if (!state.inventory.includes(room.item) && room.id !== 'tower') {
    state.inventory.push(room.item);
    state.fear = clamp(state.fear + 12, 0, 100);
    state.message = `${room.clue} Relic acquired: ${room.item}.`;
  } else if (room.id === 'tower') {
    state.message = `The tower rejects you. Relics needed: ${5 - state.inventory.length}.`;
  } else {
    state.message = room.clue;
  }
  syncHud();
}

function draw() {
  const s = state;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.translate(Math.sin(s.time * 21) * s.shake, Math.cos(s.time * 17) * s.shake);
  const bg = ctx.createRadialGradient(s.player.x, s.player.y, 40, W / 2, H / 2, 850);
  bg.addColorStop(0, '#172233'); bg.addColorStop(0.5, '#07090f'); bg.addColorStop(1, '#000');
  ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);
  DOORS.forEach((d) => { ctx.fillStyle = '#0c0d11'; ctx.fillRect(d.x, d.y, d.w, d.h); ctx.strokeStyle = '#3b2a21'; ctx.strokeRect(d.x, d.y, d.w, d.h); });
  ROOMS.forEach((r) => {
    ctx.fillStyle = r.color; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = s.activeRoom === r.id ? '#b9e6ff' : '#34404a'; ctx.lineWidth = s.activeRoom === r.id ? 4 : 2; ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#d3d7df'; ctx.font = '18px serif'; ctx.fillText(r.name, r.x + 16, r.y + 30);
    ctx.fillStyle = '#e4d08a'; ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 10 + Math.sin(s.time * 4) * 2, 0, 7); ctx.fill();
  });
  PROPS.forEach((p) => { ctx.globalAlpha = Math.hypot(p.x - s.player.x, p.y - s.player.y) < 480 ? 0.55 : 0.17; ctx.fillStyle = ['#303641', '#1d2525', '#33252a', '#3a351d'][p.t]; ctx.fillRect(p.x, p.y, p.r * 1.8, p.r * 0.65); });
  ctx.globalAlpha = 1; ctx.fillStyle = '#d6eaff'; ctx.beginPath(); ctx.arc(s.player.x, s.player.y, 16, 0, 7); ctx.fill();
  ctx.strokeStyle = '#70ccff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.player.x, s.player.y, 26, -0.5, 0.5); ctx.stroke();
  ctx.fillStyle = '#070707'; ctx.beginPath(); ctx.ellipse(s.monster.x, s.monster.y, 21, 35, Math.sin(s.time) * 0.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff3456'; ctx.beginPath(); ctx.arc(s.monster.x - 7, s.monster.y - 8, 3, 0, 7); ctx.arc(s.monster.x + 7, s.monster.y - 8, 3, 0, 7); ctx.fill();
  const fog = ctx.createRadialGradient(s.player.x, s.player.y, 90, s.player.x, s.player.y, 430 - s.inventory.length * 18);
  fog.addColorStop(0, 'rgba(0,0,0,0)'); fog.addColorStop(0.52, 'rgba(3,4,8,.18)'); fog.addColorStop(1, 'rgba(0,0,0,.92)');
  ctx.fillStyle = fog; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.08 + Math.sin(s.time * 33) * 0.025;
  for (let y = 0; y < H; y += 6) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, y, W, 1); }
  ctx.restore();
}

function bindStick(e) {
  const touch = e.touches?.[0];
  if (!touch) return;
  const rect = e.currentTarget.getBoundingClientRect();
  input.touchX = clamp((touch.clientX - rect.left - rect.width / 2) / (rect.width / 2), -1, 1);
  input.touchY = clamp((touch.clientY - rect.top - rect.height / 2) / (rect.height / 2), -1, 1);
}

const keys = new Set();
window.addEventListener('keydown', (e) => { keys.add(e.key.toLowerCase()); if (e.key === ' ') interact(); });
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
$('interact').addEventListener('click', interact);
$('restart').addEventListener('click', resetState);
$('start').addEventListener('click', () => $('intro').remove());
$('stick').addEventListener('touchstart', bindStick);
$('stick').addEventListener('touchmove', bindStick);
$('stick').addEventListener('touchend', () => { input.touchX = 0; input.touchY = 0; });
$('sprint').addEventListener('touchstart', () => { input.touchSprint = true; });
$('sprint').addEventListener('touchend', () => { input.touchSprint = false; });
$('sprint').addEventListener('mousedown', () => { input.touchSprint = true; });
$('sprint').addEventListener('mouseup', () => { input.touchSprint = false; });

resetState();
let last = performance.now();
function frame(now) {
  const keyX = (keys.has('a') || keys.has('arrowleft') ? -1 : 0) + (keys.has('d') || keys.has('arrowright') ? 1 : 0);
  const keyY = (keys.has('w') || keys.has('arrowup') ? -1 : 0) + (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
  input.x = keyX || input.touchX;
  input.y = keyY || input.touchY;
  input.sprint = input.touchSprint || keys.has('shift');
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  syncHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
