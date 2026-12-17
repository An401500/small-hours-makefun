// The Museum of Small Hours — a spot-the-difference game in five quiet rooms.
// Every picture is painted procedurally on canvas; no image assets, no network.
// Each room is a list of props. The right-hand "forgery" quietly mutates seven
// of them: one vanishes, one changes colour, one slides, one grows, one flips,
// one is swapped for another object, one shrinks.

'use strict';

const W = 596, H = 447;
const params = new URLSearchParams(location.search);

// ---------- seeded random ----------
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

// ---------- prop painters ----------
// Each painter draws centred on (0,0), roughly inside a box of size s.
const PAINTERS = {
  star(c, s, col) {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.22 : s * 0.5, a = -Math.PI / 2 + i * Math.PI / 5;
      c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath(); c.fill();
  },
  orb(c, s, col) {
    const g = c.createRadialGradient(-s * .15, -s * .15, s * .05, 0, 0, s * .5);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, col); g.addColorStop(1, shade(col, -55));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * .48, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = s * .07;
    c.beginPath(); c.ellipse(0, s * .08, s * .72, s * .2, -.35, 0, 7); c.stroke();
  },
  moon(c, s, col) {
    c.fillStyle = col; c.beginPath();
    c.arc(0, 0, s * .46, Math.PI * .32, Math.PI * 1.68);
    c.quadraticCurveTo(s * .34, 0, Math.cos(Math.PI * .32) * s * .46, Math.sin(Math.PI * .32) * s * .46);
    c.closePath(); c.fill();
  },
  candle(c, s, col) {
    c.fillStyle = col; rr(c, -s * .16, -s * .05, s * .32, s * .55, s * .06); c.fill();
    c.fillStyle = shade(col, -30); rr(c, -s * .16, -s * .05, s * .1, s * .55, s * .05); c.fill();
    const g = c.createRadialGradient(0, -s * .3, 1, 0, -s * .3, s * .34);
    g.addColorStop(0, 'rgba(255,240,180,.95)'); g.addColorStop(.4, 'rgba(255,180,60,.75)');
    g.addColorStop(1, 'rgba(255,140,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, -s * .3, s * .34, 0, 7); c.fill();
    c.fillStyle = '#ffd76a'; c.beginPath();
    c.moveTo(0, -s * .52); c.quadraticCurveTo(s * .14, -s * .3, 0, -s * .14);
    c.quadraticCurveTo(-s * .14, -s * .3, 0, -s * .52); c.fill();
  },
  book(c, s, col) {
    c.fillStyle = col; rr(c, -s * .34, -s * .44, s * .68, s * .88, s * .07); c.fill();
    c.fillStyle = '#f7efda'; rr(c, -s * .26, -s * .36, s * .54, s * .72, s * .04); c.fill();
    c.strokeStyle = shade(col, -40); c.lineWidth = s * .05;
    c.beginPath(); c.moveTo(-s * .34, -s * .44); c.lineTo(-s * .34, s * .44); c.stroke();
    c.fillStyle = '#c9a24d'; c.beginPath(); c.arc(s * .01, -s * .1, s * .13, 0, 7); c.fill();
    c.strokeStyle = 'rgba(90,70,40,.55)'; c.lineWidth = s * .035;
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.moveTo(-s * .16, s * (.14 + i * .13)); c.lineTo(s * .18, s * (.14 + i * .13)); c.stroke();
    }
  },
  key(c, s, col) {
    c.strokeStyle = col; c.lineWidth = s * .13; c.lineCap = 'round';
    c.beginPath(); c.arc(-s * .26, 0, s * .24, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(-s * .05, 0); c.lineTo(s * .46, 0); c.stroke();
    c.lineWidth = s * .11;
    c.beginPath(); c.moveTo(s * .3, 0); c.lineTo(s * .3, s * .24); c.stroke();
    c.beginPath(); c.moveTo(s * .46, 0); c.lineTo(s * .46, s * .32); c.stroke();
  },
  gear(c, s, col) {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      c.save(); c.rotate(a); c.rect(-s * .09, -s * .52, s * .18, s * .24); c.restore();
    }
    c.fill(); c.beginPath();
    c.arc(0, 0, s * .4, 0, 7); c.arc(0, 0, s * .17, 0, 7, true);
    c.fill('evenodd');
    c.fillStyle = shade(col, -45); c.beginPath(); c.arc(0, 0, s * .08, 0, 7); c.fill();
  },
  fish(c, s, col) {
    c.fillStyle = col; c.beginPath();
    c.moveTo(-s * .5, 0); c.quadraticCurveTo(-s * .1, -s * .42, s * .34, -s * .12);
    c.quadraticCurveTo(s * .5, 0, s * .34, s * .12);
    c.quadraticCurveTo(-s * .1, s * .42, -s * .5, 0); c.fill();
    c.beginPath(); c.moveTo(-s * .42, 0); c.lineTo(-s * .72, -s * .34);
    c.lineTo(-s * .66, 0); c.lineTo(-s * .72, s * .34); c.closePath(); c.fill();
    c.fillStyle = shade(col, 45); c.beginPath();
    c.moveTo(-s * .05, -s * .3); c.quadraticCurveTo(s * .12, -s * .55, s * .3, -s * .28);
    c.quadraticCurveTo(s * .1, -s * .16, -s * .05, -s * .3); c.fill();
    c.fillStyle = '#12222e'; c.beginPath(); c.arc(s * .3, -s * .06, s * .055, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = s * .04;
    c.beginPath(); c.arc(s * .14, 0, s * .2, -1.1, 1.1); c.stroke();
  },
  coral(c, s, col) {
    c.strokeStyle = col; c.lineCap = 'round';
    const branch = (x, y, len, ang, w, depth) => {
      if (!depth) return;
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      c.fillStyle = shade(col, 40); c.beginPath(); c.arc(x2, y2, w * .62, 0, 7); c.fill();
      branch(x2, y2, len * .74, ang - .5, w * .72, depth - 1);
      branch(x2, y2, len * .74, ang + .45, w * .72, depth - 1);
    };
    branch(0, s * .5, s * .42, -Math.PI / 2, s * .15, 3);
  },
  shell(c, s, col) {
    c.fillStyle = col; c.beginPath();
    c.moveTo(0, s * .42);
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI + i * Math.PI / 6;
      c.lineTo(Math.cos(a) * s * .5, s * .42 + Math.sin(a) * s * .82);
    }
    c.closePath(); c.fill();
    c.strokeStyle = shade(col, -45); c.lineWidth = s * .04;
    for (let i = 1; i < 6; i++) {
      const a = Math.PI + i * Math.PI / 6;
      c.beginPath(); c.moveTo(0, s * .42);
      c.lineTo(Math.cos(a) * s * .48, s * .42 + Math.sin(a) * s * .8); c.stroke();
    }
  },
  apple(c, s, col) {
    c.fillStyle = col; c.beginPath();
    c.moveTo(0, -s * .28);
    c.bezierCurveTo(-s * .5, -s * .55, -s * .55, s * .3, -s * .22, s * .46);
    c.quadraticCurveTo(0, s * .56, s * .22, s * .46);
    c.bezierCurveTo(s * .55, s * .3, s * .5, -s * .55, 0, -s * .28); c.fill();
    c.strokeStyle = '#6b4423'; c.lineWidth = s * .07; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -s * .3); c.quadraticCurveTo(s * .04, -s * .48, s * .14, -s * .54); c.stroke();
    c.fillStyle = '#4e9b47'; c.beginPath();
    c.ellipse(s * .26, -s * .46, s * .2, s * .09, -.5, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath();
    c.ellipse(-s * .2, -s * .05, s * .1, s * .2, .35, 0, 7); c.fill();
  },
  leaf(c, s, col) {
    c.fillStyle = col; c.beginPath();
    c.moveTo(0, -s * .52);
    c.quadraticCurveTo(s * .5, -s * .1, 0, s * .52);
    c.quadraticCurveTo(-s * .5, -s * .1, 0, -s * .52); c.fill();
    c.strokeStyle = shade(col, -50); c.lineWidth = s * .045;
    c.beginPath(); c.moveTo(0, -s * .48); c.lineTo(0, s * .56); c.stroke();
    for (let i = -2; i <= 2; i++) {
      if (!i) continue;
      c.beginPath(); c.moveTo(0, i * s * .16);
      c.lineTo(Math.sign(i) * s * .22, i * s * .16 - s * .12); c.stroke();
    }
  },
  pumpkin(c, s, col) {
    for (const [dx, w] of [[-.3, .34], [0, .42], [.3, .34]]) {
      c.fillStyle = shade(col, dx ? -18 : 8); c.beginPath();
      c.ellipse(dx * s, s * .06, w * s, s * .42, 0, 0, 7); c.fill();
    }
    c.strokeStyle = shade(col, -60); c.lineWidth = s * .035;
    for (const dx of [-.3, -.15, .15, .3]) {
      c.beginPath(); c.ellipse(dx * s, s * .06, s * .16, s * .4, 0, 0, 7); c.stroke();
    }
    c.fillStyle = '#4e7a35'; rr(c, -s * .07, -s * .56, s * .15, s * .24, s * .05); c.fill();
  },
  lamp(c, s, col) {
    const g = c.createRadialGradient(0, 0, 1, 0, 0, s * .62);
    g.addColorStop(0, 'rgba(255,225,150,.85)'); g.addColorStop(1, 'rgba(255,190,80,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * .62, 0, 7); c.fill();
    c.fillStyle = col; c.beginPath();
    c.moveTo(-s * .36, s * .34); c.lineTo(-s * .2, -s * .3); c.lineTo(s * .2, -s * .3);
    c.lineTo(s * .36, s * .34); c.closePath(); c.fill();
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(0, s * .05, s * .15, 0, 7); c.fill();
    c.strokeStyle = shade(col, -50); c.lineWidth = s * .06;
    c.beginPath(); c.moveTo(0, -s * .3); c.lineTo(0, -s * .52); c.stroke();
  },
  suitcase(c, s, col) {
    c.fillStyle = col; rr(c, -s * .48, -s * .3, s * .96, s * .66, s * .09); c.fill();
    c.strokeStyle = shade(col, -55); c.lineWidth = s * .06;
    c.beginPath(); c.moveTo(-s * .48, -s * .02); c.lineTo(s * .48, -s * .02); c.stroke();
    c.lineWidth = s * .07; c.beginPath();
    c.moveTo(-s * .18, -s * .3); c.quadraticCurveTo(0, -s * .58, s * .18, -s * .3); c.stroke();
    c.fillStyle = '#e8dcc0';
    rr(c, -s * .36, s * .08, s * .2, s * .14, s * .03); c.fill();
    rr(c, s * .14, -s * .24, s * .18, s * .13, s * .03); c.fill();
    c.fillStyle = '#c9a24d'; rr(c, -s * .07, -s * .09, s * .14, s * .15, s * .03); c.fill();
  },
  clock(c, s, col) {
    c.fillStyle = col; c.beginPath(); c.arc(0, 0, s * .5, 0, 7); c.fill();
    c.fillStyle = '#f7efda'; c.beginPath(); c.arc(0, 0, s * .42, 0, 7); c.fill();
    c.fillStyle = '#4a3a20';
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      c.beginPath(); c.arc(Math.sin(a) * s * .34, -Math.cos(a) * s * .34, s * .025, 0, 7); c.fill();
    }
    c.strokeStyle = '#33302a'; c.lineCap = 'round';
    c.lineWidth = s * .06; c.beginPath(); c.moveTo(0, 0); c.lineTo(s * .16, -s * .2); c.stroke();
    c.lineWidth = s * .045; c.beginPath(); c.moveTo(0, 0); c.lineTo(-s * .05, -s * .34); c.stroke();
    c.fillStyle = '#b03a2e'; c.beginPath(); c.arc(0, 0, s * .05, 0, 7); c.fill();
  },
  bird(c, s, col) {
    c.fillStyle = col; c.beginPath(); c.ellipse(0, s * .05, s * .42, s * .3, -.25, 0, 7); c.fill();
    c.beginPath(); c.arc(s * .34, -s * .22, s * .21, 0, 7); c.fill();
    c.fillStyle = shade(col, -35); c.beginPath();
    c.ellipse(-s * .05, s * .02, s * .3, s * .16, -.5, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-s * .36, s * .12); c.lineTo(-s * .68, s * .4);
    c.lineTo(-s * .3, s * .38); c.closePath(); c.fill();
    c.fillStyle = '#e8a13c'; c.beginPath();
    c.moveTo(s * .52, -s * .26); c.lineTo(s * .74, -s * .16); c.lineTo(s * .52, -s * .1);
    c.closePath(); c.fill();
    c.fillStyle = '#1c1c22'; c.beginPath(); c.arc(s * .4, -s * .26, s * .04, 0, 7); c.fill();
    c.strokeStyle = '#8a6a3a'; c.lineWidth = s * .04;
    c.beginPath(); c.moveTo(-s * .05, s * .34); c.lineTo(-s * .05, s * .52); c.stroke();
    c.beginPath(); c.moveTo(s * .14, s * .32); c.lineTo(s * .14, s * .52); c.stroke();
  },
  mushroom(c, s, col) {
    c.fillStyle = '#f2e6cf'; rr(c, -s * .13, -s * .02, s * .26, s * .5, s * .08); c.fill();
    c.fillStyle = col; c.beginPath();
    c.moveTo(-s * .52, s * .02); c.quadraticCurveTo(0, -s * .72, s * .52, s * .02);
    c.quadraticCurveTo(0, s * .16, -s * .52, s * .02); c.fill();
    c.fillStyle = 'rgba(255,248,230,.92)';
    for (const [x, y, r] of [[-.26, -.2, .09], [.08, -.36, .11], [.3, -.14, .07], [-.05, -.12, .06]]) {
      c.beginPath(); c.arc(x * s, y * s, r * s, 0, 7); c.fill();
    }
  },
  flower(c, s, col) {
    c.strokeStyle = '#4e8a45'; c.lineWidth = s * .06; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, s * .08); c.quadraticCurveTo(s * .06, s * .3, 0, s * .54); c.stroke();
    c.fillStyle = '#5da653'; c.beginPath();
    c.ellipse(-s * .16, s * .34, s * .18, s * .08, -.6, 0, 7); c.fill();
    c.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      c.beginPath();
      c.ellipse(Math.cos(a) * s * .24, -s * .18 + Math.sin(a) * s * .24, s * .17, s * .11, a, 0, 7);
      c.fill();
    }
    c.fillStyle = '#ffc93c'; c.beginPath(); c.arc(0, -s * .18, s * .13, 0, 7); c.fill();
  },
  bottle(c, s, col) {
    c.fillStyle = col; c.beginPath();
    c.moveTo(-s * .1, -s * .52); c.lineTo(s * .1, -s * .52); c.lineTo(s * .1, -s * .2);
    c.quadraticCurveTo(s * .34, -s * .05, s * .34, s * .2);
    c.lineTo(s * .34, s * .46); c.quadraticCurveTo(s * .34, s * .54, s * .24, s * .54);
    c.lineTo(-s * .24, s * .54); c.quadraticCurveTo(-s * .34, s * .54, -s * .34, s * .46);
    c.lineTo(-s * .34, s * .2); c.quadraticCurveTo(-s * .34, -s * .05, -s * .1, -s * .2);
    c.closePath(); c.fill();
    c.fillStyle = '#c9a24d'; rr(c, -s * .11, -s * .62, s * .22, s * .12, s * .03); c.fill();
    c.fillStyle = '#f7efda'; rr(c, -s * .24, s * .08, s * .48, s * .3, s * .04); c.fill();
    c.fillStyle = 'rgba(255,255,255,.45)'; rr(c, -s * .26, -s * .1, s * .09, s * .52, s * .04); c.fill();
  },
  hat(c, s, col) {
    c.fillStyle = col; c.beginPath(); c.ellipse(0, s * .3, s * .56, s * .14, 0, 0, 7); c.fill();
    c.beginPath();
    c.moveTo(-s * .32, s * .3); c.lineTo(-s * .26, -s * .4);
    c.quadraticCurveTo(0, -s * .52, s * .26, -s * .4); c.lineTo(s * .32, s * .3);
    c.closePath(); c.fill();
    c.fillStyle = shade(col, -55); c.fillRect(-s * .3, s * .12, s * .6, s * .14);
    c.fillStyle = '#e8b64c'; rr(c, -s * .08, s * .13, s * .16, s * .12, s * .02); c.fill();
  },
  umbrella(c, s, col) {
    c.fillStyle = col; c.beginPath();
    c.moveTo(-s * .56, s * .08);
    c.quadraticCurveTo(0, -s * .72, s * .56, s * .08);
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(s * (.42 - i * .28), -s * .1, s * (.28 - i * .28), s * .08);
    }
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath();
    c.moveTo(0, -s * .56); c.quadraticCurveTo(s * .3, -s * .3, s * .28, s * .08);
    c.quadraticCurveTo(s * .12, -s * .06, 0, s * .08); c.closePath(); c.fill();
    c.strokeStyle = '#5a4632'; c.lineWidth = s * .06; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -s * .56); c.lineTo(0, s * .42);
    c.quadraticCurveTo(0, s * .6, s * .16, s * .56); c.stroke();
  },
  cat(c, s, col) {
    c.fillStyle = col;
    c.beginPath(); c.ellipse(0, s * .18, s * .34, s * .3, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(0, -s * .24, s * .26, 0, 7); c.fill();
    for (const d of [-1, 1]) {
      c.beginPath();
      c.moveTo(d * s * .2, -s * .4); c.lineTo(d * s * .26, -s * .66); c.lineTo(d * s * .04, -s * .46);
      c.closePath(); c.fill();
    }
    c.strokeStyle = col; c.lineWidth = s * .11; c.lineCap = 'round';
    c.beginPath(); c.moveTo(s * .3, s * .4);
    c.quadraticCurveTo(s * .66, s * .36, s * .6, -s * .06); c.stroke();
    c.fillStyle = '#ffd76a';
    c.beginPath(); c.ellipse(-s * .1, -s * .26, s * .035, s * .06, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(s * .1, -s * .26, s * .035, s * .06, 0, 0, 7); c.fill();
  },
  teapot(c, s, col) {
    c.fillStyle = col; c.beginPath();
    c.ellipse(0, s * .12, s * .42, s * .34, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-s * .36, s * .02);
    c.quadraticCurveTo(-s * .72, -s * .2, -s * .62, -s * .34);
    c.quadraticCurveTo(-s * .42, -s * .22, -s * .28, -s * .12); c.closePath(); c.fill();
    c.strokeStyle = col; c.lineWidth = s * .09;
    c.beginPath(); c.arc(s * .44, s * .1, s * .2, -1.2, 1.2); c.stroke();
    c.fillStyle = shade(col, -40); c.beginPath();
    c.ellipse(0, -s * .2, s * .2, s * .08, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(0, -s * .3, s * .07, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.beginPath(); c.arc(-s * .12, s * .12, s * .09, 0, 7); c.fill();
    c.beginPath(); c.arc(s * .14, s * .24, s * .06, 0, 7); c.fill();
  },
};

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const cl = v => Math.max(0, Math.min(255, v));
  const r = cl((n >> 16) + amt), g = cl(((n >> 8) & 255) + amt), b = cl((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

// ---------- rooms ----------
// backdrop(c, rng): paints sky/walls/ground and fixed scenery (never mutated).
// props: [type, x, y, size, colour] in a 596x447 picture; seeded jitter is
// applied once per round so both pictures share the same base layout.
const ROOMS = [
  {
    name: 'I · The Observatory', blurb: 'brass, star charts and one very patient cat',
    backdrop(c, rng) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#141b3d'); g.addColorStop(.7, '#27335f'); g.addColorStop(1, '#3a2c50');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 130; i++) {
        c.fillStyle = `rgba(255,246,220,${.25 + rng() * .75})`;
        c.beginPath(); c.arc(rng() * W, rng() * 300, rng() * 1.7 + .4, 0, 7); c.fill();
      }
      // dome arch
      c.strokeStyle = 'rgba(201,162,77,.8)'; c.lineWidth = 10;
      c.beginPath(); c.arc(W / 2, 430, 400, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
      c.lineWidth = 4; c.strokeStyle = 'rgba(201,162,77,.45)';
      for (const a of [1.25, 1.5, 1.75]) {
        c.beginPath();
        c.moveTo(W / 2 + Math.cos(Math.PI * a) * 400, 430 + Math.sin(Math.PI * a) * 400);
        c.lineTo(W / 2, 60); c.stroke();
      }
      // floor + rug
      c.fillStyle = '#2e2138'; c.fillRect(0, 372, W, H - 372);
      c.fillStyle = '#5d2b45'; c.beginPath(); c.ellipse(W / 2, 414, 230, 30, 0, 0, 7); c.fill();
      c.strokeStyle = '#c9a24d'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(W / 2, 414, 205, 24, 0, 0, 7); c.stroke();
      // telescope silhouette
      c.save(); c.translate(150, 330); c.rotate(-.62);
      c.fillStyle = '#8a6a2f'; rr(c, -14, -120, 28, 150, 8); c.fill();
      c.fillStyle = '#c9a24d'; rr(c, -18, -132, 36, 26, 6); c.fill();
      c.restore();
      c.strokeStyle = '#6b5226'; c.lineWidth = 7; c.lineCap = 'round';
      for (const dx of [-46, 0, 46]) {
        c.beginPath(); c.moveTo(150, 332); c.lineTo(150 + dx, 392); c.stroke();
      }
      // bookshelf
      c.fillStyle = '#3d2a1e'; c.fillRect(452, 196, 122, 176);
      for (let r = 0; r < 3; r++) {
        c.fillStyle = '#54382a'; c.fillRect(452, 248 + r * 56, 122, 7);
        for (let i = 0; i < 7; i++) {
          c.fillStyle = pick(rng, ['#7a3b3b', '#3b5a7a', '#4a7a4e', '#8a6a2f', '#5d3b7a', '#a05a2c']);
          const bw = 11 + rng() * 6;
          c.fillRect(458 + i * 16, 216 + r * 56 + rng() * 6, bw, 32 - rng() * 6);
        }
      }
    },
    props: [
      ['moon', 478, 74, 74, '#f5e3ae'], ['orb', 96, 88, 62, '#7fb2e5'],
      ['star', 238, 66, 40, '#ffd76a'], ['star', 348, 118, 30, '#ffe9a8'],
      ['star', 176, 152, 26, '#ffd76a'], ['orb', 420, 168, 40, '#e58fb2'],
      ['candle', 66, 330, 56, '#f2e6cf'], ['candle', 396, 344, 48, '#e8d9b8'],
      ['book', 272, 344, 62, '#7a3b3b'], ['book', 330, 352, 52, '#3b5a7a'],
      ['key', 214, 392, 56, '#e8b64c'], ['gear', 492, 130, 52, '#b08a4a'],
      ['gear', 52, 210, 44, '#9a7a45'], ['cat', 438, 386, 74, '#2c2c38'],
      ['teapot', 120, 388, 58, '#7a4a8a'], ['bottle', 356, 268, 54, '#4a8a7a'],
      ['clock', 300, 196, 66, '#8a6a2f'], ['hat', 196, 268, 58, '#3b3b6b'],
      ['lamp', 536, 330, 60, '#b03a2e'], ['star', 540, 210, 28, '#ffd76a'],
      ['orb', 262, 120, 34, '#a8e58f'], ['book', 84, 262, 48, '#4a7a4e'],
    ],
  },
  {
    name: 'II · The Coral Gallery', blurb: 'everything here swims, even the furniture',
    backdrop(c, rng) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#7fd4e8'); g.addColorStop(.55, '#2e8ab8'); g.addColorStop(1, '#14507a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.16)';
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.moveTo(60 + i * 120, 0); c.lineTo(120 + i * 120, 0);
        c.lineTo(190 + i * 120, H); c.lineTo(90 + i * 120, H); c.closePath(); c.fill();
      }
      for (let i = 0; i < 70; i++) {
        c.strokeStyle = `rgba(255,255,255,${.25 + rng() * .5})`; c.lineWidth = 1.4;
        c.beginPath(); c.arc(rng() * W, rng() * H, 2 + rng() * 5, 0, 7); c.stroke();
      }
      // sand + rocks
      c.fillStyle = '#e8d9a8'; c.beginPath();
      c.moveTo(0, 392); c.quadraticCurveTo(W * .3, 366, W * .55, 388);
      c.quadraticCurveTo(W * .8, 406, W, 384); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      c.fillStyle = '#7a8a94';
      for (const [x, y, r] of [[70, 392, 46], [520, 398, 56], [300, 410, 38]]) {
        c.beginPath(); c.ellipse(x, y, r, r * .55, 0, 0, 7); c.fill();
      }
      c.strokeStyle = '#2e8a5a'; c.lineWidth = 6; c.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const x = 30 + i * 68 + rng() * 20;
        c.beginPath(); c.moveTo(x, 420);
        c.quadraticCurveTo(x + 14, 372, x - 6, 330 - rng() * 40); c.stroke();
      }
    },
    props: [
      ['fish', 120, 96, 74, '#f28c3c'], ['fish', 330, 70, 58, '#e85d75'],
      ['fish', 478, 128, 84, '#ffd23c'], ['fish', 216, 178, 52, '#4ac8e8'],
      ['fish', 84, 252, 60, '#9a6ae8'], ['fish', 420, 238, 56, '#3ce8a8'],
      ['fish', 540, 300, 48, '#f26a4a'], ['coral', 96, 372, 96, '#ff7a8a'],
      ['coral', 500, 380, 110, '#ff9a5a'], ['coral', 292, 396, 76, '#c86ae8'],
      ['shell', 180, 410, 54, '#ffb8c8'], ['shell', 398, 418, 46, '#ffd9a8'],
      ['star', 252, 300, 44, '#ffb03c'], ['star', 66, 160, 34, '#ff8a5a'],
      ['orb', 352, 330, 40, '#b8ecf5'], ['bottle', 150, 320, 52, '#3a9a8a'],
      ['key', 462, 330, 54, '#e8b64c'], ['hat', 262, 108, 52, '#b03a5a'],
      ['clock', 548, 66, 56, '#2e6a8a'], ['cat', 330, 404, 58, '#3a4a5a'],
      ['teapot', 210, 402, 52, '#e85d9a'], ['book', 452, 168, 48, '#2e7a6a'],
    ],
  },
  {
    name: 'III · The Orchard at Dusk', blurb: 'cider weather; mind the ladder',
    backdrop(c, rng) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#f7b267'); g.addColorStop(.55, '#e87a5a'); g.addColorStop(1, '#8a4a6b');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(478, 92, 42, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,220,160,.35)'; c.beginPath(); c.arc(478, 92, 66, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,240,220,.5)';
      for (const [x, y, s] of [[110, 70, 46], [300, 52, 36], [190, 118, 30]]) {
        c.beginPath(); c.ellipse(x, y, s, s * .34, 0, 0, 7);
        c.ellipse(x + s * .6, y + 6, s * .7, s * .28, 0, 0, 7); c.fill();
      }
      // hills + ground
      c.fillStyle = '#7a5a7a'; c.beginPath();
      c.moveTo(0, 300); c.quadraticCurveTo(180, 248, 360, 292);
      c.quadraticCurveTo(500, 322, W, 288); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      c.fillStyle = '#5a7a3e'; c.beginPath();
      c.moveTo(0, 356); c.quadraticCurveTo(W * .4, 330, W, 362);
      c.lineTo(W, H); c.lineTo(0, H); c.fill();
      // trees
      for (const [x, s] of [[96, 1], [300, 1.25], [508, .9]]) {
        c.fillStyle = '#5a4030';
        c.beginPath(); c.moveTo(x - 9 * s, 372); c.lineTo(x - 4 * s, 268 * s + 40);
        c.lineTo(x + 5 * s, 268 * s + 40); c.lineTo(x + 10 * s, 372); c.fill();
        for (let i = 0; i < 26; i++) {
          c.fillStyle = pick(rng, ['#c85a3a', '#e88a3c', '#a84a4a', '#d9a03c', '#8a6a3a']);
          c.beginPath();
          c.arc(x + (rng() - .5) * 150 * s, 238 * s + 30 + (rng() - .5) * 96 * s,
                (20 + rng() * 22) * s, 0, 7); c.fill();
        }
      }
      // fence
      c.fillStyle = '#8a6a4a';
      for (let x = 8; x < W; x += 44) c.fillRect(x, 356, 8, 44);
      c.fillRect(0, 366, W, 6); c.fillRect(0, 386, W, 6);
    },
    props: [
      ['apple', 74, 216, 44, '#d93a2e'], ['apple', 140, 262, 38, '#e8b63c'],
      ['apple', 268, 196, 46, '#d93a2e'], ['apple', 340, 252, 40, '#a8c83c'],
      ['apple', 486, 228, 42, '#e86a2e'], ['apple', 540, 282, 36, '#d93a2e'],
      ['leaf', 196, 150, 48, '#e88a3c'], ['leaf', 416, 140, 42, '#c85a3a'],
      ['leaf', 96, 330, 40, '#d9a03c'], ['bird', 380, 96, 62, '#4a6a9a'],
      ['bird', 150, 96, 50, '#b03a5a'], ['mushroom', 212, 404, 56, '#c83a3a'],
      ['mushroom', 452, 412, 46, '#e88a3c'], ['flower', 322, 404, 52, '#e85d9a'],
      ['flower', 66, 414, 44, '#f2f0e8'], ['pumpkin', 540, 404, 66, '#e87a2e'],
      ['basketProp', 0, 0, 0, '#000000'],
      ['bottle', 262, 340, 50, '#7a4a2e'], ['hat', 420, 330, 56, '#d9c8a8'],
      ['cat', 150, 402, 64, '#8a5a3a'], ['book', 356, 336, 48, '#6b8a3e'],
      ['lamp', 508, 150, 52, '#8a4a6b'], ['key', 230, 300, 48, '#e8b64c'],
    ].filter(p => p[2] > 0),
  },
  {
    name: 'IV · The Night Train', blurb: 'the last train to the small hours',
    backdrop(c, rng) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1c2440'); g.addColorStop(.6, '#2e3a5c'); g.addColorStop(1, '#3d3350');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) {
        c.fillStyle = `rgba(255,246,220,${.3 + rng() * .7})`;
        c.beginPath(); c.arc(rng() * W, rng() * 120, rng() * 1.5 + .4, 0, 7); c.fill();
      }
      // station roof + pillars
      c.fillStyle = '#141a30'; c.fillRect(0, 96, W, 26);
      c.fillStyle = '#c9a24d'; c.fillRect(0, 120, W, 4);
      for (const x of [36, 292, 548]) { c.fillStyle = '#232c4a'; c.fillRect(x, 122, 16, 250); }
      // train
      c.fillStyle = '#37503e'; rr(c, 56, 196, 484, 118, 18); c.fill();
      c.fillStyle = '#2a4032'; rr(c, 56, 196, 484, 26, 14); c.fill();
      c.fillStyle = '#c9a24d'; c.fillRect(56, 292, 484, 6);
      for (let i = 0; i < 6; i++) {
        const x = 84 + i * 78;
        const wg = c.createLinearGradient(x, 232, x, 282);
        wg.addColorStop(0, '#ffe9a8'); wg.addColorStop(1, '#e8a83c');
        c.fillStyle = wg; rr(c, x, 232, 52, 50, 8); c.fill();
        c.fillStyle = 'rgba(60,40,20,.55)';
        c.beginPath(); c.arc(x + 26, 262, 11, 0, 7); c.fill();
        c.beginPath(); c.ellipse(x + 26, 284, 15, 9, 0, 0, 7); c.fill();
      }
      // platform
      c.fillStyle = '#4a4258'; c.fillRect(0, 372, W, H - 372);
      c.fillStyle = '#e8dcc0'; c.fillRect(0, 372, W, 5);
      c.fillStyle = 'rgba(0,0,0,.25)';
      for (let x = 0; x < W; x += 74) c.fillRect(x, 392, 3, 55);
      // hanging sign
      c.strokeStyle = '#8a7a5a'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(240, 122); c.lineTo(240, 148); c.stroke();
      c.beginPath(); c.moveTo(356, 122); c.lineTo(356, 148); c.stroke();
      c.fillStyle = '#f2e6cf'; rr(c, 216, 148, 164, 34, 6); c.fill();
      c.fillStyle = '#33302a'; c.font = 'bold 17px Georgia'; c.textAlign = 'center';
      c.fillText('PLATFORM  ·  9', 298, 171);
    },
    props: [
      ['clock', 96, 158, 62, '#8a6a2f'], ['lamp', 500, 158, 58, '#37503e'],
      ['suitcase', 110, 398, 76, '#8a5a3a'], ['suitcase', 470, 404, 66, '#5a6b8a'],
      ['suitcase', 330, 412, 56, '#7a3b4a'], ['umbrella', 196, 372, 76, '#b03a2e'],
      ['hat', 420, 356, 56, '#2c2c38'], ['cat', 252, 404, 62, '#4a4a58'],
      ['book', 540, 352, 50, '#3b5a7a'], ['teapot', 56, 340, 54, '#c86a3a'],
      ['bottle', 386, 398, 50, '#4a7a5a'], ['key', 160, 330, 52, '#e8b64c'],
      ['bird', 448, 84, 56, '#6b7a9a'], ['moon', 88, 56, 58, '#f5e3ae'],
      ['star', 210, 52, 32, '#ffd76a'], ['star', 540, 44, 26, '#ffe9a8'],
      ['candle', 296, 352, 48, '#f2e6cf'], ['gear', 412, 156, 44, '#b08a4a'],
      ['flower', 66, 420, 44, '#e85d9a'], ['apple', 512, 420, 40, '#d93a2e'],
    ],
  },
  {
    name: 'V · The Pumpkin Patch', blurb: 'the scarecrow insists he saw nothing',
    backdrop(c, rng) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#241a4a'); g.addColorStop(.6, '#4a2c5c'); g.addColorStop(1, '#6b3a4a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 110; i++) {
        c.fillStyle = `rgba(255,246,220,${.25 + rng() * .75})`;
        c.beginPath(); c.arc(rng() * W, rng() * 240, rng() * 1.6 + .4, 0, 7); c.fill();
      }
      c.fillStyle = '#f5e3ae'; c.beginPath(); c.arc(508, 76, 40, 0, 7); c.fill();
      c.fillStyle = 'rgba(245,227,174,.25)'; c.beginPath(); c.arc(508, 76, 62, 0, 7); c.fill();
      // barn silhouette
      c.fillStyle = '#33203a';
      c.fillRect(38, 218, 130, 118);
      c.beginPath(); c.moveTo(28, 218); c.lineTo(103, 162); c.lineTo(178, 218); c.fill();
      c.fillStyle = '#ffca6a'; c.fillRect(88, 252, 30, 36);
      c.strokeStyle = '#33203a'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(103, 252); c.lineTo(103, 288); c.stroke();
      c.beginPath(); c.moveTo(88, 270); c.lineTo(118, 270); c.stroke();
      // field rows
      c.fillStyle = '#3d2c2e'; c.fillRect(0, 330, W, H - 330);
      c.strokeStyle = 'rgba(232,180,100,.35)'; c.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        c.beginPath(); c.moveTo(W / 2 + (i - 2.5) * 40, 332);
        c.lineTo(W / 2 + (i - 2.5) * 190, H); c.stroke();
      }
      // scarecrow
      c.strokeStyle = '#6b4a2e'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(452, 210); c.lineTo(452, 348); c.stroke();
      c.beginPath(); c.moveTo(398, 252); c.lineTo(506, 240); c.stroke();
      c.fillStyle = '#7a5a8a'; rr(c, 424, 238, 56, 76, 10); c.fill();
      c.fillStyle = '#e8d9a8'; c.beginPath(); c.arc(452, 214, 24, 0, 7); c.fill();
      c.fillStyle = '#d9a03c'; c.beginPath(); c.ellipse(452, 196, 40, 10, 0, 0, 7); c.fill();
      c.fillRect(430, 168, 44, 28);
    },
    props: [
      ['pumpkin', 96, 398, 84, '#e87a2e'], ['pumpkin', 238, 412, 70, '#d96a1e'],
      ['pumpkin', 386, 404, 78, '#f28c3c'], ['pumpkin', 528, 412, 64, '#e87a2e'],
      ['pumpkin', 168, 356, 52, '#c85a1e'], ['pumpkin', 322, 360, 56, '#e87a2e'],
      ['cat', 452, 404, 66, '#1e1e28'], ['lamp', 262, 268, 58, '#8a3a2e'],
      ['candle', 120, 300, 50, '#f2e6cf'], ['mushroom', 548, 352, 52, '#c83a3a'],
      ['mushroom', 56, 344, 44, '#e88a3c'], ['bird', 330, 110, 58, '#2c2c3a'],
      ['bird', 180, 76, 46, '#3a3a4e'], ['star', 262, 150, 34, '#ffd76a'],
      ['moon', 92, 84, 56, '#f5e3ae'], ['hat', 452, 150, 54, '#5a3a6b'],
      ['key', 210, 318, 50, '#e8b64c'], ['book', 516, 300, 50, '#4a2c5c'],
      ['teapot', 300, 300, 54, '#8a4a3a'], ['flower', 404, 338, 44, '#c86ae8'],
      ['leaf', 140, 168, 44, '#e88a3c'], ['bottle', 372, 208, 50, '#5a7a3e'],
    ],
  },
];

