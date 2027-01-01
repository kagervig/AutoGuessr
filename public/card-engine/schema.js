/* AGB part 3: every setting on the card, in one list. The renderer takes its defaults from here,
   and the builder draws its controls from here. Fields marked data:1 belong to the car, not the design. */
const AGS = (() => {
  const R = (k, n, d, min, max, step = 1, u = '', x) => ({ k, n, t: 'range', d, min, max, step, u, ...x });
  const C = (k, n, d, x) => ({ k, n, t: 'color', d, ...x });
  const B = (k, n, d, x) => ({ k, n, t: 'bool', d, ...x });
  const S = (k, n, d, o, x) => ({ k, n, t: 'pick', d, o, ...x });
  const P = (k, n, d, x) => ({ k, n, t: 'pattern', d, ...x });
  const F = (k, n, d, x) => ({ k, n, t: 'font', d, ...x });
  const X = (k, n, d, x) => ({ k, n, t: 'text', d, ...x });
  const H = n => ({ h: n });
  const when = (k, ...v) => ({ if: [k, v] });
  const BLEND = { screen: 'Screen', 'color-dodge': 'Colour dodge', overlay: 'Overlay', 'hard-light': 'Hard light', 'soft-light': 'Soft light', normal: 'Solid' };
  const FOILC = { rainbow: 'Rainbow', heat: 'Heat blue', gold: 'Gold', silver: 'Silver', copper: 'Copper', emerald: 'Emerald', sapphire: 'Sapphire', ruby: 'Ruby', aurora: 'Aurora', oilslick: 'Oil slick', neon: 'Neon', prisma: 'Full spectrum', opal: 'Opal', brand: 'Maker colours', custom: 'Your own' };
  const FOIL2 = { none: 'Off', ...FOILC }; delete FOIL2.custom; const TWO = Object.keys(FOIL2).slice(1);
  const RUN = { bands: 'Bands', prism: 'Sharp prism', rings: 'Rings', sweep: 'Sweep', plaid: 'Crossed', liquid: 'Liquid' };
  const CASE = { up: 'CAPITALS', as: 'As typed', low: 'lower case' };
  const SECT = [
    { id: 'card', n: 'Card shape', f: [
      S('shape', 'Outline', 'round', FP.SHAPES, { art: 'shape' }), R('r', 'Corner size', 16, 0, 60), R('w', 'Width', 360, 300, 520, 2, 'px'), R('h', 'Height', 504, 320, 640, 2, 'px'),
      R('pad', 'Edge to content', 21, 8, 44, 1, 'px'), R('gap', 'Space between parts', 7, 0, 20, 1, 'px'), C('edge', 'Edge colour', '#050505'), R('edgeW', 'Edge line', 1.5, 0, 6, .5, 'px')] },
    { id: 'colors', n: 'Colours', f: [
      C('p', 'Main', '#d6001c', { raw: 1 }), C('s', 'Paper', '#f2efe9', { raw: 1 }), C('a', 'Accent', '#111111', { raw: 1 }), C('ink', 'Text', 'auto', { auto: 1 }), C('ink2', 'Small text and marks', 'auto', { auto: 1 })] },
    { id: 'layout', n: 'Layout', f: [
      S('mode', 'Arrangement', 'stack', { stack: 'Classic', full: 'Full art', side: 'Side by side' }), R('split', 'Photo column', 50, 30, 70, 1, '%', when('mode', 'side')),
      S('spare', 'Spare space goes to', 'gaps', { photo: 'Photo', gaps: 'Gaps', none: 'Bottom' }), R('scrim', 'Shade behind text', 85, 0, 100, 1, '%', when('mode', 'full')),
      { k: 'order', n: 'Order of parts', t: 'order', d: ['head', 'photo', 'title', 'sub', 'quote', 'time', 'stats', 'foot'] }] },
    { id: 'bg', n: 'Background', f: [
      S('style', 'Style', 'glow', { solid: 'Plain', fade: 'Fade down', glow: 'Glow', split: 'Two tone', diag: 'Diagonal', wedge: 'Wedge', twin: 'Twin stripes', side: 'Side stripe', sun: 'Sun rays', arcs: 'Corner arcs', horizon: 'Horizon', chevron: 'Big chevron', cross: 'Offset cross', blocks: 'Colour blocks', steps: 'Speed steps', hills: 'Hills' }, { art: 'bg' }),
      C('c1', 'Colour 1', '$pd'), C('c2', 'Colour 2', '$p'), C('c3', 'Colour 3', '$a'), R('at', 'Position', 30, 0, 100, 1, '%'), R('mix', 'Strength', 60, 0, 100, 1, '%'),
      H('Texture'), P('tex', 'Texture 1', 'carbon', { none: 1 }), C('texC', 'Colour', '$ink'), R('texO', 'Strength', 7, 0, 60, 1, '%'), R('texS', 'Size', 1, .3, 4, .05, '×'), R('texA', 'Angle', 0, -90, 90, 1, '°'), R('texW', 'Line weight', 1, .3, 3, .1),
      P('tex2', 'Texture 2', '', { none: 1 }), C('tex2C', 'Colour', '$a'), R('tex2O', 'Strength', 15, 0, 60, 1, '%'), R('tex2S', 'Size', 1, .3, 4, .05, '×'), R('tex2A', 'Angle', 0, -90, 90, 1, '°'),
      H('Extras'), R('flag', 'Flag wash', 8, 0, 60, 1, '%'), R('vig', 'Darker edges', 20, 0, 100, 1, '%'), R('seed', 'Texture variation', 1, 1, 99)] },
    { id: 'photo', n: 'Photo', f: [
      { k: 'src', n: 'Photo', t: 'photo', d: 'abarth', data: 1 }, R('zoom', 'Zoom', 1, 1, 3, .02, '×', { data: 1 }), R('x', 'Left and right', 50, 0, 100, 1, '%', { data: 1 }), R('y', 'Up and down', 42, 0, 100, 1, '%', { data: 1 }), B('flip', 'Mirror', false, { data: 1 }),
      H('Window'), S('shape', 'Shape', 'round', FP.WINDOWS, { art: 'win' }), R('h', 'Height', 150, 70, 420, 1, 'px'), R('r', 'Corner size', 8, 0, 60), R('bleed', 'Wider than text', 0, -20, 24, 1, 'px'),
      H('Look'), S('look', 'Filter', 'none', { none: 'None', mono: 'Black and white', sepia: 'Sepia', cool: 'Cool', warm: 'Warm', night: 'Night', faded: 'Faded', duo: 'Two colour' }), R('bri', 'Brightness', 100, 40, 170, 1, '%'), R('con', 'Contrast', 100, 40, 180, 1, '%'), R('sat', 'Colour', 100, 0, 220, 1, '%'),
      R('tint', 'Tint', 0, 0, 100, 1, '%'), C('tintC', 'Tint colour', '$p'), R('vig', 'Darker edges', 35, 0, 100, 1, '%'), P('tex', 'Print texture', '', { none: 1 }), R('texO', 'Print strength', 25, 0, 100, 1, '%'), R('texS', 'Print size', .5, .2, 3, .05, '×')] },
    { id: 'car', n: 'Car cutout', f: [
      B('on', 'Car breaks out of the frame', true), { k: 'cut', n: 'Cutout image', t: 'cutout', d: '', data: 1 }, R('bt', 'Past the top', 14, 0, 60, 1, 'px'), R('br', 'Past the right', 0, 0, 40, 1, 'px'), R('bb', 'Past the bottom', 10, 0, 40, 1, 'px'), R('bl', 'Past the left', 14, 0, 40, 1, 'px'),
      R('size', 'Car size', 100, 80, 150, 1, '%'), R('dx', 'Move sideways', 0, -80, 80, 1, 'px'), R('dy', 'Move up or down', 0, -60, 60, 1, 'px'),
      R('line', 'Sticker outline', 0, 0, 6, .5, 'px'), C('lineC', 'Outline colour', '#ffffff'), R('glow', 'Glow', 0, 0, 20, 1, 'px'), C('glowC', 'Glow colour', '$al'), R('shadow', 'Shadow', 0, 0, 100, 1, '%'), R('glint', 'Glints on chrome and glass', 45, 0, 100, 1, '%')] },
    { id: 'holo', n: 'Holo foil', f: [
      B('on', 'Holo foil', true), S('color', 'Foil colour', 'rainbow', FOILC, { art: 'foil' }), C('k1', 'Your colour 1', '#ff4f9a', { raw: 1, ...when('color', 'custom') }), C('k2', 'Your colour 2', '#ffd23f', { raw: 1, ...when('color', 'custom') }), C('k3', 'Your colour 3', '#3df5c4', { raw: 1, ...when('color', 'custom') }), C('k4', 'Your colour 4', '#5a8bff', { raw: 1, ...when('color', 'custom') }),
      S('style', 'How colour runs', 'bands', { bands: 'Bands', prism: 'Sharp prism', rings: 'Rings', sweep: 'Sweep', plaid: 'Crossed', liquid: 'Liquid' }, { art: 'paint' }), R('scale', 'Colour spread', 1, .25, 3, .05, '×'), R('angle', 'Colour angle', 25, -90, 90, 1, '°'), R('sat', 'Colour strength', 100, 0, 160, 1, '%'), R('bri', 'Brightness', 100, 40, 150, 1, '%'),
      H('Where it shows'), R('body', 'Background', 75, 0, 100, 1, '%'), R('photo', 'Photo background', 50, 0, 100, 1, '%'), R('frame', 'Frame', 60, 0, 100, 1, '%'), R('panel', 'Panel, bars and marks', 60, 0, 100, 1, '%'), R('name', 'Maker name', 100, 0, 100, 1, '%'), R('all', 'Sheen over everything', 12, 0, 100, 1, '%'),
      H('Main pattern'), P('p1', 'Pattern', 'tread', { none: 1 }), R('p1S', 'Size', 1, .3, 4, .05, '×'), R('p1A', 'Angle', -14, -90, 90, 1, '°'), R('p1W', 'Line weight', 1.2, .3, 4, .1), R('p1O', 'Strength', 90, 0, 100, 1, '%'), C('p1T', 'Tint', 'foil', { foil: 1 }), C('p1T2', 'Crosswise thread tint', 'foil', { foil: 1, ...when('p1', ...AGP.WEAVES) }),
      H('Second pattern'), P('p2', 'Pattern', 'contours', { none: 1 }), R('p2S', 'Size', 1, .3, 4, .05, '×'), R('p2A', 'Angle', 14, -90, 90, 1, '°'), R('p2W', 'Line weight', .8, .3, 4, .1), R('p2O', 'Strength', 60, 0, 100, 1, '%'), C('p2T', 'Tint', 'foil', { foil: 1 }), C('p2T2', 'Crosswise thread tint', 'foil', { foil: 1, ...when('p2', ...AGP.WEAVES) }),
      H('Photo pattern'), P('p3', 'Pattern', 'ice', { none: 1 }), R('p3S', 'Size', 1, .3, 4, .05, '×'), R('p3A', 'Angle', 0, -90, 90, 1, '°'), R('p3O', 'Strength', 100, 0, 100, 1, '%'), C('p3T', 'Tint', 'foil', { foil: 1 }), C('p3T2', 'Crosswise thread tint', 'foil', { foil: 1, ...when('p3', ...AGP.WEAVES) }),
      H('Super holo'), S('c2', 'Second foil', 'none', FOIL2, { art: 'foil' }), S('style2', 'How it runs', 'liquid', RUN, { art: 'paint2', ...when('c2', ...TWO) }), R('scale2', 'Second foil spread', 1, .25, 3, .05, '×', when('c2', ...TWO)), R('angle2', 'Second foil angle', -40, -90, 90, 1, '°', when('c2', ...TWO)),
      R('ray', 'Light rays', 0, 0, 100, 1, '%'), R('rayN', 'Number of rays', 16, 4, 40), R('raySp', 'How far rays turn', 50, 0, 100, 1, '%'), P('et', 'Etched lines', '', { none: 1 }), R('etO', 'Etched line strength', 45, 0, 100, 1, '%'), R('etS', 'Etched line size', 1, .3, 4, .05, '×'), R('rim', 'Foil edge', 0, 0, 14, .5, 'px'), B('turns', 'Frame flashes in sections', false), R('still', 'Extra shine held still', 0, 0, 100, 1, '%'),
      H('Light'), R('fill', 'Plain foil under patterns', 38, 0, 100, 1, '%'), R('bars', 'Light bars', 45, 0, 100, 1, '%'), R('hot', 'Bright spot', 60, 0, 100, 1, '%'), R('rest', 'Shine at rest', 65, 0, 100, 1, '%'), R('move', 'How far it shifts', 60, 0, 100, 1, '%'), S('blend', 'Blend, background', 'screen', BLEND), S('blendF', 'Blend, frame', 'hard-light', BLEND), R('fade', 'Clear space behind text', 78, 0, 100, 1, '%'), R('seed', 'Pattern variation', 1, 1, 99)] },
    { id: 'glit', n: 'Glitter and glare', f: [
      R('amt', 'Glitter amount', 45, 0, 100, 1, '%'), R('size', 'Glitter size', 1, .4, 3, .1, '×'), S('shape', 'Shape', 'mix', { mix: 'Mixed', dot: 'Dots', star: 'Sparkles', square: 'Squares', hex: 'Hexagons', dia: 'Diamonds' }), C('color', 'Colour', 'foil', { foil: 1 }), S('area', 'Where', 'edge', { all: 'Everywhere', edge: 'Frame and photo', frame: 'Frame only', photo: 'Photo only' }), R('bright', 'Brightness', 80, 0, 100, 1, '%'),
      H('Glare'), S('gl', 'Style', 'spot', { spot: 'Soft spot', sweep: 'Diagonal sweep', window: 'Window light', none: 'None' }), R('glO', 'Strength', 45, 0, 100, 1, '%'), R('glS', 'Size', 55, 15, 120, 1, '%'), C('glC', 'Colour', '#ffffff')] },
    { id: 'name', n: 'Maker name', f: [
      X('text', 'Name', 'Abarth', { data: 1 }), F('font', 'Font', 'saira-condensed'), R('size', 'Largest size', 31, 12, 60), S('case', 'Letters', 'up', CASE), R('ls', 'Letter spacing', 0, -5, 40, 1, '%'), R('slant', 'Slant', 10, -20, 25, 1, '°'), S('al', 'Position', 'l', { l: 'Left', c: 'Centre', r: 'Right' }),
      C('color', 'Colour', 'auto', { auto: 1 }), R('out', 'Outline', 0, 0, 6, .5, 'px'), C('outC', 'Outline colour', '#000000'), R('sh', 'Shadow', 40, 0, 100, 1, '%'), C('shC', 'Shadow colour', '#000000'), R('shD', 'Shadow distance', 1, 0, 6, .5, 'px')] },
    { id: 'badge', n: 'Badge and flag', f: [
      B('on', 'Edition badge', true), X('text', 'Badge text', 'Carbon Edition'), S('shape', 'Badge shape', 'rect', { rect: 'Box', pill: 'Pill', slant: 'Slanted', tag: 'Tag', hex: 'Hexagon', line: 'Outline', text: 'No shape' }), C('bg', 'Badge colour', 'auto', { auto: 1 }), C('fg', 'Badge text colour', 'auto', { auto: 1 }), R('size', 'Badge size', 10, 7, 15, .5, 'px'), F('font', 'Font', 'inter'),
      H('Flag'), B('flag', 'Flag', true), { k: 'cc', n: 'Country', t: 'country', d: 'IT', data: 1 }, S('fs', 'Flag shape', 'rect', { rect: 'Flag', round: 'Round', shield: 'Shield' }), R('fz', 'Flag size', 20, 12, 34, 1, 'px')] },
    { id: 'title', n: 'Model and year', f: [
      B('on', 'Show', true), X('text', 'Model', 'Abarth 595 Competizione', { data: 1 }), X('year', 'Year', '2017', { data: 1 }), F('font', 'Font', 'inter'), R('size', 'Largest size', 15, 9, 30, .5, 'px'), S('case', 'Letters', 'as', CASE), C('color', 'Colour', '$ink'), C('yc', 'Year colour', '$ink2'), S('ys', 'Year style', 'plain', { plain: 'Plain', box: 'Boxed', big: 'Large', none: 'Hidden' }),
      H('Line under it'), B('sub', 'Show', true), X('home', 'Text', 'Turin · Italy', { data: 1 }), R('subS', 'Size', 10.5, 7, 16, .5, 'px')] },
    { id: 'rare', n: 'Rarity mark', f: [
      B('on', 'Show', true), S('shape', 'Shape', 'dia', { dia: 'Diamond', star: 'Star', dot: 'Dot', hex: 'Hexagon', bolt: 'Bolt', wheel: 'Wheel', piston: 'Bar', flag: 'Pennant', prism: 'Prism star' }), R('n', 'Filled', 3, 0, 8), R('of', 'Out of', 4, 1, 8), R('size', 'Size', 8, 4, 18, .5, 'px'), C('color', 'Colour', '$ink2'), S('at', 'Where', 'sub', { sub: 'Under the model', photo: 'On the photo', foot: 'In the footer' })] },
    { id: 'panel', n: 'Info panel', f: [
      C('bg', 'Colour', '$k'), R('op', 'Strength', 45, 0, 100, 1, '%'), R('r', 'Corner size', 8, 0, 24), R('line', 'Outline', 1, 0, 4, .5, 'px'), C('lineC', 'Outline colour', '$ink2'), P('tex', 'Texture', '', { none: 1 }), R('texO', 'Texture strength', 12, 0, 60, 1, '%'), R('words', 'Shade behind other words', 45, 0, 100, 1, '%')] },
    { id: 'quote', n: 'Fact', f: [
      B('on', 'Show', false), X('text', 'Text', 'Carlo Abarth tuned little Fiats into giant killers, with famously loud exhausts.', { data: 1, long: 1 }), F('font', 'Font', 'inter'), R('size', 'Size', 11.5, 8, 18, .5, 'px'), S('mark', 'Mark', 'quote', { quote: 'Quote mark', bar: 'Side line', key: 'Did you know', none: 'None' }), S('al', 'Line up', 'l', { l: 'Left', c: 'Centre' }), C('color', 'Colour', '$ink')] },
    { id: 'time', n: 'Timeline', f: [
      B('on', 'Show', false), S('style', 'Style', 'dots', { dots: 'Dots', road: 'Road', ticks: 'Ruler', flags: 'Flags', boxes: 'Boxes' }), R('size', 'Text size', 10.5, 7, 15, .5, 'px'), C('color', 'Colour', '$ink2'), { k: 'items', n: 'Moments', t: 'moments', d: [['1956', '750 Zagato'], ['1961', '850 TC'], ['2008', '500']], data: 1 }] },
    { id: 'stats', n: 'Stats', f: [
      B('on', 'Show', true), S('style', 'Style', 'boxes', { boxes: 'Boxes', rows: 'Rows', blocks: 'Blocks', dials: 'Dials', big: 'Big numbers', table: 'Table' }), R('cols', 'Columns', 2, 1, 4), R('rh', 'Row height', 34, 18, 70, 1, 'px'), F('font', 'Number font', 'inter'), R('size', 'Number size', 13, 9, 26, .5, 'px'), F('lfont', 'Label font', 'inter'), R('ls', 'Label size', 9, 6, 13, .5, 'px'),
      B('bars', 'Bars', true), B('icons', 'Icons', false), C('color', 'Bars and labels', '$ink2'), C('bg', 'Box colour', '$ink'), R('bgO', 'Box strength', 9, 0, 60, 1, '%'), R('r', 'Box corners', 6, 0, 20), R('gap', 'Space between', 5, 0, 14, 1, 'px'),
      S('up', 'Power in', 'hp', { hp: 'hp', kW: 'kW', PS: 'PS' }), S('us', 'Speed in', 'km/h', { mph: 'mph', 'km/h': 'km/h' }), S('uw', 'Weight in', 'kg', { kg: 'kg', lb: 'lb' }),
      { k: 'items', n: 'Stats and order', t: 'stats', data: 1, d: [['power', 'Power', '178 hp', 1], ['top', 'Top speed', '225 km/h', 1], ['zs', '0 to 100 km/h', '6.7 s', 1], ['weight', 'Weight', '1,110 kg', 1], ['price', 'Market value', 'US$20,000', 1], ['made', 'Number built', '10,000', 1], ['torque', 'Torque', '', 0], ['engine', 'Engine', '', 0], ['cyl', 'Cylinders', '', 0], ['drive', 'Drive', '', 0], ['gear', 'Gearbox', '', 0], ['length', 'Length', '', 0], ['design', 'Designer', '', 0], ['seats', 'Seats', '', 0], ['eco', 'Economy', '', 0], ['score', 'Guess difficulty', '', 0]] }] },
    { id: 'foot', n: 'Footer', f: [
      B('on', 'Show', true), X('set', 'Set name', ''), X('no', 'Card number', '001/135 H', { data: 1 }), X('right', 'Right side', '', { data: 1 }), R('size', 'Size', 8.5, 6, 12, .5, 'px'), C('color', 'Colour', '$ink2'), S('code', 'Extra mark', 'none', { none: 'None', bar: 'Barcode', dots: 'Code dots', check: 'Chequers' })] },
    { id: 'seal', n: 'Seal and stamp', f: [
      B('on', 'Holo seal', false), S('shape', 'Seal shape', 'scal', { scal: 'Scalloped', round: 'Round', star: 'Starburst', hex: 'Hexagon', shield: 'Shield', oval: 'Oval' }), S('mark', 'Mark', 'wheel', { wheel: 'Wheel', steer: 'Steering wheel', flag: 'Chequered flag', gauge: 'Gauge', bolt: 'Bolt', star: 'Star', q: 'Question mark', road: 'Road' }), R('size', 'Size', 44, 20, 110, 1, 'px'), R('x', 'Left and right', 86, 0, 100, 1, '%'), R('y', 'Up and down', 88, 0, 100, 1, '%'), R('rot', 'Turn', 0, -45, 45, 1, '°'), C('color', 'Colour', '$steel'), P('tex', 'Seal pattern', 'swirl'),
      H('Rubber stamp'), B('st', 'Show stamp', false), X('text', 'Stamp text', 'FIRST EDITION'), F('font', 'Font', 'saira-stencil-one'), R('sz', 'Size', 18, 8, 48, 1, 'px'), R('sx', 'Left and right', 74, 0, 100, 1, '%'), R('sy', 'Up and down', 36, 0, 100, 1, '%'), R('srot', 'Turn', -12, -90, 90, 1, '°'), C('sc', 'Colour', '#c8102e'), R('so', 'Strength', 85, 0, 100, 1, '%')] },
    { id: 'wear', n: 'Age and wear', f: [
      R('edges', 'Yellowed edges', 0, 0, 100, 1, '%'), R('white', 'Whitened corners', 0, 0, 100, 1, '%'), R('scuff', 'Scuffed border', 0, 0, 100, 1, '%'), R('crease', 'Creases', 0, 0, 6), R('scratch', 'Scratches', 0, 0, 30), R('fox', 'Age spots', 0, 0, 60), R('ring', 'Cup rings', 0, 0, 3), R('fade', 'Sun fade', 0, 0, 100, 1, '%'), R('grain', 'Paper grain', 0, 0, 100, 1, '%'), R('tape', 'Tape', 0, 0, 3), R('pins', 'Pin holes', 0, 0, 5), X('price', 'Pencil price', ''), R('seed', 'Wear variation', 7, 1, 999)] },
    { id: 'move', n: 'Tilt and shadow', f: [
      R('x', 'Tilt up and down', 11, 0, 25, 1, '°'), R('y', 'Tilt sideways', 13, 0, 30, 1, '°'), R('stiff', 'Follow speed', 16, 4, 40), R('bounce', 'Bounce', 74, 40, 90), S('idle', 'When left alone', 'none', { none: 'Still', sway: 'Sway', roll: 'Slow roll', shine: 'Shine passes' }), R('speed', 'Idle speed', 50, 10, 100, 1, '%'),
      H('Resting light'), R('lx', 'Left and right', 22, 0, 100, 1, '%'), R('ly', 'Up and down', 12, 0, 100, 1, '%'),
      H('Shadow'), R('sh', 'Strength', 55, 0, 100, 1, '%'), R('shB', 'Softness', 30, 0, 80, 1, 'px'), R('shD', 'Distance', 16, 0, 50, 1, 'px'), C('shC', 'Colour', '#000000'), R('halo', 'Glow around card', 0, 0, 60, 1, 'px'), C('haloC', 'Glow colour', '$al')] },
    { id: 'back', n: 'Card back', f: [
      C('c1', 'Colour 1', '$pd'), C('c2', 'Colour 2', '$p'), P('tex', 'Pattern', 'fans', { none: 1 }), C('texC', 'Pattern colour', '$a'), R('texO', 'Pattern strength', 35, 0, 100, 1, '%'), R('texS', 'Pattern size', 1.2, .3, 4, .05, '×'), S('mark', 'Emblem', 'steer', { steer: 'Steering wheel', wheel: 'Wheel', flag: 'Chequered flag', gauge: 'Gauge', bolt: 'Bolt', star: 'Star', q: 'Question mark', road: 'Road', none: 'None' }), R('size', 'Emblem size', 130, 40, 260, 1, 'px'), C('mc', 'Emblem colour', '$gold'), X('text', 'Title', 'AUTOGUESSR'), F('font', 'Font', 'saira-condensed'), R('ts', 'Title size', 34, 10, 60), X('sub', 'Small line', 'Guess the car'), B('frame', 'Use the front’s frame', true), R('holo', 'Holo', 60, 0, 100, 1, '%')] },
  ];
  const DEF = { v: 1, maker: 'Abarth', edition: 'holo', frame: [] };
  for (const s of SECT) { DEF[s.id] = {}; for (const q of s.f) if (q.k) DEF[s.id][q.k] = q.d; }
  const clone = o => JSON.parse(JSON.stringify(o));
  const field = {}; for (const s of SECT) for (const q of s.f) if (q.k) field[s.id + '.' + q.k] = q;
  const count = Object.keys(field).length;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // Only the settings that differ from the defaults are kept, so a card is a small object
  function pack(c, mode = 'all') {
    const o = { v: 1 }; if (mode !== 'design') { o.maker = c.maker; } o.edition = c.edition;
    for (const s of SECT) for (const q of s.f) if (q.k) { if (mode === 'design' && q.data) continue; const v = c[s.id][q.k]; if (!same(v, q.d)) (o[s.id] ||= {})[q.k] = v; }
    o.frame = c.frame.map(p => { const d = FP.defaults(p.id), r = { id: p.id }; for (const k in p) if (k !== 'id' && k in d && !same(p[k], d[k])) r[k] = p[k]; return r; });
    return o;
  }
  const HEX = /^#[0-9a-f]{6}$/i, TOK = /^\$(p|s|a|pd|pl|sd|sl|ad|al|ink|ink2|w|k|gold|silver|steel|copper|gun)$/;
  const okColor = (q, v) => HEX.test(v) || TOK.test(v) && !q.raw || v === 'auto' && q.auto || v === 'foil' && q.foil;
  const num = (v, q) => Math.min(q.max, Math.max(q.min, +v));
  // Turn any object into a full, valid card. Unknown or broken values fall back to the default.
  function unpack(j) {
    const c = clone(DEF); if (!j || typeof j !== 'object') return c;
    if (typeof j.maker === 'string') c.maker = j.maker.slice(0, 60); if (['std', 'holo', 'sup', 'vin', 'sec', 'custom'].includes(j.edition)) c.edition = j.edition;
    for (const s of SECT) for (const q of s.f) { if (!q.k) continue; const v = j[s.id] && j[s.id][q.k]; if (v === undefined || v === null) continue; let ok = false, w = v;
      if (q.t === 'range') { ok = isFinite(+v) && v !== ''; w = num(v, q); }
      else if (q.t === 'bool') { ok = true; w = !!v; }
      else if (q.t === 'pick') ok = Object.hasOwn(q.o, v);
      else if (q.t === 'color') ok = typeof v === 'string' && okColor(q, v);
      else if (q.t === 'pattern') ok = v === '' || Object.hasOwn(AGP.LIST, v);
      else if (q.t === 'font') ok = Object.hasOwn(AGFONTS, v);
      else if (q.t === 'text') { ok = true; w = String(v).slice(0, 400); }
      else if (q.t === 'country') ok = Object.hasOwn(FLAGS, v);
      else if (q.t === 'photo' || q.t === 'cutout') { ok = v === '' && q.t === 'cutout' || /^[\w:./-]{1,200}$/.test(v); }
      else if (q.t === 'order') { ok = Array.isArray(v); if (ok) { w = v.filter((x, i) => q.d.includes(x) && v.indexOf(x) === i); q.d.forEach(x => w.includes(x) || w.push(x)); } }
      else if (q.t === 'moments') { ok = Array.isArray(v); if (ok) w = v.slice(0, 6).map(m => [String(m[0] ?? '').slice(0, 20), String(m[1] ?? '').slice(0, 40)]); }
      else if (q.t === 'stats') { ok = Array.isArray(v); if (ok) w = v.slice(0, 24).map(m => [String(m[0] ?? 'x').slice(0, 20), String(m[1] ?? '').slice(0, 40), String(m[2] ?? '').slice(0, 40), m[3] ? 1 : 0]); }
      if (ok) c[s.id][q.k] = w; }
    if (c.foot.right.startsWith('PHOTO: ')) c.foot.right = ''; // older cards were saved with a photo credit
    if (Array.isArray(j.frame)) c.frame = j.frame.slice(0, 40).filter(p => p && Object.hasOwn(FP.LIST, p.id)).map(p => piece(p));
    return c;
  }
  const PR = { size: [.4, 90], inset: [-20, 90], gap: [2, 120], op: [0, 100], relief: [0, 100], holo: [0, 100] };
  function piece(p) { const d = FP.defaults(p.id); for (const k in PR) if (p[k] != null && isFinite(+p[k])) d[k] = Math.min(PR[k][1], Math.max(PR[k][0], +p[k])); for (const k of ['c1', 'c2']) if (HEX.test(p[k]) || TOK.test(p[k])) d[k] = p[k]; if (Object.hasOwn(FP.FIN, p.fin)) d.fin = p.fin; if (p.on === false) d.on = false; for (const k of ['sides', 'corners']) if (Array.isArray(p[k]) && p[k].length === 4) d[k] = p[k].map(x => x ? 1 : 0); return d; }
  return { SECT, DEF, field, count, clone, pack, unpack, piece, PR, FOILC };
})();
