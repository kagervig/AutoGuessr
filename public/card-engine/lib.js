/* Texture library, flags and colour helpers for the AutoGuessr maker cards.
   Every texture is a CSS mask: black marks the shape. The same mask is used
   two ways: as a matte texture (a flat ink colour shows through it) and as an
   etched holo (a foil gradient shows through it). */

const TEX = {
  // Composites, metals and bodywork
  carbon:   { n: 'Carbon twill', g: 'Composites and metals', m: 'linear-gradient(45deg,#000 25%,transparent 25% 50%,#000 50% 75%,transparent 75%) 0 0/8px 8px' },
  kevlar:   { n: 'Kevlar weave', g: 'Composites and metals', m: 'linear-gradient(45deg,#000 25%,transparent 25% 50%,#000 50% 75%,transparent 75%) 0 0/4px 4px, linear-gradient(-45deg,#000 20%,transparent 20% 50%,#000 50% 70%,transparent 70%) 0 0/12px 12px' },
  forged:   { n: 'Forged carbon', g: 'Composites and metals', m: 'repeating-conic-gradient(from 13deg at 30% 40%,#000 0 7deg,transparent 7deg 19deg,#000 19deg 22deg,transparent 22deg 41deg) 0 0/58px 58px, repeating-conic-gradient(from 71deg at 65% 70%,#000 0 5deg,transparent 5deg 23deg) 0 0/43px 43px, linear-gradient(128deg,transparent 48%,#000 49% 50%,transparent 51%) 0 0/37px 29px' },
  brushed:  { n: 'Brushed aluminium', g: 'Composites and metals', m: 'repeating-linear-gradient(0deg,#000 0 1px,transparent 1px 2px,#0009 2px 3px,transparent 3px 5px)' },
  perlage:  { n: 'Engine-turned perlage', g: 'Composites and metals', m: 'repeating-radial-gradient(circle at 50% 50%,#000 0 1px,transparent 1px 3px) 0 0/20px 20px, repeating-radial-gradient(circle at 50% 50%,#000 0 1px,transparent 1px 3px) 10px 10px/20px 20px' },
  diamond:  { n: 'Diamond plate', g: 'Composites and metals', m: 'linear-gradient(45deg,transparent 42%,#000 42% 58%,transparent 58%) 0 0/18px 18px, linear-gradient(-45deg,transparent 42%,#000 42% 58%,transparent 58%) 9px 9px/18px 18px' },
  billet:   { n: 'Billet mill rings', g: 'Composites and metals', m: 'repeating-radial-gradient(circle at 50% 108%,#000 0 1px,transparent 1px 6px)' },
  hammered: { n: 'Hammered copper', g: 'Composites and metals', m: 'radial-gradient(circle at 30% 30%,#000 0 2px,transparent 5px) 0 0/11px 11px, radial-gradient(circle at 70% 60%,#000 0 1.5px,transparent 4px) 0 0/13px 9px, radial-gradient(circle at 50% 50%,#000 0 1px,transparent 3px) 4px 2px/7px 7px' },
  stitch:   { n: 'Alcantara stitching', g: 'Composites and metals', m: 'repeating-linear-gradient(90deg,#000 0 7px,transparent 7px 11px) left 0 top 12px/100% 1.5px no-repeat, repeating-linear-gradient(90deg,#000 0 7px,transparent 7px 11px) left 0 bottom 12px/100% 1.5px no-repeat, repeating-linear-gradient(0deg,#000 0 7px,transparent 7px 11px) left 12px top 0/1.5px 100% no-repeat, repeating-linear-gradient(0deg,#000 0 7px,transparent 7px 11px) right 12px top 0/1.5px 100% no-repeat, radial-gradient(#0006 .6px,transparent 1px) 0 0/3px 3px' },
  honeycomb:{ n: 'Honeycomb grille', g: 'Composites and metals', m: 'radial-gradient(circle,transparent 0 5px,#000 5.5px 7px,transparent 7.5px) 0 0/14px 12px, radial-gradient(circle,transparent 0 5px,#000 5.5px 7px,transparent 7.5px) 7px 6px/14px 12px' },
  // Tyres, road and track
  tread:    { n: 'Directional tread', g: 'Tyres, road and track', m: 'linear-gradient(45deg,transparent 38%,#000 38% 58%,transparent 58%) 0 0/20px 20px, linear-gradient(-45deg,transparent 38%,#000 38% 58%,transparent 58%) 10px 0/20px 20px, repeating-linear-gradient(90deg,#000 0 2px,transparent 2px 40px)' },
  lugs:     { n: 'Rally blocks', g: 'Tyres, road and track', m: 'conic-gradient(#000 0 25%,transparent 0) 0 0/22px 14px, conic-gradient(#000 0 25%,transparent 0) 11px 7px/22px 14px' },
  asphalt:  { n: 'Asphalt grain', g: 'Tyres, road and track', m: 'radial-gradient(#000 .9px,transparent 1.3px) 0 0/7px 7px, radial-gradient(#000 .7px,transparent 1.1px) 3px 4px/11px 11px, radial-gradient(#000 1.2px,transparent 1.6px) 5px 2px/17px 17px, radial-gradient(#000 .8px,transparent 1.2px) 1px 8px/13px 13px' },
  oil:      { n: 'Wet asphalt and oil slick', g: 'Tyres, road and track', m: 'repeating-radial-gradient(ellipse at 30% 40%,#000 0 2px,transparent 2px 9px), repeating-radial-gradient(ellipse at 72% 76%,#000 0 1.5px,transparent 1.5px 10px), radial-gradient(#000 .8px,transparent 1.2px) 0 0/8px 8px' },
  rumble:   { n: 'Rumble strip', g: 'Tyres, road and track', m: 'repeating-linear-gradient(60deg,#000 0 9px,transparent 9px 18px)' },
  skid:     { n: 'Skid marks', g: 'Tyres, road and track', m: 'repeating-linear-gradient(100deg,#000 0 3px,transparent 3px 5px,#000 5px 6px,transparent 6px 34px), radial-gradient(#0008 .7px,transparent 1.2px) 0 0/5px 5px' },
  track:    { n: 'Track map contours', g: 'Tyres, road and track', m: 'repeating-radial-gradient(ellipse at 28% 38%,transparent 0 6px,#000 6px 7.3px), repeating-radial-gradient(ellipse at 82% 82%,transparent 0 5px,#000 5px 6.2px)' },
  checker:  { n: 'Chequered flag', g: 'Tyres, road and track', m: 'repeating-conic-gradient(#000 0 25%,transparent 0 50%) 0 0/14px 14px' },
  chevrons: { n: 'Pit lane chevrons', g: 'Tyres, road and track', m: 'linear-gradient(135deg,#000 25%,transparent 25%) -10px 0/20px 20px, linear-gradient(225deg,#000 25%,transparent 25%) -10px 0/20px 20px, linear-gradient(315deg,#000 25%,transparent 25%) 0 0/20px 20px, linear-gradient(45deg,#000 25%,transparent 25%) 0 0/20px 20px' },
  cobble:   { n: 'Cobblestone and gravel', g: 'Tyres, road and track', m: 'radial-gradient(ellipse 44% 38% at 50% 50%,#000 0 88%,transparent 100%) 0 0/16px 12px, radial-gradient(ellipse 44% 38% at 50% 50%,#000 0 88%,transparent 100%) 8px 6px/16px 12px' },
  salt:     { n: 'Salt flat crust', g: 'Tyres, road and track', m: 'radial-gradient(circle,transparent 0 13px,#000 13.5px 14.6px,transparent 15px) 0 0/32px 28px, radial-gradient(circle,transparent 0 13px,#000 13.5px 14.6px,transparent 15px) 16px 14px/32px 28px' },
  // Mechanical and engineering
  rotor:    { n: 'Drilled brake rotor', g: 'Mechanical', m: 'radial-gradient(#000 1.4px,transparent 2px) 0 0/11px 11px, repeating-conic-gradient(from 0deg at 50% 40%,transparent 0 10deg,#000 10deg 11.5deg,transparent 11.5deg 30deg)' },
  fins:     { n: 'Radiator fins', g: 'Mechanical', m: 'radial-gradient(circle at 50% 0,transparent 0 4px,#000 4px 5.2px,transparent 5.6px) 0 0/10px 5px' },
  gears:    { n: 'Gear teeth', g: 'Mechanical', m: 'radial-gradient(circle,transparent 0 5px,#000 5px 9px,transparent 9px) 0 0/30px 30px, repeating-conic-gradient(from 0deg at 50% 50%,#000 0 12deg,transparent 12deg 30deg) 0 0/30px 30px' },
  blueprint:{ n: 'Blueprint grid', g: 'Mechanical', m: 'linear-gradient(#000 1px,transparent 1px) 0 0/24px 24px, linear-gradient(90deg,#000 1px,transparent 1px) 0 0/24px 24px, linear-gradient(#0007 .5px,transparent .5px) 0 0/6px 6px, linear-gradient(90deg,#0007 .5px,transparent .5px) 0 0/6px 6px' },
  dyno:     { n: 'Dyno graph', g: 'Mechanical', m: 'repeating-radial-gradient(ellipse 220% 100% at 0% 100%,transparent 0 12px,#000 12px 13.5px), linear-gradient(#0006 1px,transparent 1px) 0 0/100% 18px' },
  turbo:    { n: 'Turbo compressor', g: 'Mechanical', m: 'repeating-conic-gradient(from 0deg at 50% 42%,#000 0 2deg,transparent 2deg 12deg), repeating-radial-gradient(circle at 50% 42%,transparent 0 22px,#000 22px 23.5px)' },
  heat:     { n: 'Titanium weld rings', g: 'Mechanical', m: 'repeating-radial-gradient(circle at 50% 50%,#000 0 1.5px,transparent 1.5px 5px) 0 0/34px 34px' },
  pistons:  { n: 'Piston monogram', g: 'Mechanical', m: 'radial-gradient(circle at 25% 30%,#000 0 3px,transparent 3.5px) 0 0/26px 26px, linear-gradient(#000,#000) 16px 13px/3px 10px no-repeat, linear-gradient(#000,#000) 3px 17px/7px 2px' },
  // Lighting, speed and atmosphere
  speed:    { n: 'Speed lines', g: 'Lighting and speed', m: 'repeating-conic-gradient(from 0deg at 88% 46%,#000 0 .7deg,transparent .7deg 5deg)' },
  rain:     { n: 'Rain beads', g: 'Lighting and speed', m: 'radial-gradient(circle at 40% 40%,#000 0 1.6px,transparent 2.6px) 0 0/13px 17px, radial-gradient(circle,#000 0 1px,transparent 2px) 5px 9px/19px 11px, radial-gradient(circle,#000 0 2.2px,transparent 3px) 2px 4px/31px 37px' },
  flutes:   { n: 'Headlight lens flutes', g: 'Lighting and speed', m: 'repeating-linear-gradient(90deg,#000 0 2px,transparent 2px 4px,#0006 4px 6px,transparent 6px 9px)' },
  sunburst: { n: 'Sunburst', g: 'Lighting and speed', m: 'repeating-conic-gradient(from 0deg at 50% 62%,#000 0 6deg,transparent 6deg 12deg)' },
  // Interior, livery and retro
  perforated:{ n: 'Perforated leather', g: 'Interior and livery', m: 'radial-gradient(#000 1.1px,transparent 1.6px) 0 0/6px 6px' },
  tartan:   { n: 'Tartan upholstery', g: 'Interior and livery', m: 'repeating-linear-gradient(0deg,#000 0 2px,transparent 2px 12px,#0009 12px 18px,transparent 18px 26px), repeating-linear-gradient(90deg,#000 0 2px,transparent 2px 12px,#0009 12px 18px,transparent 18px 26px)' },
  quilted:  { n: 'Diamond quilting', g: 'Interior and livery', m: 'repeating-linear-gradient(45deg,#000 0 1px,transparent 1px 16px), repeating-linear-gradient(-45deg,#000 0 1px,transparent 1px 16px)' },
  stripes:  { n: 'Racing stripes', g: 'Interior and livery', m: 'linear-gradient(90deg,transparent 36%,#000 36% 45%,transparent 45% 55%,#000 55% 64%,transparent 64%)' },
  wood:     { n: 'Walnut woodgrain', g: 'Interior and livery', m: 'repeating-radial-gradient(ellipse 320% 42% at 30% 50%,#000 0 1px,transparent 1px 6px), repeating-radial-gradient(ellipse 260% 30% at 80% 20%,#0007 0 1px,transparent 1px 9px)' },
  gauge:    { n: 'Gauge cluster', g: 'Interior and livery', m: 'repeating-conic-gradient(from 200deg at 0% 100%,#000 0 .8deg,transparent .8deg 6deg), repeating-conic-gradient(from 20deg at 100% 0%,#000 0 .8deg,transparent .8deg 6deg)' },
  wheel:    { n: 'Spoked wheels', g: 'Interior and livery', m: 'repeating-conic-gradient(from 0deg at 50% 50%,#000 0 5deg,transparent 5deg 36deg) 0 0/56px 56px, radial-gradient(circle,transparent 0 17px,#000 17px 19px,transparent 19px 23px,#000 23px 24.5px,transparent 25px) 0 0/56px 56px' },
  flower:   { n: 'Flower power', g: 'Interior and livery', m: ['50% 28%', '72% 50%', '50% 72%', '28% 50%'].map(p => `radial-gradient(circle at ${p},#000 0 4px,transparent 4.5px) 0 0/32px 32px`).join(', ') },
  waves:    { n: 'Surf waves', g: 'Interior and livery', m: 'radial-gradient(circle at 50% 100%,transparent 0 9px,#000 9px 11px,transparent 11.5px) 0 0/22px 12px' },
  cross:    { n: 'Nordic cross', g: 'Flags', m: 'linear-gradient(90deg,transparent 28%,#000 28% 40%,transparent 40%), linear-gradient(0deg,transparent 44%,#000 44% 56%,transparent 56%)' },
  union:    { n: 'Union cross', g: 'Flags', m: 'linear-gradient(to top right,transparent 46.5%,#000 46.5% 53.5%,transparent 53.5%), linear-gradient(to bottom right,transparent 46.5%,#000 46.5% 53.5%,transparent 53.5%), linear-gradient(90deg,transparent 43%,#000 43% 57%,transparent 57%), linear-gradient(0deg,transparent 45%,#000 45% 55%,transparent 55%)' },
};