// ---------- audio (WebAudio, no files) ----------
let AC = null;
function tone(freq, t0, dur, type = 'sine', vol = .16) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, AC.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + t0 + dur);
  o.connect(g).connect(AC.destination);
  o.start(AC.currentTime + t0); o.stop(AC.currentTime + t0 + dur);
}
const sfx = {
  found(combo) { const base = 523 * Math.pow(1.122, Math.min(combo, 8)); tone(base, 0, .35); tone(base * 1.5, .07, .4); },
  wrong() { tone(160, 0, .22, 'triangle', .2); tone(118, .05, .3, 'triangle', .18); },
  hint() { tone(880, 0, .25); tone(1174, .1, .35); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .13, .55)); },
};

// ---------- game state ----------
const DIFFS = 7;
const MUTATIONS = ['vanish', 'recolour', 'slide', 'grow', 'flip', 'swap', 'shrink'];
const ALT_COLOURS = ['#e84a6a', '#3cc8e8', '#ffd23c', '#7ae85d', '#c86ae8', '#f28c3c', '#f2f0e8'];
const SWAP_TYPES = Object.keys(PAINTERS);

const state = {
  room: 0, seed: 1, props: [], diffs: [], found: new Set(),
  score: 0, combo: 0, hints: 3, seconds: 0, running: false,
  marks: [], hintMark: null, lens: false, mouse: null, cleared: new Set(),
};

