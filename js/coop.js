// Co-op zombies: a room code, browser-to-browser links (PeerJS), and one player's phone running the round.
// The host owns zombies, doors, boards and rounds; every player owns their own body, guns and points.
import { play, shot } from './audio.js';
import { TYPES } from './enemies.js';

const $ = id => document.getElementById(id), num = (v, d = 0) => Number.isFinite(+v) ? +v : d, r2 = v => Math.round(v * 100) / 100, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LOOKS = ['raider', 'bomber', 'marksman', 'runner'], TINT = ['#ffc825', '#94fdff', '#5ac54f', '#ff8a5a'], PREFIX = 'hexedshooting-v1-', MAX = 4, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const ORDER = ['walker', 'worker', 'patient', 'butcher', 'hound'];
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

const FIRST = ['Neon', 'Iron', 'Ghost', 'Turbo', 'Pixel', 'Storm', 'Night', 'Rogue', 'Lucky', 'Frost'], LAST = ['Fox', 'Tiger', 'Hawk', 'Wolf', 'Cobra', 'Ninja', 'Shark', 'Raven', 'Tank', 'Ace'];
const clean = v => [...String(v ?? '').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').trim(), any = a => a[Math.random() * a.length | 0], roll = () => any(FIRST) + any(LAST) + (Math.random() * 90 + 10 | 0);
export class Coop {
  // api: { ward, squad, P, G, I, save, store, begin, menu, go, over, fx, cam, world, banner, feed, pan, state(), size() }
  constructor(api) { Object.assign(this, api); this.on = false; this.host = false; this.links = new Map(); this.mates = new Map(); this.id = 0; this.running = false; this.sendT = 0; this.tags = []; }
  get client() { return this.on && !this.host; }

  /* ---------- the room ---------- */
  async lib() { if (!self.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('./peerjs.min.js', import.meta.url).href; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s); }); return self.Peer; }
  async peer(id) { const Peer = await this.lib(); return new Promise((ok, no) => { const o = { debug: 0, ...self.__peer }, p = id ? new Peer(id, o) : new Peer(o), t = setTimeout(() => { p.destroy(); no(new Error('timeout')); }, 15000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); no(e); }); }); }
  async create() {
    this.close(); this.note('Opening a room'); const my = this.token = {}; for (let i = 0; i < 4; i++) { const code = Array.from({ length: 5 }, () => ABC[(Math.random() * ABC.length) | 0]).join(''); try { const p = await this.peer(PREFIX + code); if (this.token !== my) { p.destroy(); return; } this.p = p; this.code = code; break; } catch (e) { if (e.type !== 'unavailable-id') throw e; } }
    if (!this.p) throw new Error('timeout'); this.on = this.host = true; this.id = 0; this.p.on('connection', c => this.welcome(c)); this.p.on('disconnected', () => { if (this.on) try { this.p.reconnect(); } catch { /* room stays open for those inside */ } }); this.lobby();
  }
  welcome(c) {
    c.on('open', () => { let id = 1; while (this.links.has(id)) id++; if (id >= MAX) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; } this.links.set(id, c); c.send({ t: 'hi', id }); c.on('data', m => { try { this.fromMate(id, m); } catch (e) { console.warn('bad message', e); } }); const gone = () => { if (this.links.get(id) !== c) return; this.links.delete(id); const n = this.mates.get(id)?.name; this.mates.delete(id); if (n) this.feed(`${n} left`); if (!this.running) this.lobby(); }; c.on('close', gone); c.on('error', gone); });
  }
  async join(code) {
    code = code.toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== 5) throw new Error('code'); this.close(); this.note(`Joining ${code}`); const my = this.token = {}, p = await this.peer(); if (this.token !== my) { p.destroy(); return; } this.p = p; this.code = code; const c = p.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 20000), bad = e => { clearTimeout(t); no(e); }; p.on('error', bad); c.on('error', bad); c.on('data', m => { try { if (m?.t === 'full') { bad(new Error('full')); return; } if (m?.t === 'hi') { clearTimeout(t); this.id = clamp(num(m.id, 1) | 0, 1, MAX - 1); this.on = true; this.host = false; this.up = c; c.send({ t: 'name', name: this.name() }); this.lobby(); ok(); return; } this.fromHost(m); } catch (e) { console.warn('bad message', e); } }); c.on('close', () => this.lost()); });
  }
  name() { return this.tag || clean(this.save.name) || 'Player'; }
  /* two friends with the same gametag: the later one gets a number */
  unique(n, id) { const used = [this.name(), ...[...this.mates].filter(([i]) => i !== id).map(([, m]) => m.name)].map(x => x.toLowerCase()); let out = n, i = 2; while (used.includes(out.toLowerCase())) out = `${n.slice(0, 10)} ${i++}`; return out; }
  lost() { if (!this.client) return; const play = this.running; this.close(); if (play) { this.over('The host left'); } else { this.show(); this.note('The host closed the room', true); } }
  close() { this.token = null; const p = this.p; this.on = this.host = this.running = false; this.p = this.up = null; this.links.clear(); this.mates.clear(); this.squad.mates = []; for (const t of this.tags) t.hidden = true; Object.assign(this.P, { down: 0, out: false }); p?.destroy(); }
  say(m, to) { if (this.host) { for (const [id, c] of this.links) if (to == null || to === id) if (c.open) c.send(m); } else if (this.up?.open) this.up.send(to == null ? m : { ...m, to }); }

  /* ---------- lobby screen ---------- */
  show(code) { $('menu').hidden = true; $('room').hidden = false; const n = $('rName'); n.value = clean(this.save.name) || roll(); if (code) $('rCode').value = code; $('rPick').hidden = this.on; $('rIn').hidden = !this.on; if (!this.on) this.note(''); }
  note(t, bad) { const e = $('rNote'); e.textContent = t; e.className = bad ? 'bad' : ''; }
  wire(solo) {
    const go = f => async () => { this.tag = null; this.save.name = clean($('rName').value) || roll(); $('rName').value = this.save.name; this.store(); for (const b of ['rHost', 'rJoin']) $(b).disabled = true; try { await f(); } catch (e) { const m = { code: 'The code has five letters', full: 'That room is full', load: 'Could not load the connection code' }[e.message] || (e.type === 'peer-unavailable' ? 'No room with that code' : 'Could not connect. Check the internet and try again. Multiplayer works on the public link only.'); this.close(); this.show(); this.note(m, true); } for (const b of ['rHost', 'rJoin']) $(b).disabled = false; };
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.on && this.host && this.p?.disconnected && !this.p.destroyed) try { this.p.reconnect(); } catch { /* friends already inside stay connected */ } }); addEventListener('pagehide', () => { if (this.on) this.close(); }); $('rSolo').onclick = () => { this.close(); $('room').hidden = true; solo(); }; $('rDice').onclick = () => { $('rName').value = roll(); }; $('rHost').onclick = go(() => this.create()); $('rJoin').onclick = go(() => this.join($('rCode').value)); $('rBack').onclick = () => { this.close(); $('room').hidden = true; this.menu(); };
    $('rStart').onclick = () => { if (this.host) this.start(); }; $('rShare').onclick = async () => { const url = `${location.origin}${location.pathname}?room=${this.code}`; try { if (navigator.share) await navigator.share({ title: 'Hexedshooting', text: `Join my zombie room: ${this.code}`, url }); else { await navigator.clipboard.writeText(url); this.note('Link copied'); } } catch { /* share sheet closed */ } };
  }
  lobby() {
    if (this.running) return; if (!['menu', 'over'].includes(this.state())) return; this.show(); $('over').hidden = true; $('rBig').textContent = this.code; const all = [[0, this.host ? this.name() : this.hostName || 'Host'], ...[...this.mates].filter(([i]) => i).map(([i, m]) => [i, m.name])]; if (!this.host && !all.some(a => a[0] === this.id)) all.push([this.id, this.name()]); $('rList').replaceChildren(...all.sort((a, b) => a[0] - b[0]).map(([i, n]) => { const d = el('div', '', n + (i === this.id ? ' (you)' : '')); d.style.borderColor = TINT[i]; return d; })); $('rStart').hidden = !this.host; this.note(this.host ? `${all.length} of ${MAX} players. Friends can also join after you start.` : 'Waiting for the host to start'); if (this.host) this.say({ t: 'who', l: all });
  }
  start() { this.running = true; for (const m of this.mates.values()) Object.assign(m, { down: 0, out: false }); this.say({ t: 'start', diff: this.save.diff }); $('room').hidden = true; this.begin(null, true); }

  /* ---------- messages ---------- */
  fromMate(id, m) {
    if (!m || typeof m !== 'object') return; if (m.t === 'name') { const want = clean(m.name) || 'Player', tag = this.unique(want, id); this.mates.set(id, this.mate(id, tag)); if (tag !== want) this.say({ t: 'tag', name: tag }, id); if (this.running) { this.say({ t: 'start', diff: this.save.diff }, id); this.feed(`${this.mates.get(id).name} joined`); } else this.lobby(); return; }
    if (!this.running) return; const W = this.ward, q = this.mates.get(id); if (!q) return;
    if (m.to != null) { const to = m.to | 0; if (m.t !== 'revive') return; if (to === 0) this.revived(q.name); else this.say({ t: 'revive', by: q.name }, to); return; }
    if (m.t === 'p') this.pose(q, m.p); else if (m.t === 'hit') { const e = this.squad.list.find(e => e.nid === m.e); if (e) W.remoteHit(id, e, clamp(num(m.n), 0, 5000), String(m.p), num(m.x), num(m.z)); } else if (m.t === 'door') { const d = W.doors[m.i | 0]; if (d) { if (d.open) this.say({ t: 'pts', n: d.cost, raw: 1 }, id); else W.reallyOpen(d); } }
    else if (m.t === 'power') W.powerOn(); else if (m.t === 'fix') { const w = W.wins[m.i | 0]; if (w && w.boards < 6 && !w.busy) { w.boards++; W.nail(); } } else if (m.t === 'box') this.moveBox(m.i | 0); else if (m.t === 'take') W.claim(m.i | 0); else if (m.t === 'blast') W.blast(q.x, q.z); else if (m.t === 'boom') this.boom(m, id);
  }
  fromHost(m) {
    if (!m || typeof m !== 'object') return; const W = this.ward, G = this.G;
    if (m.t === 'who') { for (const [i, n] of m.l) { if (i === 0) this.hostName = String(n).slice(0, 12); if (i !== this.id && i) this.mates.set(i, this.mate(i, String(n).slice(0, 12))); } for (const i of [...this.mates.keys()]) if (!m.l.some(a => a[0] === i)) this.mates.delete(i); this.lobby(); }
    else if (m.t === 'tag') { this.tag = clean(m.name); this.lobby(); }
    else if (m.t === 'start') { this.running = true; this.first = true; this.seen = performance.now(); for (const id of ['room', 'over', 'menu', 'pause', 'shop', 'set', 'how']) $(id).hidden = true; this.begin(null, true); }
    else if (!this.running || !G.z) return;
    else if (m.t === 'w') this.snapshot(m); else if (m.t === 'claw') { const n = clamp(num(m.n), 0, 200); W.maul(n, num(m.x), num(m.z)); }
    else if (m.t === 'pts') { const n = clamp(num(m.n), 0, 20000); W.pts += n; if (!m.raw) { W.earned += n; G.score = W.earned; } if (m.k) { G.kills++; this.save.kills++; if (m.h) G.heads++; if (G.kills % 4 === 0) W.coins(3); this.feed(`+${n}`); W.killMark(); } }
    else if (m.t === 'drop') W.dropAt(m.i | 0, String(m.k), num(m.x), num(m.z)); else if (m.t === 'took') W.took(m.i | 0, String(m.k)); else if (m.t === 'revive') this.revived(String(m.by || 'A friend').slice(0, 12)); else if (m.t === 'boom') this.boom(m); else if (m.t === 'over') { this.running = false; this.over(); }
  }
  boom(m, from) { const x = num(m.x), y = num(m.y), z = num(m.z), r = clamp(num(m.r, 4), 1, 9); this.fx.boom(x, y, z, r * .85); this.ward.bang(x, z); if (this.host) for (const id of this.links.keys()) if (id !== from) this.say({ t: 'boom', x, y, z, r }, id); }
  moveBox(i) { if (i >= 0 && i < 4 && this.ward.at !== i) { this.ward.roll = null; this.ward.place(i); } }

  /* ---------- the other players ---------- */
  mate(id, name) { const type = LOOKS[id]; return { id, name, type, t: { ...TYPES[type], trim: TINT[id] }, x: 0, y: 0, z: 9, yaw: 0, tx: 0, tz: 9, ty: 0, tyaw: 0, walk: 0, mv: 0, wind: 0, burst: 0, dead: 0, flash: 0, hp: 100, max: 100, down: 0, out: false, shots: 0, gun: 'pistol', eye: 1.62, heard: performance.now(), pts: 0, kills: 0 }; }
  mine() { const P = this.P, G = this.G; return [r2(P.x), r2(P.y), r2(P.z), r2(P.yaw), G.gun, G.shots, Math.ceil(P.hp), P.max, P.down > 0 ? 1 : 0, P.out ? 1 : 0, this.ward.pts, G.kills]; }
  pose(q, a) {
    if (!Array.isArray(a)) return; q.heard = performance.now(); q.tx = clamp(num(a[0]), -40, 40); q.ty = clamp(num(a[1]), 0, 6); q.tz = clamp(num(a[2]), -40, 40); q.tyaw = num(a[3]); q.gun = String(a[4]); const n = num(a[5]); if (n > q.shots && q.shots >= 0 && !q.fresh) q.bang = Math.min(4, n - q.shots); q.shots = n; q.fresh = false; q.hp = num(a[6]); q.max = num(a[7], 100); const d = !!a[8]; if (d && !q.down) { this.feed(`${q.name} is down`); play('no'); } q.down = d ? 1 : 0; q.out = !!a[9]; q.pts = num(a[10]); q.kills = num(a[11]); if (Math.hypot(q.tx - q.x, q.tz - q.z) > 6) { q.x = q.tx; q.z = q.tz; }
  }
  up1() { return !this.P.down && !this.P.out; }
  // Who can still be chased: this player and every mate on their feet
  targets() { const a = this.up1() ? [this.P] : []; if (this.on) for (const q of this.mates.values()) if (!q.down && !q.out) a.push(q); return a; }
  prey(e) { let b = null, bd = 1e9; for (const p of this.targets()) { const d = Math.hypot(p.x - e.x, p.z - e.z) + (p === e.prey ? -1.5 : 0); if (d < bd) { bd = d; b = p; } } return e.prey = b || e.prey || this.P; }
  crowd() { return this.on ? 1 + this.mates.size : 1; }

  /* ---------- down and up again ---------- */
  fall() { const P = this.P; if (!this.on || !this.running) return false; if (![...this.mates.values()].some(q => !q.down && !q.out)) { if (this.host) this.end(); else { P.down = 45; P.hp = 1; } return true; } P.down = 45; P.hp = 1; P.crouch = false; this.I.use = false; this.banner('You are down', 'Hold on, a friend can lift you up', 3); play('die'); return true; }
  revived(by) { const P = this.P; if (!P.down) return; P.down = 0; P.hp = P.max * .6; P.since = 0; this.ward.safe = 1.5; this.banner('Back up', `${by} helped you`, 2); play('heal'); }
  respawn() { const P = this.P; if (P.out) { Object.assign(P, { out: false, down: 0, hp: P.max, x: this.id * 1.2 - 2, y: 0, z: 9, vx: 0, vz: 0 }); this.banner('Back in', '', 2); } else if (P.down) this.revived('The new round'); }
  end() { if (!this.running) return; this.say({ t: 'over' }); this.running = false; this.over(); }
  bleed(dt) { const P = this.P; if (!P.down || P.out) return; if ((P.down -= dt) <= 0) { P.down = 0; P.out = true; this.banner('You are out', 'You return next round', 3); } }

  /* ---------- every frame ---------- */
  tick(dt) {
    if (!this.on || !this.running) return; const now = performance.now(), W = this.ward, L = this.squad.list; this.bleed(dt);
    for (const [id, q] of this.mates) { if (now - q.heard > 12000 && this.host) { this.links.get(id)?.close(); this.links.delete(id); this.mates.delete(id); this.feed(`${q.name} lost connection`); continue; } const k = Math.min(1, dt * 11), ox = q.x, oz = q.z; q.x += (q.tx - q.x) * k; q.y += (q.ty - q.y) * k; q.z += (q.tz - q.z) * k; const a = ((q.tyaw + Math.PI - q.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; q.yaw += a * k; const v = Math.hypot(q.x - ox, q.z - oz) / Math.max(dt, .001); q.mv += (Math.min(1.2, v / 3.6) - q.mv) * k; q.walk += v * dt * 2.35; q.dead = q.down || q.out ? 1 : 0; q.fallF = -1; if (q.wind) q.wind = 0; if ((q.burst -= dt) < 0) q.burst = 0; if (q.bang > 0 && !((q.bt = (q.bt || 0) - dt) > 0)) { q.bang--; q.bt = .09; q.burst = .15; const g = W.spec(q.gun), d = Math.hypot(q.x - this.P.x, q.z - this.P.z); if (g?.snd) shot(g.snd, this.pan(q.x, q.z), clamp(.6 - d / 60, .08, .6)); this.fx.flash(q.x - Math.sin(q.tyaw) * .8, q.y + 1.35, q.z - Math.cos(q.tyaw) * .8, 0xffb868, 14, 12); } }
    this.squad.mates = [...this.mates.values()].filter(q => !q.out);
    if ((this.sendT -= dt) <= 0) { this.sendT = 1 / 14; if (this.host) this.say({ t: 'w', z: L.filter(e => !e.dead && e.nid).map(e => [e.nid, ORDER.indexOf(e.type), r2(e.x), r2(e.y), r2(e.z), r2(e.yaw), (e.wind > 0 ? 1 : 0) | (e.burst > 0 ? 2 : 0)]), r: this.G.wave, q: W.queue.length, s: W.rest > 0 ? 1 : 0, b: W.wins.map(w => w.boards).join(''), d: W.doors.map(d => +d.open).join(''), p: +W.power, x: W.at, m: this.world.mood, f: [r2(Math.max(0, this.G.buff.double)), r2(Math.max(0, this.G.buff.insta))], pl: [[0, this.name(), this.mine()], ...[...this.mates].map(([i, q]) => [i, q.name, [r2(q.tx), r2(q.ty), r2(q.tz), r2(q.tyaw), q.gun, q.shots, q.hp, q.max, q.down, +q.out, q.pts, q.kills]])] }); else this.say({ t: 'p', p: this.mine() }); }
    if (this.host) { if (!this.targets().length && W.G.wave) this.end(); } else { this.follow(dt); if (now - this.seen > 3000) $('hint').textContent = 'Waiting for the host'; if (now - this.seen > 45000) this.lost(); }
  }
  // Client side: match the world to the host's last word
  snapshot(m) {
    const W = this.ward, G = this.G; this.seen = performance.now(); if (!Array.isArray(m.z)) return; const ids = new Set(), first = this.first; this.first = false;
    for (const [i, name, a] of m.pl || []) { if (i === this.id) continue; ids.add(i); let q = this.mates.get(i); if (!q) { q = this.mate(clamp(i | 0, 0, 3), String(name).slice(0, 12)); q.fresh = true; this.mates.set(i, q); } this.pose(q, a); } for (const i of [...this.mates.keys()]) if (!ids.has(i)) this.mates.delete(i);
    [...String(m.d)].forEach((c, i) => { if (c === '1' && W.doors[i] && !W.doors[i].open) W.reallyOpen(W.doors[i], first); }); if (m.p && !W.power) W.reallyPower(first); const bs = String(m.b); let ch = false; W.wins.forEach((w, i) => { const n = clamp(num(bs[i]), 0, 6); if (n !== w.boards) { if (n < w.boards && !first) play('tear', this.pan(...w.in), .5); w.boards = n; ch = true; } }); if (ch) W.nail(); if (m.x !== W.at) this.moveBox(m.x | 0); if (Array.isArray(m.f)) { G.buff.double = num(m.f[0]); G.buff.insta = num(m.f[1]); }
    if (['haunt', 'hunt'].includes(m.m) && this.world.mood !== m.m) this.world.setMood(m.m); if (m.r !== G.wave) { G.wave = clamp(num(m.r) | 0, 0, 999); if (G.wave) W.newRound(first); } if (m.s && !W.rest && G.wave && !first) W.cleared(); W.rest = m.s ? 1 : 0; W.left = num(m.q); 
    const got = new Map(m.z.map(z => [z[0], z])); for (const e of [...this.squad.list]) if (!e.dead && !got.has(e.nid)) { this.squad.kill(e, 0, 0, 0); play('grunt', this.pan(e.x, e.z), .5); }
    for (const [id, z] of got) { let e = this.squad.list.find(e => e.nid === id && !e.dead); if (!e) { const type = ORDER[z[1]]; if (!type || this.squad.alive() > 40) continue; e = this.squad.spawn(type, 1, this.P, [0, 0]); Object.assign(e, { nid: id, x: num(z[2]), y: num(z[3]), z: num(z[4]), yaw: num(z[5]), hp: 1e9, max: 1e9 }); if (type === 'hound') { play('thunder'); this.world.u.flash.value = .8; } } e.n = z; }
  }
  follow(dt) { const P = this.P, k = Math.min(1, dt * 11); for (const e of this.squad.list) { if (e.dead || !e.n) continue; const [, , x, y, z, yaw, f] = e.n, ox = e.x, oz = e.z; e.flash = Math.max(0, e.flash - dt * 7); if (Math.hypot(x - e.x, z - e.z) > 5) { e.x = x; e.z = z; } e.x += (x - e.x) * k; e.y += (y - e.y) * k; e.z += (z - e.z) * k; const a = ((yaw - e.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; e.yaw += a * k; const v = Math.hypot(e.x - ox, e.z - oz) / Math.max(dt, .001); e.mv += (Math.min(1.1, v / (e.t.dog ? 4 : 2.2)) - e.mv) * k; e.walk += v * dt * (e.t.dog ? 1.9 : 2.9) / e.t.s; e.wind = f & 1 ? .2 : 0; e.burst = f & 2 ? 1 : 0; const d = Math.hypot(P.x - e.x, P.z - e.z); if ((e.moan = (e.moan ?? Math.random() * 8) - dt) <= 0) { e.moan = 5 + Math.random() * 7; if (d < 26) play(e.t.dog ? 'bark' : 'moan', this.pan(e.x, e.z), clamp(1.2 - d / 26, .15, 1)); } } }
  // Name tags and the short score list
  hud(v3) {
    if (!this.on || !this.running) { $('crew').hidden = true; return; } const [w, h] = this.size(); let i = 0; for (const q of this.mates.values()) { const t = this.tags[i] ||= $('nums').parentElement.appendChild(el('span', 'tag')); i++; v3.set(q.x, q.y + (q.down ? .9 : 2.15), q.z).project(this.cam); const see = v3.z < 1 && !q.out; t.hidden = !see; if (see) { t.textContent = q.down ? `${q.name}: help` : q.name; t.style.color = q.down ? '#f5555d' : TINT[q.id]; t.style.transform = `translate(${(v3.x + 1) * w / 2}px,${(1 - v3.y) * h / 2}px) translate(-50%,-100%)`; } } for (; i < this.tags.length; i++) this.tags[i].hidden = true;
    const key = [...this.mates.values()].map(q => [q.id, q.pts, q.down, q.out].join()).join('|'); $('crew').hidden = false; if (key !== this.crewKey) { this.crewKey = key; $('crew').replaceChildren(...[...this.mates.values()].map(q => { const d = el('div', '', `${q.name} ${q.out ? 'out' : q.down ? 'down' : q.pts.toLocaleString('en')}`); d.style.color = TINT[q.id]; return d; })); }
  }
}