const FOILS = {
  rainbow: 'repeating-linear-gradient(115deg,#ff4f9a 0%,#ffd23f 4%,#3df5c4 8%,#5a8bff 12%,#c46bff 16%,#ff4f9a 20%)',
  heat: 'repeating-linear-gradient(115deg,#e9b44c 0%,#ee6a3c 4%,#a24fd0 8%,#3a6bff 12%,#46c8ea 16%,#e9b44c 20%)',
  gold: 'repeating-linear-gradient(115deg,#c8961e 0%,#ffe8a3 5%,#e0b43c 10%,#fff6d5 15%,#c8961e 20%)',
  silver: 'repeating-linear-gradient(115deg,#9aa3ad 0%,#ffffff 5%,#c3cbd3 10%,#eef3f7 15%,#9aa3ad 20%)',
  copper: 'repeating-linear-gradient(115deg,#c4703a 0%,#ffc79a 5%,#e08a4e 10%,#ffe0c4 15%,#c4703a 20%)',
  emerald: 'repeating-linear-gradient(115deg,#1fbf7a 0%,#b6ffd9 5%,#3fd9a0 10%,#e4fff1 15%,#1fbf7a 20%)',
  sapphire: 'repeating-linear-gradient(115deg,#4b7bff 0%,#bcd2ff 5%,#6fa0ff 10%,#e6eeff 15%,#4b7bff 20%)',
  ruby: 'repeating-linear-gradient(115deg,#ff3d5a 0%,#ffc2cc 5%,#ff6f86 10%,#ffe6ea 15%,#ff3d5a 20%)',
  aurora: 'repeating-linear-gradient(115deg,#7df9c2 0%,#9ad0ff 5%,#d6a8ff 10%,#ffd1e8 15%,#7df9c2 20%)',
  oilslick: 'repeating-linear-gradient(115deg,#ff9a3d 0%,#e04fd0 4%,#5b6bff 8%,#21d4c4 12%,#c6ff4f 16%,#ff9a3d 20%)',
  prisma: 'repeating-linear-gradient(115deg,#ff2d6b 0%,#ff9d2e 3%,#fff06a 6%,#3dffa8 9%,#38d6ff 12%,#5f6bff 15%,#d957ff 18%,#ff2d6b 21%)',
  opal: 'repeating-linear-gradient(115deg,#ffc4e4 0%,#fff3d0 5%,#c9ffe6 10%,#c8e2ff 15%,#e6ccff 20%,#ffc4e4 25%)',
  neon: 'repeating-linear-gradient(115deg,#00e5ff 0%,#7a5cff 5%,#ff3fa4 10%,#ffe14d 15%,#00e5ff 20%)',
};
const FOIL_NAMES = { rainbow: 'Rainbow', heat: 'Heat blue', gold: 'Gold', silver: 'Silver', copper: 'Copper', emerald: 'Emerald', sapphire: 'Sapphire', ruby: 'Ruby', aurora: 'Aurora pastel', oilslick: 'Oil slick', neon: 'Neon', brand: 'Maker colours' };