function buildRoom(roomIdx, seed) {
  const room = ROOMS[roomIdx];
  const rng = mulberry(seed * 7919 + roomIdx * 104729 + 13);
  // base props with a whisper of seeded jitter (shared by both pictures)
  const props = room.props.map(([type, x, y, s, col]) => ({
    type, col, s,
    x: x + (rng() - .5) * 10, y: y + (rng() - .5) * 8,
    flip: false, rot: (rng() - .5) * .12,
  }));
  // choose seven well-spread props to tamper with
  const order = props.map((_, i) => i).sort(() => rng() - .5);
  const chosen = [];
  for (const i of order) {
    if (chosen.length >= DIFFS) break;
    if (chosen.every(j => Math.hypot(props[i].x - props[j].x, props[i].y - props[j].y) > 105)) chosen.push(i);
  }
  for (const i of order) { if (chosen.length >= DIFFS) break; if (!chosen.includes(i)) chosen.push(i); }

  const diffs = chosen.map((pi, k) => {
    const kind = MUTATIONS[k % MUTATIONS.length];
    const orig = props[pi];
    const forged = { ...orig };
    if (kind === 'vanish') forged.gone = true;
    if (kind === 'recolour') forged.col = pick(rng, ALT_COLOURS.filter(c2 => c2 !== orig.col));
    if (kind === 'slide') { forged.x += (orig.x < W / 2 ? 1 : -1) * (46 + rng() * 22); forged.y += (rng() - .5) * 30; }
    if (kind === 'grow') forged.s = orig.s * 1.55;
    if (kind === 'shrink') forged.s = orig.s * .52;
    if (kind === 'flip') { forged.flip = !orig.flip; forged.rot = orig.rot + (rng() > .5 ? .5 : -.5); }
    if (kind === 'swap') forged.type = pick(rng, SWAP_TYPES.filter(t => t !== orig.type));
    return { pi, kind, orig, forged, cx: (orig.x + forged.x) / 2, cy: (orig.y + forged.y) / 2,
             r: Math.max(orig.s, forged.s) * .62 + 16 };
  });
  return { props, diffs };
}

function startRoom(roomIdx, seed) {
  state.room = roomIdx; state.seed = seed;
  const { props, diffs } = buildRoom(roomIdx, seed);
  state.props = props; state.diffs = diffs;
  state.found = new Set(); state.combo = 0; state.hints = 3;
  state.seconds = 0; state.running = true; state.marks = []; state.hintMark = null;
  document.getElementById('toast').classList.remove('show');
  document.querySelectorAll('#rooms button[data-room]').forEach((b, i) =>
    b.classList.toggle('active', i === roomIdx));
  document.getElementById('sceneName').textContent =
    `${ROOMS[roomIdx].name} — ${ROOMS[roomIdx].blurb}`;
  updateHud(); draw();
}

// ---------- rendering ----------
const leftC = document.getElementById('left'), rightC = document.getElementById('right');

function paintPicture(canvas, forgedSide) {
  const c = canvas.getContext('2d');
  const room = ROOMS[state.room];
  room.backdrop(c, mulberry(state.seed * 31 + state.room * 7 + 5));
  const forgedBy = new Map(state.diffs.map(d => [d.pi, d.forged]));
  state.props.forEach((p, i) => {
    const q = forgedSide && forgedBy.has(i) ? forgedBy.get(i) : p;
    if (q.gone) return;
    c.save(); c.translate(q.x, q.y); c.rotate(q.rot || 0);
    if (q.flip) c.scale(-1, 1);
    c.fillStyle = 'rgba(0,0,0,.22)';
    c.beginPath(); c.ellipse(0, q.s * .52, q.s * .42, q.s * .1, 0, 0, 7); c.fill();
    PAINTERS[q.type](c, q.s, q.col);
    c.restore();
  });
  // found rings
  for (const d of state.diffs) {
    if (!state.found.has(d.pi)) continue;
    const q = forgedSide ? d.forged : d.orig;
    const x = q.gone ? d.orig.x : q.x, y = q.gone ? d.orig.y : q.y;
    c.strokeStyle = '#39e87a'; c.lineWidth = 3.5;
    c.setLineDash([]);
    c.beginPath(); c.arc(x, y, Math.max(d.orig.s, d.forged.s) * .58 + 8, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(57,232,122,.4)'; c.lineWidth = 8;
    c.beginPath(); c.arc(x, y, Math.max(d.orig.s, d.forged.s) * .58 + 8, 0, 7); c.stroke();
  }
  // hint pulse
  if (state.hintMark && state.hintMark.side === (forgedSide ? 'right' : 'left')) {
    const { x, y, t } = state.hintMark;
    const r = 34 + Math.sin(t * 6) * 7;
    c.strokeStyle = '#ffd23c'; c.lineWidth = 3.5; c.setLineDash([8, 6]);
    c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]);
  }
  // wrong-click marks
  const now = performance.now();
  for (const m of state.marks) {
    if (m.side !== (forgedSide ? 'right' : 'left')) continue;
    const age = (now - m.at) / 700;
    if (age > 1) continue;
    c.strokeStyle = `rgba(255,80,80,${1 - age})`; c.lineWidth = 4; c.lineCap = 'round';
    const r = 13;
    c.beginPath();
    c.moveTo(m.x - r, m.y - r); c.lineTo(m.x + r, m.y + r);
    c.moveTo(m.x + r, m.y - r); c.lineTo(m.x - r, m.y + r); c.stroke();
  }
  // magnifier lens
  if (state.lens && state.mouse && state.mouse.side === (forgedSide ? 'right' : 'left')) {
    const { x, y } = state.mouse, R = 74, Z = 2.1;
    c.save();
    c.beginPath(); c.arc(x, y, R, 0, 7); c.clip();
    c.drawImage(canvas, x - R / Z, y - R / Z, 2 * R / Z, 2 * R / Z, x - R, y - R, 2 * R, 2 * R);
    c.restore();
    c.strokeStyle = '#c9a24d'; c.lineWidth = 5;
    c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke();
    c.strokeStyle = '#8a6a2f'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + R * .72, y + R * .72); c.lineTo(x + R * 1.12, y + R * 1.12); c.stroke();
  }
}