/* Flags as small SVGs, drawn from simple shapes. Used for the chip, the wash and the stamp. */
function star(cx, cy, r, rot = -90) {
  let pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (rot + i * 36) * Math.PI / 180, rr = i % 2 ? r * 0.4 : r;
    pts.push((cx + rr * Math.cos(a)).toFixed(2) + ',' + (cy + rr * Math.sin(a)).toFixed(2));
  }
  return `<polygon points="${pts.join(' ')}"/>`;
}
const UJ = '<rect width="30" height="20" fill="#012169"/><path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.4"/><path d="M15 0V20M0 10H30" stroke="#fff" stroke-width="6"/><path d="M15 0V20M0 10H30" stroke="#c8102e" stroke-width="3.4"/>';
const FLAGS = {
  IT: { n: 'Italy', s: '<rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/>' },
  FR: { n: 'France', s: '<rect width="10" height="20" fill="#0055a4"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ef4135"/>' },
  DE: { n: 'Germany', s: '<rect width="30" height="7" fill="#000"/><rect y="6.6" width="30" height="7" fill="#dd0000"/><rect y="13.3" width="30" height="6.7" fill="#ffce00"/>' },
  US: { n: 'USA', s: '<rect width="30" height="20" fill="#fff"/>' + [0, 2, 4, 6, 8, 10, 12].map(i => `<rect y="${(i * 20 / 13).toFixed(2)}" width="30" height="${(20 / 13).toFixed(2)}" fill="#b22234"/>`).join('') + '<rect width="12" height="10.8" fill="#3c3b6e"/><g fill="#fff">' + [[2, 2], [5, 2], [8, 2], [3.5, 4.5], [6.5, 4.5], [2, 7], [5, 7], [8, 7], [10, 4.5], [10, 9]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".7"/>`).join('') + '</g>' },
  UK: { n: 'United Kingdom', s: UJ },
  SE: { n: 'Sweden', s: '<rect width="30" height="20" fill="#006aa7"/><rect x="8" width="4" height="20" fill="#fecc00"/><rect y="8" width="30" height="4" fill="#fecc00"/>' },
  JP: { n: 'Japan', s: '<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>' },
  KR: { n: 'South Korea', s: '<rect width="30" height="20" fill="#fff"/><path d="M10 10a5 5 0 0 1 10 0z" fill="#cd2e3a"/><path d="M10 10a5 5 0 0 0 10 0z" fill="#0047a0"/><g stroke="#000" stroke-width="1"><path d="M4 4l3 2M5 3l3 2M23 15l3-2M22 14l3-2M23 5l3 2M4 16l3-2"/></g>' },
  CN: { n: 'China', s: '<rect width="30" height="20" fill="#ee1c25"/><g fill="#ffff00">' + star(5, 5, 3) + star(10, 2, 1) + star(12, 4, 1) + star(12, 7, 1) + star(10, 9, 1) + '</g>' },
  IN: { n: 'India', s: '<rect width="30" height="6.7" fill="#ff9933"/><rect y="6.6" width="30" height="6.8" fill="#fff"/><rect y="13.3" width="30" height="6.7" fill="#138808"/><circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" stroke-width=".7"/>' },
  RU: { n: 'Russia', s: '<rect width="30" height="6.7" fill="#fff"/><rect y="6.6" width="30" height="6.8" fill="#0039a6"/><rect y="13.3" width="30" height="6.7" fill="#d52b1e"/>' },
  CZ: { n: 'Czechia', s: '<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#d7141a"/><path d="M0 0L15 10L0 20z" fill="#11457e"/>' },
  RO: { n: 'Romania', s: '<rect width="10" height="20" fill="#002b7f"/><rect x="10" width="10" height="20" fill="#fcd116"/><rect x="20" width="10" height="20" fill="#ce1126"/>' },
  TR: { n: 'Türkiye', s: '<rect width="30" height="20" fill="#e30a17"/><circle cx="11" cy="10" r="5" fill="#fff"/><circle cx="12.3" cy="10" r="4" fill="#e30a17"/><g fill="#fff">' + star(17.5, 10, 2.2, 0) + '</g>' },
  IR: { n: 'Iran', s: '<rect width="30" height="6.7" fill="#239f40"/><rect y="6.6" width="30" height="6.8" fill="#fff"/><rect y="13.3" width="30" height="6.7" fill="#da0000"/>' },
  ES: { n: 'Spain', s: '<rect width="30" height="20" fill="#aa151b"/><rect y="5" width="30" height="10" fill="#f1bf00"/>' },
  AU: { n: 'Australia', s: '<rect width="30" height="20" fill="#012169"/><svg width="15" height="10" viewBox="0 0 30 20">' + UJ + '</svg><g fill="#fff">' + star(7.5, 15, 2.2) + star(23, 4, 1) + star(20, 9, 1) + star(26, 8, 1) + star(23, 16, 1) + '</g>' },
  VN: { n: 'Vietnam', s: '<rect width="30" height="20" fill="#da251d"/><g fill="#ffcd00">' + star(15, 10, 6) + '</g>' },
  CH: { n: 'Switzerland', s: '<rect width="30" height="20" fill="#d52b1e"/><rect x="13" y="4" width="4" height="12" fill="#fff"/><rect x="9" y="8" width="12" height="4" fill="#fff"/>' },
  RS: { n: 'Serbia', s: '<rect width="30" height="6.7" fill="#c6363c"/><rect y="6.6" width="30" height="6.8" fill="#0c4076"/><rect y="13.3" width="30" height="6.7" fill="#fff"/>' },
};
const flagSVG = (c, extra = '') => `<svg viewBox="0 0 30 20" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"${extra}>${FLAGS[c].s}</svg>`;
const flagURL = c => 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20" preserveAspectRatio="none">${FLAGS[c].s}</svg>`) + '")';

/* Colour helpers */
const hx = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hx(a), B = hx(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
const lum = h => { const [r, g, b] = hx(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const isDark = h => lum(h) < .22;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