function draw() { paintPicture(leftC, false); paintPicture(rightC, true); }

function updateHud() {
  document.getElementById('found').textContent = `${state.found.size} / ${DIFFS}`;
  const m = Math.floor(state.seconds / 60), s = Math.floor(state.seconds % 60);
  document.getElementById('timer').textContent = `${m}:${String(s).padStart(2, '0')}`;
  document.getElementById('score').textContent = state.score;
  document.getElementById('combo').textContent = '×' + (1 + Math.min(state.combo, 7));
  const hb = document.getElementById('hintBtn');
  if (hb) { hb.textContent = `💡 Hint (${state.hints})`; hb.disabled = state.hints <= 0; }
}

// ---------- play ----------
function accuse(side, x, y) {
  if (!state.running) return;
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
  const hit = state.diffs.find(d => !state.found.has(d.pi) &&
    Math.hypot(x - d.cx, y - d.cy) <= d.r);
  if (hit) {
    state.found.add(hit.pi);
    state.combo += 1;
    state.score += 100 * (1 + Math.min(state.combo - 1, 7));
    if (state.hintMark && Math.hypot(state.hintMark.x - hit.cx, state.hintMark.y - hit.cy) < 60)
      state.hintMark = null;
    sfx.found(state.combo);
    if (state.found.size >= DIFFS) return winRoom();
  } else {
    state.combo = 0; state.seconds += 5; state.score = Math.max(0, state.score - 25);
    state.marks.push({ side, x, y, at: performance.now() });
    sfx.wrong();
    setTimeout(draw, 720);
  }
  updateHud(); draw();
}

function winRoom() {
  state.running = false;
  state.cleared.add(state.room);
  const timeBonus = Math.max(0, 600 - Math.floor(state.seconds) * 2);
  state.score += timeBonus;
  const stars = state.seconds <= 90 ? 3 : state.seconds <= 180 ? 2 : 1;
  document.getElementById('toastTitle').textContent =
    state.cleared.size >= ROOMS.length ? 'The museum is honest again' : 'Room cleared';
  document.getElementById('toastStars').textContent = '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars);
  const m = Math.floor(state.seconds / 60), s = Math.floor(state.seconds % 60);
  document.getElementById('toastText').textContent =
    `All seven tamperings exposed in ${m}:${String(s).padStart(2, '0')} · time bonus +${timeBonus} · score ${state.score}`;
  document.getElementById('nextBtn').textContent =
    state.cleared.size >= ROOMS.length ? 'Tour again ↺' : 'Next room →';
  document.getElementById('toast').classList.add('show');
  sfx.win(); updateHud(); draw();
}

function useHint() {
  if (!state.running || state.hints <= 0) return;
  const left = state.diffs.filter(d => !state.found.has(d.pi));
  if (!left.length) return;
  const d = left[Math.floor(Math.random() * left.length)];
  state.hints -= 1; state.score = Math.max(0, state.score - 50);
  state.hintMark = { side: Math.random() > .5 ? 'left' : 'right', x: d.cx, y: d.cy, t: 0 };
  sfx.hint(); updateHud();
}

// ---------- wiring ----------
const nav = document.getElementById('rooms');
ROOMS.forEach((room, i) => {
  const b = document.createElement('button');
  b.dataset.room = i;
  b.textContent = room.name.split('·')[1].trim();
  b.onclick = () => startRoom(i, (Math.random() * 1e6) | 0);
  nav.appendChild(b);
});
const hintBtn = document.createElement('button');
hintBtn.id = 'hintBtn'; hintBtn.onclick = useHint; nav.appendChild(hintBtn);
const lensBtn = document.createElement('button');
lensBtn.textContent = '🔍 Magnifier';
lensBtn.onclick = () => { state.lens = !state.lens; lensBtn.classList.toggle('active', state.lens); draw(); };
nav.appendChild(lensBtn);
const shuffleBtn = document.createElement('button');
shuffleBtn.textContent = '↺ Reshuffle';
shuffleBtn.onclick = () => startRoom(state.room, (Math.random() * 1e6) | 0);
nav.appendChild(shuffleBtn);
const sceneName = document.createElement('span');
sceneName.id = 'sceneName'; nav.appendChild(sceneName);

for (const [canvas, side] of [[leftC, 'left'], [rightC, 'right']]) {
  canvas.addEventListener('click', e => {
    const r = canvas.getBoundingClientRect();
    accuse(side, (e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height);
  });
  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    state.mouse = { side, x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
    if (state.lens) draw();
  });
  canvas.addEventListener('mouseleave', () => { state.mouse = null; if (state.lens) draw(); });
}
document.getElementById('nextBtn').onclick = () => {
  const next = ROOMS.findIndex((_, i) => !state.cleared.has(i));
  startRoom(next === -1 ? 0 : next, (Math.random() * 1e6) | 0);
};
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'h') useHint();
  else if (k === 'm') lensBtn.onclick();
  else if (k === 'r') shuffleBtn.onclick();
  else if (k >= '1' && k <= '5') startRoom(Number(k) - 1, (Math.random() * 1e6) | 0);
});

// clock + hint pulse
let lastTick = performance.now();
setInterval(() => {
  const now = performance.now();
  if (state.running) state.seconds += (now - lastTick) / 1000;
  lastTick = now;
  if (state.hintMark) { state.hintMark.t += .12; draw(); }
  updateHud();
}, 120);

// ---------- boot / screenshot staging ----------
// ?shot=play&level=1&found=3&seed=7&time=47 stages a mid-game picture;
// ?shot=win&level=4&seed=9 stages the cleared-room toast. Used only to take
// the entry screenshots from the game's own render.
const shot = params.get('shot');
const startLevel = Math.min(ROOMS.length - 1, Math.max(0, Number(params.get('level') || 0)));
startRoom(startLevel, Number(params.get('seed') || ((Math.random() * 1e6) | 0)));
if (shot) {
  state.seconds = Number(params.get('time') || 47);
  state.score = 0;
  const preFound = shot === 'win' ? DIFFS : Number(params.get('found') || 3);
  state.diffs.slice(0, preFound).forEach((d, i) => {
    state.found.add(d.pi); state.score += 100 * (1 + i);
  });
  state.combo = preFound;
  if (params.get('lens')) {
    state.lens = true;
    const d = state.diffs[preFound] || state.diffs[0];
    state.mouse = { side: 'right', x: d.cx, y: d.cy };
    lensBtn.classList.add('active');
  }
  if (shot === 'win') { state.running = true; winRoom(); }
  else state.running = false;
  updateHud(); draw();
}
