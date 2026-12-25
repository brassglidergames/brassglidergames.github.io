'use strict';
// Stone to Sky в браузере (en, ru): «Башня дня» (по умолчанию) и «Четыре эпохи» (?mode=eras).
// Башня в настоящем 3D (WebGL), камера, скорость, зона «идеально», рост башни и механики взяты из кода игры:
// game.gd (START_SIZE 3, скорость 3,5 + 0,05 за этаж до 7,5, дальше + 0,01 до 12, PERFECT_TIME ±25 мс), era_mechanic.gd
// (буря, акведук, менуэт, печать), daily_tower.gd (номер и эпоха дня). Башня одна на всех в этот день: порядок механик
// и их случайные числа считаются от номера дня. Особых и бонусных блоков, монет и таблиц здесь нет, они в игре.
// Ссылка-вызов: ?d=55&beat=37 (день и сколько этажей побить). Метка места: ?from=tiktok.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage'), cg = $('g'), ch = $('h'), hud = ch.getContext('2d'), gl = null;
  try { gl = cg.getContext('webgl', { antialias: true, alpha: false }) || cg.getContext('experimental-webgl'); } catch (e) { gl = null; }
  var W = 0, H = 0, DPR = 1;
  var RU = document.documentElement.lang === 'ru', BASE = stage.getAttribute('data-base');
  var MOUSE = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  function L(en, ru) { return RU ? ru : en; }
  function param(k, re) { var m = location.search.match(new RegExp('[?&]' + k + '=(' + re + ')(?:&|$)')); return m ? m[1] : ''; }
  function plural(n, a, b, c) { var x = n % 10, y = n % 100; return n + ' ' + (x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c); }

  var T = {
    perfect: L('PERFECT!', 'ИДЕАЛЬНО!'), perfectX: L('PERFECT x', 'ИДЕАЛЬНО x'), wider: L('WIDER!', 'ШИРЕ!'),
    score: L('SCORE: ', 'ОЧКИ: '), best: L('BEST: ', 'ЛУЧШИЙ: '), toBeat: L('TO BEAT: ', 'ПОБИТЬ: '),
    tap: MOUSE ? L('CLICK OR PRESS SPACE', 'ЩЁЛКНИ ИЛИ НАЖМИ ПРОБЕЛ') : L('TAP TO DROP', 'ТАПНИ ПО ЭКРАНУ'),
    era: L('ERA ', 'ЭПОХА '), daily: L('TOWER OF THE DAY #', 'БАШНЯ ДНЯ #'), dailyEnd: L('Tower of the Day #', 'Башня дня #'),
    floors: function (n) { return RU ? plural(n, 'этаж', 'этажа', 'этажей') : n + (n === 1 ? ' floor' : ' floors'); },
    win: L('All four eras built!', 'Все четыре эпохи построены!'), miss: L('The block missed', 'Блок упал мимо'),
    beaten: L('CHALLENGE BEATEN!', 'ВЫЗОВ ПОБИТ!'), won: L('Challenge beaten!', 'Вызов побит!'), goalWas: L('To beat: ', 'Побить: '),
    bestEnd: L('Best today: ', 'Лучший сегодня: '), bestEver: L('Your best: ', 'Лучший результат: '), record: L('New best!', 'Новый рекорд!'),
    streak: L(' · day streak: ', ' · дней подряд: '),
    moreDaily: L('Stone to Sky has leaderboards, coins for every tower and 47 more eras.', 'В Stone to Sky есть таблицы рекордов, монеты за башню и ещё 47 эпох.'),
    moreEras: L('Stone to Sky takes you through 48 eras, from standing stones to Mars.', 'В Stone to Sky 48 эпох, от мегалитов до Марса.'),
    share: L('Share', 'Поделиться'), dare: L('Challenge a friend', 'Бросить вызов'),
    shareEras: L('I built %s in Stone to Sky. Can you beat that?', 'У меня %s в Stone to Sky. Побьёшь?'),
    shareDaily: L('Tower of the Day #%d, %e: %s. Can you go higher?', 'Башня дня #%d, %e: %s. Сможешь выше?'),
    copied: L('Link copied', 'Ссылка скопирована'), noGL: L("This browser couldn't run the game", 'Этот браузер не смог показать игру'),
    toEras: L('Another mode: four eras, 20 floors', 'Ещё режим: четыре эпохи, 20 этажей'), toDaily: L('Play the Tower of the Day', 'Сыграть в «Башню дня»'),
    toToday: L("Play today's tower", 'Сыграть сегодняшнюю башню')
  };
  // [название, когда жать]: строки из игры
  var MECH = {
    storm: [L('SANDSTORM', 'ПЕСЧАНАЯ БУРЯ'), L('Drop the block before the gust or after it.', 'Бросай блок до порыва или после.')],
    laby: [L('LABYRINTH', 'ЛАБИРИНТ'), L('Tap as the block crosses the centre in the gold corridor.', 'Жми, когда блок в золотом коридоре проходит центр.')],
    diag: [L('GEOMETRY', 'ГЕОМЕТРИЯ'), L('Tap when the block sits square over the tower.', 'Жми, когда блок ровно над башней.')],
    aque: [L('AQUEDUCT', 'АКВЕДУК'), L('Tap when the current slows and the block is over the centre.', 'Жми, когда течение замедлится, а блок над центром.')],
    crane: [L('CRANE', 'КРАН'), L('Tap as the rope hangs straight down over the centre.', 'Жми, когда канат висит отвесно над центром.')],
    fig8: [L("LEONARDO'S MACHINE", 'МАШИНА ЛЕОНАРДО'), L('Tap where the loops cross, as the block passes the centre.', 'Жми на перекрестье петель, когда блок проходит центр.')],
    minuet: [L('MINUET', 'МЕНУЭТ'), L('Tap on the bow, when the block pauses over the centre.', 'Жми на поклоне, когда блок замер над центром.')],
    conv: [L('CONVEYOR', 'КОНВЕЙЕР'), L('Drop the block when it stops over the centre.', 'Бросай блок, когда он остановится над центром.')],
    sway: [L('HIGH WIND', 'ВЕТЕР НА ВЫСОТЕ'), L('Aim by the shadow on the moving top.', 'Целься по тени на плавающем верху.')],
    print: [L('3D PRINTING', '3D-ПЕЧАТЬ'), L('Wait until the nozzle goes out, then tap over the centre.', 'Дождись, пока погаснет сопло, и жми над центром.')],
    anti: [L('ANTIGRAVITY', 'АНТИГРАВИТАЦИЯ'), L('Tap when its hologram shadow is over the centre.', 'Жми, когда тень-голограмма блока над центром.')]
  };
  // len: длина петли музыки в секундах (в файле за ней ещё 0,4 с начала, чтобы повтор не щёлкал)
  var ERAS = [
    { id: 'ancient', num: 'I', name: L('Age of Megaliths', 'Век мегалитов'), tile: 2.2, snd: 'ancient', len: 91.413729, tints: ['#f2dcb3', '#efd2a2', '#e6d3b4'] },
    { id: 'egypt', num: 'II', name: L('Egypt', 'Египет'), tile: 2.8, snd: 'egypt', len: 63.999562, gain: 1.4, mech: 'storm', tints: ['#fff1d8', '#f6e3c2', '#ffeccc', '#efdcbb', '#fbe6c4'] },
    { id: 'bronze', num: 'III', name: L('Minoan Crete', 'Минойский Крит'), tile: 3.0, snd: 'ashlar', len: 57.594271, mech: 'laby', tints: ['#ffffff', '#fbf6ee', '#fdf9f2'] },
    { id: 'antiquity', num: 'IV', name: L('Antiquity', 'Античность'), tile: 3.3, snd: 'antiquity', len: 74.798979, mech: 'diag', tints: ['#ffffff', '#f6f3ec', '#fbf8f2', '#eff1f3', '#fdf8ee'] },
    { id: 'empires', num: 'V', name: L('Imperial Rome', 'Императорский Рим'), tile: 2.8, snd: 'industrial', len: 101.042063, mech: 'aque', tints: ['#ffffff', '#f7efe6', '#fff6ee', '#efe6dc', '#fbf3ea'] },
    { id: 'medieval', num: 'VI', name: L('Middle Ages', 'Средневековье'), tile: 3.0, snd: 'medieval', len: 63.744646, mech: 'crane', tints: ['#dfe3e8', '#e2e2e0', '#d6dadf'] },
    { id: 'renaissance', num: 'VII', name: L('Renaissance', 'Возрождение'), tile: 3.3, snd: 'renaissance', len: 61.316729, mech: 'fig8', gain: 1.1, tints: ['#e3a04f', '#d47f4f', '#e09584', '#efcf98', '#d68d62'] },
    { id: 'early_modern', num: 'VIII', name: L('Age of Versailles', 'Век Версаля'), tile: 2.8, snd: 'ashlar', len: 56.230208, mech: 'minuet', tints: ['#ffffff', '#fbf6ec', '#fffaf2', '#f4efe6', '#fdf8ee'] },
    { id: 'industrial', num: 'IX', name: L('Industrial Age', 'Индустриальная эпоха'), tile: 1.6, snd: 'industrial', len: 64.000042, mech: 'conv', tints: ['#ffffff', '#f3e4dc', '#ffeee2'] },
    { id: 'modern', num: 'X', name: L('Modern Age', 'Современность'), mat: 'glass', tile: 1, snd: 'modern', len: 65.012771, mech: 'sway', tints: ['#9fd3ff', '#8fc4ef', '#a7e2e8', '#92b0f5', '#b6d8ff'] },
    { id: 'contemporary', num: 'XI', name: L("Gaudí's Barcelona", 'Барселона Гауди'), tile: 2.8, snd: 'tile', len: 73.87, mech: 'print', tints: ['#ffffff', '#fbf6ee', '#fdf9f2', '#f3efe8', '#fff8ee'] },
    { id: 'future', num: 'XII', name: L('Future', 'Будущее'), mat: 'neon', tile: 1, snd: 'future', len: 59.396104, mech: 'anti', tints: ['#2ff3ff', '#ff3fd8', '#8cff5a', '#ffd23f', '#9b6bff'] }
  ];

  // ---------- режим и день ----------
  var DAY_ONE = 20758;   // 1 ноября 2026: «Башня дня» #1, как в игре
  function dayNow() { var d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  var DAILY = param('mode', 'eras') !== 'eras';
  var today = dayNow(), day = today, wantDay = +param('d', '\\d{1,5}');
  if (DAILY && wantDay >= 1 && wantDay <= today - DAY_ONE + 2) day = DAY_ONE + wantDay - 1;   // + 1 день: у друга в другом поясе он уже наступил
  var dayNo = day - DAY_ONE + 1, beat = DAILY ? +param('beat', '\\d{1,4}') : 0;
  var ROUTE = DAILY ? [ERAS[1 + (day * 4 + 1) % 11]] : [ERAS[0], ERAS[2], ERAS[5], ERAS[8]];
  var PER_ERA = 5, END_AT = DAILY ? Infinity : 20;

  var SIZE0 = 3.0, BH = 0.5, RANGE = 4.2, TOL = 0.15, TOL_TIME = 0.025;
  var SPEED0 = 3.5, SPEED_STEP = 0.05, SPEED_MAX = 7.5, HIGH_STEP = 0.01, HIGH_MAX = 12;
  var STORM = { calm: [0.9, 1.6], warn: 0.55, gust: 0.45, mult: 2.1, guard: 0.4 };
  var AQ_PERIOD = 1.7, AQ_AMP = 0.7, SWAY_AMP = 0.3, SWAY_PERIOD = 2.6, AG_LEAD = 0.28, AG_FALL = 0.45, AG_HOVER = 0.6;
  var PRINT0 = 0.45, PRINT_LAYERS = 8, MINUET = [[0.5, 1.2], [0.5, 1.2], [0.42, -0.85], [0.38, 0]], MINUET_T = 1.8;

  // Одинаковые «случайные» числа у всех в этот день (mulberry32)
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---------- загрузка: только эпохи этого режима ----------
  var img = {}, snd = {}, tex = {}, actx = null, master = null, musicOn = false, muted = false;
  try { muted = localStorage.getItem('sts_mute') === '1'; } catch (e) {}
  var IMG = [], SND = ['perfect', 'cut', 'era', 'gameover', 'swoosh'];
  var MECH_SND = { storm: 'wind', laby: 'click', aque: 'splash', crane: 'creak', fig8: 'shimmer', minuet: 'tick', conv: 'clank', sway: 'wind', print: 'hum', anti: 'hum' };
  function need(n) { if (n && SND.indexOf(n) < 0) SND.push(n); }
  ROUTE.forEach(function (E) { IMG.push('bg_' + E.id); if (!E.mat) IMG.push('tex_' + E.id); need('place_' + E.snd); need(MECH_SND[E.mech]); });
  IMG.push('tex_medieval');   // камень пьедестала
  IMG = IMG.filter(function (n, i) { return IMG.indexOf(n) === i; });
  var pending = IMG.length;
  IMG.forEach(function (n) {
    var im = new Image();
    im.onload = im.onerror = function () { if (--pending === 0) ready(); };
    im.src = BASE + 'img/' + n + '.jpg';
    img[n] = im;
  });
  try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); } catch (e) { actx = null; }
  function loadSound(n, then) {
    var x = new XMLHttpRequest();
    x.open('GET', BASE + 'snd/' + n + '.mp3');
    x.responseType = 'arraybuffer';
    x.onload = function () { try { actx.decodeAudioData(x.response, function (b) { snd[n] = b; if (then) then(); }, function () {}); } catch (e) {} };
    x.send();
  }
  function loadSounds() {   // после картинок: первый кадр важнее звука, который всё равно ждёт касания
    if (!actx) return;
    master = actx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(actx.destination);
    SND.forEach(function (n) { loadSound(n); });
  }
  function wake() { if (actx && actx.state === 'suspended' && !document.hidden) actx.resume(); }
  function play(n, rate, gain, loopLen) {
    if (!actx || !master || !snd[n]) return;
    var s = actx.createBufferSource(), g = actx.createGain();
    s.buffer = snd[n]; s.playbackRate.value = rate || 1;
    if (loopLen) { s.loop = true; s.loopStart = 0.1; s.loopEnd = 0.1 + loopLen; }
    g.gain.value = gain === undefined ? 1 : gain;
    s.connect(g); g.connect(master); s.start(0);
  }

  // ---------- матрицы (по столбцам, как в WebGL) ----------
  function mul(a, b) {
    var r = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var i = 0; i < 4; i++)
      r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3];
    return r;
  }
  function persp(fy, asp, n, f) {
    var t = 1 / Math.tan(fy / 2), r = new Float32Array(16);
    r[0] = t / asp; r[5] = t; r[10] = (f + n) / (n - f); r[11] = -1; r[14] = 2 * f * n / (n - f);
    return r;
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function lookAt(e, t, up) {
    var z = norm(sub(e, t)), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  }
  // модель из базиса: столбцы ex·sx, ey·sy, ez·sz и центр
  function basis(ex, ey, ez, s, c) {
    return new Float32Array([ex[0] * s[0], ex[1] * s[0], ex[2] * s[0], 0, ey[0] * s[1], ey[1] * s[1], ey[2] * s[1], 0,
      ez[0] * s[2], ez[1] * s[2], ez[2] * s[2], 0, c[0], c[1], c[2], 1]);
  }


  // ---------- WebGL ----------
  var P = null, PB = null, cube = null, quad = null, VP = null;
  // uOrg: откуда считать узор на грани (центр блока в миг постановки), чтобы при срезе камень не «переезжал»
  var VS = 'attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUV;' +
    'uniform mat4 uVP; uniform mat4 uM; uniform vec3 uSize; uniform vec2 uOff; uniform vec2 uOrg; uniform float uTile;' +
    'varying vec2 vTex; varying vec2 vP; varying vec2 vE; varying vec2 vFs; varying vec3 vN; varying float vV;' +
    'void main(){ bool top = abs(aNor.y) > 0.5; bool sx = abs(aNor.x) > 0.5;' +
    ' vec2 fs = top ? uSize.xz : (sx ? uSize.zy : uSize.xy); vec2 o = top ? uOrg : (sx ? vec2(uOrg.y, 0.0) : vec2(uOrg.x, 0.0));' +
    ' vE = aUV * fs; vFs = fs; vP = vE + o + uOff; vTex = vP / uTile; vV = aUV.y; vN = mat3(uM) * aNor;' +
    ' gl_Position = uVP * uM * vec4(aPos, 1.0); }';
  // Свет как в игре днём: солнце сверху слева, мягкий свет неба. Рёбра чуть скруглены (bevel 0,07 в игре): верхние
  // кромки ловят свет, вертикальные темнее, низ боковой грани темнее, поэтому этажи читаются отдельно.
  // uMode: 0 камень, 1 цвет со светом, 2 неон Будущего (panel.gdshader), 3 стекло Современности (modern_glass.gdshader), 4 цвет без света.
  var FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
    'uniform sampler2D uTex; uniform vec3 uTint; uniform vec4 uSolid; uniform float uMode; uniform float uSeed; uniform vec3 uL;' +
    'varying vec2 vTex; varying vec2 vP; varying vec2 vE; varying vec2 vFs; varying vec3 vN; varying float vV;' +
    'float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }' +
    'void main(){ vec3 n = normalize(vN);' +
    ' float lit = 0.46 + 0.2 * (0.5 + 0.5 * n.y) + 0.5 * max(dot(n, uL), 0.0);' +
    ' if (uMode > 3.5) { gl_FragColor = uSolid; return; }' +
    ' if (uMode > 0.5 && uMode < 1.5) { gl_FragColor = vec4(uSolid.rgb * lit, uSolid.a); return; }' +
    ' vec2 e = min(vE, vFs - vE); float ex = smoothstep(0.0, 0.09, e.x), ey = smoothstep(0.0, 0.09, e.y); vec3 c;' +
    ' if (uMode > 2.5) {' +
    '  if (n.y > 0.5) { vec2 t = fract(vP * 2.0); float j = 1.0 - step(0.04, t.x) * step(0.04, t.y); c = vec3(0.5, 0.53, 0.6) * (0.95 - j * 0.25) * lit * mix(1.2, 1.0, min(ex, ey)); }' +
    '  else { float u = vP.x / 0.5, cu = fract(u), slab = step(vV, 0.16), fr = max(1.0 - step(0.045, cu) * step(cu, 0.955), step(0.9, vV)) * (1.0 - slab);' +
    '   float on = step(0.8, h2(vec2(floor(u), uSeed + 7.0))), lamp = smoothstep(0.0, 0.35, cu) * (1.0 - smoothstep(0.65, 1.0, cu));' +
    '   vec3 g = mix(vec3(0.13, 0.16, 0.31), vec3(0.62, 0.42, 0.5), vV * 0.75) * (0.75 + 0.5 * lit) + uTint * 0.12; g = mix(g, vec3(1.0, 0.72, 0.38) * (0.6 + 0.5 * lamp), on * 0.9);' +
    '   c = mix(mix(g, vec3(0.62, 0.65, 0.72) * lit, fr), vec3(0.5, 0.52, 0.57) * lit, slab) * mix(0.8, 1.0, ex); } }' +
    ' else if (uMode > 1.5) {' +
    '  float d = min(e.x, e.y); vec2 q = vP * vec2(1.4, 2.8), g = abs(fract(q) - 0.5); float pn = 1.0 - smoothstep(0.455, 0.49, max(g.x, g.y));' +
    '  float la = step(0.84, h2(floor(q))) * (1.0 - smoothstep(0.02, 0.09, length((fract(q) - vec2(0.22, 0.5)) * vec2(1.0, 2.0))));' +
    '  c = vec3(0.075, 0.085, 0.135) * (0.7 + 0.3 * pn) * (0.8 + lit) + uTint * ((1.0 - smoothstep(0.015, 0.06, d)) + 0.2 * (1.0 - smoothstep(0.0, 0.3, d)) + (1.0 - pn) * 0.16 + la * 0.9); }' +
    ' else { c = texture2D(uTex, vTex).rgb * uTint;' +
    '  if (n.y > 0.5) { lit *= mix(1.16, 1.0, min(ex, ey)); }' +
    '  else if (n.y > -0.5) { lit *= mix(0.78, 1.0, ex); lit *= mix(1.0, 1.14, smoothstep(0.9, 1.0, vV)); lit *= mix(0.72, 1.0, smoothstep(0.0, 0.3, vV)); }' +
    '  c *= lit; }' +
    ' gl_FragColor = vec4(c, 1.0); }';
  var BVS = 'attribute vec2 aP; uniform vec4 uR; varying vec2 vUV;' +
    'void main(){ vUV = vec2(aP.x * 0.5 + 0.5, 0.5 - aP.y * 0.5) * uR.xy + uR.zw; gl_Position = vec4(aP, 0.999, 1.0); }';
  var BFS = 'precision mediump float; uniform sampler2D uT; uniform float uA; varying vec2 vUV;' +
    'void main(){ gl_FragColor = vec4(texture2D(uT, vUV).rgb, uA); }';

  function prog(vs, fs) {
    function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p: p, u: u };
  }

  function initGL() {
    P = prog(VS, FS); PB = prog(BVS, BFS);
    if (!P || !PB) return false;
    // куб 1×1×1 с центром в нуле; у каждой грани свои вершины, uv грани от 0 до 1, у боковых v идёт снизу вверх
    var F = [[[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
      [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]]];
    var v = [], idx = [];
    F.forEach(function (f, k) {
      var q = [[0, 0], [1, 0], [1, 1], [0, 1]];
      q.forEach(function (t) {
        for (var i = 0; i < 3; i++) v.push(f[0][i] * 0.5 + (t[0] - 0.5) * f[1][i] + (t[1] - 0.5) * f[2][i]);
        v.push(f[0][0], f[0][1], f[0][2], t[0], t[1]);
      });
      idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    });
    cube = { vb: gl.createBuffer(), ib: gl.createBuffer() };
    gl.bindBuffer(gl.ARRAY_BUFFER, cube.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cube.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    IMG.forEach(function (n) {
      if (!img[n].width) return;
      var t = gl.createTexture(), pot = n.indexOf('tex_') === 0;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img[n]);
      if (pot) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      var wrap = pot ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      tex[n] = t;
    });
    return true;
  }

  var HEX = {};
  function hex(c) { return HEX[c] || (HEX[c] = [parseInt(c.substr(1, 2), 16) / 255, parseInt(c.substr(3, 2), 16) / 255, parseInt(c.substr(5, 2), 16) / 255]); }

  function bindBox() {
    gl.useProgram(P.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, cube.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cube.ib);
    var lp = gl.getAttribLocation(P.p, 'aPos'), ln = gl.getAttribLocation(P.p, 'aNor'), lu = gl.getAttribLocation(P.p, 'aUV');
    gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(ln); gl.vertexAttribPointer(ln, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(lu); gl.vertexAttribPointer(lu, 2, gl.FLOAT, false, 32, 24);
    gl.uniformMatrix4fv(P.u.uVP, false, VP);
    gl.uniform3fv(P.u.uL, norm([-0.5, 1.0, 0.45]));
    gl.uniform1i(P.u.uTex, 0);
  }

  // Прямой брусок: центр по x/z, низ на y0. o: E (эпоха), n (номер этажа: оттенок и сдвиг узора), org; или solid [r,g,b,a]
  // (glow: без света); или tex/tint/tile.
  function box(cx, y0, cz, sx, sy, sz, o) { boxM(basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [sx, sy, sz], [cx, y0 + sy / 2, cz]), [sx, sy, sz], o); }
  function boxM(m, size, o) {
    var u = P.u;
    gl.uniformMatrix4fv(u.uM, false, m);
    gl.uniform3fv(u.uSize, size);
    if (o.solid) { gl.uniform1f(u.uMode, o.glow ? 4 : 1); gl.uniform4fv(u.uSolid, o.solid); }
    else {
      var E = o.E, t = hex(E ? E.tints[o.n % E.tints.length] : o.tint), g = E && E.gain || 1;
      gl.uniform1f(u.uMode, !E || !E.mat ? 0 : E.mat === 'neon' ? 2 : 3);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex['tex_' + (E ? (E.mat ? 'medieval' : E.id) : o.tex)]);
      gl.uniform3f(u.uTint, t[0] * g, t[1] * g, t[2] * g); gl.uniform1f(u.uTile, E ? E.tile : o.tile);
      gl.uniform2f(u.uOff, E ? (o.n * 0.37) % 3 : 0, E ? (o.n * 0.91) % 3 : 0);
      gl.uniform2f(u.uOrg, o.org ? o.org[0] : 0, o.org ? o.org[1] : 0); gl.uniform1f(u.uSeed, E ? o.n % 61 : 0);
    }
    gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
  }
  // Брусок вдоль отрезка a→b толщиной t (трос)
  function seg(a, b, t, th, o) {
    var d = sub(b, a), len = Math.hypot(d[0], d[1], d[2]);
    var ey = norm(d), ref = Math.abs(ey[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    var ex = norm(cross(ref, ey)), ez = cross(ex, ey);
    boxM(basis(ex, ey, ez, [t, len, th], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]), [t, len, th], o);
  }
  // Рамка w×d на высоте y
  function frameBox(x, y, z, w, d, t, h, o) {
    box(x, y, z - d / 2, w + t, h, t, o); box(x, y, z + d / 2, w + t, h, t, o);
    box(x - w / 2, y, z, t, h, d, o); box(x + w / 2, y, z, t, h, d, o);
  }

  // Фон на весь экран. up 0..1: насколько башня поднялась, вид уезжает от земли к небу («Башня дня»).
  function bg(E, alpha, up) {
    var im = img['bg_' + E.id], t = tex['bg_' + E.id];
    if (!im || !t) return;
    var ia = im.width / im.height, sa = W / H, z = DAILY ? 1.25 : 1;
    var sx = (sa < ia ? sa / ia : 1) / z, sy = (sa < ia ? 1 : ia / sa) / z;
    gl.useProgram(PB.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    var lp = gl.getAttribLocation(PB.p, 'aP');
    gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    gl.uniform4f(PB.u.uR, sx, sy, (1 - sx) / 2, DAILY ? (1 - sy) * (1 - up) : (1 - sy) / 2);
    gl.uniform1f(PB.u.uA, alpha); gl.uniform1i(PB.u.uT, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---------- состояние ----------
  var floors, top, mover, falling, popups, fx, placed, streak, points, era, bgFrom, bgMix, plan, plate, seen, beaten;
  var yaw, yawTo, camY, camTo, phase, tFirst, tIdle, endT, endWin, time = 0, hintSeen = false, back = 0, runs = 0;
  var swayAmp = 0, swayTo = 0, swayT = 0, storm = 0, flow = 0;

  function reset() {
    floors = []; falling = []; popups = []; fx = []; seen = {};
    placed = 0; streak = 0; points = 0; era = 0; bgFrom = 0; bgMix = 1; back = 0; beaten = false;
    yaw = yawTo = 0.62; camY = camTo = BH * 2; swayAmp = swayTo = swayT = storm = 0;
    phase = 'play'; tFirst = -1; tIdle = 0; endT = 0; endWin = false;
    plan = { list: [], r: rng(day * 7919 + 13), left: 0, cool: 0, series: 0 };
    plate = DAILY ? { t: time, title: T.daily + dayNo, name: ROUTE[0].name.toUpperCase(), dur: 3.4 } : { t: time, title: eraTitle(ROUTE[0]), dur: 2.8 };
    addFloor(0, 0, SIZE0, SIZE0, 0, 0); addFloor(0, 0, SIZE0, SIZE0, 0, 0);
    spawn();
  }
  function eraTitle(E) { return T.era + E.num + ' · ' + E.name.toUpperCase(); }

  function addFloor(cx, cz, w, d, ax, az) {
    var f = { cx: cx, cz: cz, w: w, d: d, ax: ax, az: az, y: floors.length * BH, e: curEra() };
    floors.push(f); top = f;
    return f;
  }
  function curEra() { return DAILY ? 0 : Math.min(ROUTE.length - 1, Math.floor(placed / PER_ERA)); }

  // Есть ли на этаже механика. «Башня дня», как в игре: с третьего этажа, сериями по 3-4, потом 2 этажа без неё.
  // Первая серия начинается не позже пятого этажа, чтобы её увидел каждый.
  function mechAt(n) {
    if (!DAILY) return ROUTE[curEra()].mech || '';
    while (plan.list.length <= n) {
      var i = plan.list.length, use = false;
      if (i >= 2) {
        if (plan.left > 0) use = true;
        else if (plan.cool > 0) plan.cool--;
        else if (plan.r() < 0.4 || (!plan.series && i >= 4)) { use = true; plan.series++; plan.left = plan.r() < 0.5 ? 3 : 4; }
        if (use && --plan.left === 0) plan.cool = 2;
      }
      plan.list.push(use);
    }
    return plan.list[n] ? ROUTE[0].mech : '';
  }
  function speedAt(n) {
    var v = SPEED0 + SPEED_STEP * n;
    if (v <= SPEED_MAX) return v;
    return DAILY ? Math.min(HIGH_MAX, SPEED_MAX + HIGH_STEP * (n - (SPEED_MAX - SPEED0) / SPEED_STEP)) : SPEED_MAX;
  }

  function spawn() {
    var ax = floors.length % 2 === 0 ? 'x' : 'z', E = ROUTE[curEra()];
    var far = placed < 2 ? 1.8 : RANGE;   // первые два блока ходят близко: случайный первый тап не должен кончать игру
    var m = mover = { axis: ax, range: far, u: -far, dir: 1, w: top.w, d: top.d, speed: speedAt(placed), mech: mechAt(placed), age: 0 };
    m.r = DAILY ? rng(day * 7919 + placed * 104729 + 7) : Math.random;
    swayTo = m.mech === 'sway' ? SWAY_AMP : 0;
    if (!m.mech) { plan.was = ''; return; }
    var first = plan.was !== m.mech; plan.was = m.mech;
    if (first) {   // новая серия: название механики, первые два раза ещё и подсказка, когда жать
      seen[m.mech] = (seen[m.mech] || 0) + 1;
      var p = { t: time, name: MECH[m.mech][0], hint: seen[m.mech] <= 2 ? MECH[m.mech][1] : '', dur: seen[m.mech] <= 2 ? 6 : 1.6, n: placed + (seen[m.mech] === 1 ? 1 : 0) };   // в первый раз висит два блока
      if (!DAILY) p.title = eraTitle(E);
      plate = p;
    }
    if (m.mech === 'storm') { m.ph = 0; m.left = (0.9 + 0.7 * m.r()) * 0.6; }
    if (m.mech === 'laby') labyBuild(m);
    if (m.mech === 'aque') { m.t = m.r() * AQ_PERIOD; play('splash', 0.9, 0.25); }
    if (m.mech === 'crane') { m.ph = -Math.PI / 2; m.amp = RANGE * 0.75; play('creak', 1, 0.35); }
    if (m.mech === 'fig8') { m.th = -Math.PI / 2; m.amp = RANGE * 0.7; if (first) play('shimmer', 1, 0.3); }
    if (m.mech === 'minuet') minuetSync(m);
    if (m.mech === 'conv') { m.step = Math.floor(RANGE); m.from = -m.step; m.to = -m.step + 1; m.t = 0; m.paused = false; m.u = m.from; }
    if (m.mech === 'sway' && first) play('wind', 0.7, 0.5);
    if (m.mech === 'anti' && first) play('hum', 1, 0.4);
    if (m.mech === 'print') {
      m.fw = m.w; m.fd = m.d; m.k = PRINT0; m.layer = -1;
      m.rate = (1 - PRINT0) / (RANGE / m.speed * (0.7 + 0.9 * m.r()));
      printSize(m); play('hum', 1.4, 0.3);
    }
  }

  function printSize(m) {
    var l = Math.floor((m.k - PRINT0) / (1 - PRINT0) * PRINT_LAYERS + 0.0001);
    if (l === m.layer) return;
    m.layer = l;
    var k = m.k >= 1 ? 1 : PRINT0 + (1 - PRINT0) * l / PRINT_LAYERS;
    m.w = m.fw * k; m.d = m.fd * k;
    if (m.k >= 1) play('click', 1.4, 0.4);
  }

  // Менуэт: путь к моменту t от начала фигуры, в секундах обычного хода (шаг, шаг, шаг назад, поклон)
  function minuetPath(t) {
    var s = Math.floor(t / MINUET_T) * 0.843, u = t - Math.floor(t / MINUET_T) * MINUET_T;
    for (var i = 0; i < 4 && u > 0; i++) { s += Math.min(u, MINUET[i][0]) * MINUET[i][1]; u -= MINUET[i][0]; }
    return s;
  }
  // С какого места фигуры начать проход, чтобы поклон пришёлся ровно на центр
  function minuetSync(m) {
    var way = Math.abs(m.u) / m.speed, part = way % 0.843, left, t = 0;
    if (part < 0.001) part = 0.843;
    left = 0.843 - part;
    for (var i = 0; i < 4; i++) {
      var d = MINUET[i][0] * MINUET[i][1];
      if (left <= d) { m.t = t + left / MINUET[i][1]; return; }
      left -= d; t += MINUET[i][0];
    }
    m.t = 0;
  }

  // Лабиринт: ломаная коридоров под прямым углом от края хода до края, через центр идёт один золотой коридор.
  function labyBuild(m) {
    var r = RANGE, h = (1.5 + m.r() * 0.8) * (m.r() < 0.5 ? 1 : -1);
    var m1 = 1.1 + m.r() * 0.9, m2 = 1.1 + m.r() * 0.9, loc;
    if (m.r() < 0.4) { loc = [[-r, -h], [0, -h], [0, h], [r, h]]; m.gold = 1; }
    else { loc = [[-r, h], [-m1, h], [-m1, 0], [m2, 0], [m2, -h], [r, -h]]; m.gold = 2; }
    m.pts = []; m.cum = []; var tot = 0;
    for (var i = 0; i < loc.length; i++) {
      var q = loc[i], p = m.axis === 'x' ? [top.cx + q[0], top.cz + q[1]] : [top.cx + q[1], top.cz + q[0]];
      if (i > 0) tot += Math.hypot(p[0] - m.pts[i - 1][0], p[1] - m.pts[i - 1][1]);
      m.pts.push(p); m.cum.push(tot);
    }
    var g = m.pts[m.gold];
    m.c = m.cum[m.gold] + Math.hypot(top.cx - g[0], top.cz - g[1]);
    m.s = 0; m.segi = 0;
  }
  function labySeg(m, s) { for (var i = 1; i < m.cum.length; i++) if (s <= m.cum[i]) return i - 1; return m.cum.length - 2; }
  function labyPt(m, s) {
    var i = labySeg(m, s), len = Math.max(0.001, m.cum[i + 1] - m.cum[i]), k = Math.min(1, Math.max(0, (s - m.cum[i]) / len));
    return [m.pts[i][0] + (m.pts[i + 1][0] - m.pts[i][0]) * k, m.pts[i][1] + (m.pts[i + 1][1] - m.pts[i][1]) * k];
  }

  // Ветер на высоте: верх башни плавает по эллипсу, у земли она неподвижна
  function sway() {
    if (swayAmp <= 0.0005) return [0, 0];
    var w = Math.PI * 2 / SWAY_PERIOD;
    return [Math.sin(swayT * w) * swayAmp, 0.6 * Math.sin(swayT * w * 0.8 + 1) * swayAmp];
  }
  function fig8Pt(m, th) {
    var a = m.amp * Math.sin(th), b = m.amp * Math.sin(2 * th) / 2;
    return m.axis === 'x' ? [top.cx + a, top.cz + b] : [top.cx + b, top.cz + a];
  }
  var DRIFT_K = AG_LEAD * (1 - Math.exp(-AG_FALL / AG_LEAD));

  // Где плита сейчас (x, z, подъём над обычной высотой) и насколько она от центра верха башни по ходу (со знаком)
  function moverPos() {
    var m = mover, s = sway(), q;
    if (m.mech === 'laby') { q = labyPt(m, m.s); return { x: q[0], z: q[1], up: 0, off: m.s - m.c }; }
    if (m.mech === 'fig8') { q = fig8Pt(m, m.th); return { x: q[0], z: q[1], up: 0, off: Math.hypot(q[0] - top.cx, q[1] - top.cz) * (Math.sin(m.th) < 0 ? -1 : 1) }; }
    if (m.mech === 'diag') { var k = m.u * Math.SQRT1_2; return { x: top.cx + k, z: top.cz + (m.axis === 'x' ? k : -k), up: 0, off: m.u }; }
    var up = m.mech === 'anti' ? (m.up === undefined ? AG_HOVER : m.up) : m.mech === 'minuet' ? -0.09 * (m.bow || 0) : m.mech === 'sway' ? 0.3 : 0;   // над качающимся верхом блок выше, чтобы была видна тень
    return m.axis === 'x' ? { x: top.cx + m.u, z: top.cz + s[1], up: up, off: m.u - s[0] } : { x: top.cx + s[0], z: top.cz + m.u, up: up, off: m.u - s[1] };
  }
  // Центр для антигравитации: куда блок приплывёт, а не где он сейчас
  function aimOff() { var p = moverPos(); return mover.mech === 'anti' && !mover.fl ? p.off + mover.dir * mover.speed * DRIFT_K : p.off; }

  function stepMover(dt) {
    var m = mover, k = 1;
    m.age += dt;
    if (m.mech === 'laby') {
      var tot = m.cum[m.cum.length - 1], s1 = m.s + m.speed * dt * m.dir;
      if (s1 > tot || s1 < 0) { m.dir = -m.dir; s1 = Math.min(tot, Math.max(0, s1)); }
      m.s = s1;
      var si = labySeg(m, s1);
      if (si !== m.segi) { m.segi = si; play('click', 0.75, 0.2); }   // каменный поворот коридора
      return;
    }
    if (m.mech === 'crane') {   // маятник над прошлым этажом: u = A·sin φ, над центром быстрее всего
      m.ph += m.speed * 0.95 / m.amp * dt;
      m.u = m.amp * Math.sin(m.ph);
      return;
    }
    if (m.mech === 'fig8') {
      m.th += m.speed / Math.max(0.001, m.amp * Math.sqrt(Math.pow(Math.cos(m.th), 2) + Math.pow(Math.cos(2 * m.th), 2))) * dt;
      return;
    }
    if (m.mech === 'conv') {   // рывок на метр с разгоном и торможением, остановка 0,12 с; одна остановка строго над центром
      m.t += dt;
      if (m.paused) {
        if (m.t >= 0.12) {
          m.paused = false; m.t = 0; m.from = m.to;
          if (Math.abs(m.from + m.dir) > m.step + 0.001) m.dir = -m.dir;
          m.to = m.from + m.dir;
        }
        m.u = m.from;
      } else {
        var q = Math.min(1, m.t * m.speed * 1.1);
        m.u = m.from + (m.to - m.from) * q * q * (3 - 2 * q);
        if (q >= 1) { m.paused = true; m.t = 0; m.from = m.to; m.u = m.to; play('clank', 1.3, 0.12); }
      }
      return;
    }
    if (m.fl) {   // антигравитация: отпущен, плывёт по инерции и мягко садится
      m.fl.t += dt;
      var f = Math.min(1, m.fl.t / AG_FALL);
      m.u = m.fl.u + m.dir * m.speed * AG_LEAD * (1 - Math.exp(-Math.min(m.fl.t, AG_FALL) / AG_LEAD));
      m.up = AG_HOVER * (1 - f * f * (3 - 2 * f));
      if (f >= 1) drop();
      return;
    }
    if (m.mech === 'storm') {
      var to = -m.u * m.dir / m.speed;   // секунд до центра; порыв не начинается прямо перед ним
      if (m.ph === 1 && to > 0 && to < STORM.guard) m.left = Math.max(m.left, 0.05);
      m.left -= dt;
      if (m.left <= 0) {
        m.ph = (m.ph + 1) % 3;
        m.left = m.ph === 1 ? STORM.warn : m.ph === 2 ? STORM.gust : STORM.calm[0] + (STORM.calm[1] - STORM.calm[0]) * m.r();
        if (m.ph === 1) play('wind', 1, 0.5);
      }
      if (m.ph === 2) k = STORM.mult;
    }
    if (m.mech === 'aque') { m.t += dt; k = 1 + AQ_AMP * Math.sin(Math.PI * 2 * m.t / AQ_PERIOD); flow += m.dir * m.speed * k * dt; }
    if (m.mech === 'minuet') {
      var from = minuetPath(m.t); m.t += dt;
      k = dt > 0 ? (minuetPath(m.t) - from) / dt : 0;
      var u = m.t % MINUET_T - 1.42, was = m.bow;
      m.bow = u > 0 ? Math.sin(Math.PI * u / 0.38) : 0;
      if (m.bow && !was) play('tick', 0.8, 0.5);
    }
    if (m.mech === 'print' && m.k < 1) { m.k = Math.min(1, m.k + m.rate * dt); printSize(m); }
    m.u += m.dir * m.speed * k * dt;
    if (m.u > m.range || m.u < -m.range) {
      var d0 = m.dir;
      m.dir = m.u > 0 ? -1 : 1; m.u = m.u > 0 ? m.range : -m.range;
      if (m.mech === 'minuet' && m.dir !== d0) minuetSync(m);
    }
  }

  // ---------- ход игры ----------
  function tap() {
    tIdle = 0;
    wake();
    if (phase !== 'play' || (mover && mover.fl)) return;
    if (!musicOn && actx && master) {   // музыку качаем только тем, кто начал играть
      musicOn = true;
      var E = ROUTE[0]; loadSound('music_' + E.id, function () { play('music_' + E.id, 1, 0.3, E.len); });
    }
    if (tFirst < 0) { tFirst = time; stat('game-start'); }
    hintSeen = true;
    if (mover.mech === 'anti') { mover.fl = { t: 0, u: mover.u }; play('swoosh', 1.35, 0.6); return; }
    drop();
  }

  function fall(x0, x1, z0, z1, y, vx, vz, m, n, p, s) {
    if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
    falling.push({ cx: (x0 + x1) / 2 + s[0], cz: (z0 + z1) / 2 + s[1], w: x1 - x0, d: z1 - z0, y: y, vy: 0, vx: vx, vz: vz, n: n, E: ROUTE[curEra()],
      org: [x0 - p.x, z0 - p.z], ang: 0, av: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random()), axis: Math.abs(vx) > Math.abs(vz) ? 'z' : 'x' });
  }

  function drop() {
    var m = mover, p = moverPos(), s = sway(), n = floors.length, y = n * BH, E = ROUTE[curEra()];
    p.x -= s[0]; p.z -= s[1];   // башня качается, а срез считаем в её спокойных координатах
    var mx0 = p.x - m.w / 2, mx1 = p.x + m.w / 2, mz0 = p.z - m.d / 2, mz1 = p.z + m.d / 2;
    var tx0 = top.cx - top.w / 2, tx1 = top.cx + top.w / 2, tz0 = top.cz - top.d / 2, tz1 = top.cz + top.d / 2;
    if (Math.abs(p.off) <= Math.max(TOL, m.speed * TOL_TIME)) {
      streak++;
      var f = addFloor(top.cx, top.cz, m.w, m.d, top.cx, top.cz), grow = false;
      if (streak >= 3) {
        if (m.axis === 'x' && f.w < SIZE0) { f.w = Math.min(SIZE0, f.w + 0.15); grow = true; }
        if (m.axis === 'z' && f.d < SIZE0) { f.d = Math.min(SIZE0, f.d + 0.15); grow = true; }
      }
      points += 1 + streak;
      popup(streak > 1 ? T.perfectX + streak : T.perfect, '#ffd35a');
      if (grow) popup(T.wider, '#ffe9a6', 0.3);
      fx.push({ t: time, f: f });
      play('perfect', 1 + Math.min(streak, 8) * 0.06, 0.8);
    } else {
      streak = 0;
      var ix0 = Math.max(mx0, tx0), ix1 = Math.min(mx1, tx1), iz0 = Math.max(mz0, tz0), iz1 = Math.min(mz1, tz1);
      if (ix1 - ix0 < 0.05 || iz1 - iz0 < 0.05) {
        fall(mx0, mx1, mz0, mz1, y, (p.x - top.cx) * 0.4, (p.z - top.cz) * 0.4, m, n, p, s);
        mover = null; swayTo = 0;
        play('gameover', 1, 0.8);
        phase = 'fall'; endT = time + 1.2; endWin = false;
        return;
      }
      addFloor((ix0 + ix1) / 2, (iz0 + iz1) / 2, ix1 - ix0, iz1 - iz0, p.x, p.z);
      var pieces = falling.length;
      // отколотые куски: сперва по x целиком, потом по z в пределах оставшегося
      fall(mx0, ix0, mz0, mz1, y, -0.9, 0, m, n, p, s); fall(ix1, mx1, mz0, mz1, y, 0.9, 0, m, n, p, s);
      fall(ix0, ix1, mz0, iz0, y, 0, -0.9, m, n, p, s); fall(ix0, ix1, iz1, mz1, y, 0, 0.9, m, n, p, s);
      points += 1;
      if (falling.length > pieces) play('cut', 1, 0.7);
    }
    if (m.mech === 'sway') top.lift = p.up;
    play('place_' + E.snd, 1, 0.7);
    placed++;
    var k10 = placed % 20;
    yawTo = 0.62 + 0.157 * (k10 <= 10 ? k10 : 20 - k10);   // 9° за этаж, четверть оборота за 10 этажей и обратно
    camTo = top.y + BH;
    if (beat && placed > beat && !beaten) { beaten = true; play('era', 1, 0.7); }
    var won = beaten && placed === beat + 1;
    var ne = curEra();
    if (ne !== era) { bgFrom = era; era = ne; bgMix = 0; play('era', 1, 0.7); }
    if (placed >= END_AT) { mover = null; phase = 'fall'; endT = time + 0.9; endWin = true; return; }
    spawn();
    if (won) { if (plate && plate.t === time) plate.title = T.beaten; else plate = { t: time, title: T.beaten, dur: 2.4 }; }
  }

  function popup(text, color, delay) { if (!delay) popups = []; popups.push({ t: time + (delay || 0), text: text, color: color }); }

  // ---------- кадр ----------
  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0);
    last = ts; time += dt; tIdle += dt;
    update(dt);
    if (gl) { draw3d(); drawHud(); }
    requestAnimationFrame(frame);
  }

  function update(dt) {
    swayT += dt;
    swayAmp += Math.max(-0.6 * dt, Math.min(0.6 * dt, swayTo - swayAmp));
    if (mover && phase === 'play') stepMover(dt);
    var blow = mover && mover.mech === 'storm' ? [0.12, 0.5, 1][mover.ph] : mover && mover.mech === 'sway' ? 0.3 : 0;
    storm += (blow - storm) * Math.min(1, dt * 7);
    for (var i = falling.length - 1; i >= 0; i--) {
      var p = falling[i];
      p.vy -= 9.8 * dt; p.y += p.vy * dt; p.cx += p.vx * dt; p.cz += p.vz * dt; p.ang += p.av * dt;
      if (p.y < camY - 14) falling.splice(i, 1);
    }
    if (top.lift) top.lift = Math.max(0, top.lift - dt * 4);
    yaw += (yawTo - yaw) * Math.min(1, dt * 4);
    camY += (camTo - camY) * Math.min(1, dt * 3);
    bgMix = Math.min(1, bgMix + dt * 1.4);
    if (phase === 'fall' && time >= endT) { phase = 'end'; showEnd(); stat('game-end'); }
    if (phase === 'end') back += (1 - back) * Math.min(1, dt * 2.2);   // в финале камера отъезжает, чтобы показать всю башню
  }

  var LINE = [1, 0.85, 0.42, 0.7], mark = null;
  function draw3d() {
    gl.viewport(0, 0, cg.width, cg.height);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    var up = 1 - Math.exp(-camY / 25);
    bg(ROUTE[bgFrom], 1, up);
    if (bgMix < 1 && bgFrom !== era) bg(ROUTE[era], bgMix, up);
    if (bgMix >= 1) bgFrom = era;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);

    // камера: смотрит сверху под углом на верх башни, как в игре; ширина кадра у верха ~7 м при любом экране
    var asp = W / H, fov = 55 * Math.PI / 180, half = 3.05, N = floors.length;
    var dist = Math.min(15, Math.max(8.5, half / (asp * Math.tan(fov / 2))));
    var pitch = 0.8, tgt = [0, camY + 1.1, 0], from = Math.max(0, N - 22);
    if (back > 0) {   // башня (или её верхние 44 этажа) в верхней половине кадра, под ней карточка
      from = Math.max(0, N - 44);
      var y0 = from * BH, th = (N - from + 1) * BH, far = Math.max(dist, (th + 3.4) / (0.95 * Math.tan(fov / 2)));
      dist += (far - dist) * back; pitch += (0.32 - pitch) * back;
      tgt[1] += (y0 + th / 2 - dist * 0.24 - tgt[1]) * back;
      from = Math.max(0, N - 90);   // низ высокой башни уходит за карточку, а не висит в воздухе
    }
    var eye = [tgt[0] + Math.sin(yaw) * Math.cos(pitch) * dist, tgt[1] + Math.sin(pitch) * dist, tgt[2] + Math.cos(yaw) * Math.cos(pitch) * dist];
    VP = mul(persp(fov, asp, 0.5, 120), lookAt(eye, tgt, [0, 1, 0]));
    bindBox();

    var sw = sway(), i, k;
    box(0, -0.9, 0, 4.4, 0.45, 4.4, { tex: 'medieval', tint: '#7d736a', tile: 3 });
    box(0, -0.45, 0, 3.7, 0.45, 3.7, { tex: 'medieval', tint: '#8f857a', tile: 3 });
    for (i = from; i < N; i++) {
      var f = floors[i];
      k = swayAmp > 0.0005 ? Math.pow((i + 1) / N, 1.5) : 0;
      box(f.cx + sw[0] * k, f.y + (f.lift || 0), f.cz + sw[1] * k, f.w, BH, f.d, { E: ROUTE[f.e], n: i, org: [f.cx - f.w / 2 - f.ax, f.cz - f.d / 2 - f.az] });
    }
    var m = phase === 'play' ? mover : null, p = null, my = N * BH, tx = top.cx + sw[0], tz = top.cz + sw[1];
    if (m) {
      p = moverPos();
      var by = my + p.up;
      box(p.x, by, p.z, m.w, BH, m.d, { E: ROUTE[curEra()], n: N, org: [-m.w / 2, -m.d / 2] });
      if (m.mech === 'crane') {   // трос крана: от плиты вверх к точке подвеса над центром
        seg([p.x, my + BH, p.z], [top.cx, my + BH + 12, top.cz], 0.05, 0.05, { solid: [0.17, 0.13, 0.1, 1] });
        box(p.x, my + BH, p.z, 0.5, 0.06, 0.5, { solid: [0.25, 0.2, 0.16, 1] });
      }
      if (m.mech === 'print') {   // сопло ходит по верху блока, пока он не допечатан
        var on = m.k < 1, a = m.age * 5, nx = p.x + (on ? Math.sin(a) * m.w * 0.42 : 0), nz = p.z + (on ? Math.sin(a * 2.7) * m.d * 0.42 : 0);
        box(nx, by + BH + 0.2, nz, 0.42, 0.34, 0.42, { solid: [0.2, 0.22, 0.27, 1] });
        box(nx, by + BH + 0.04, nz, 0.16, 0.18, 0.16, on ? { solid: [1, 0.55, 0.12, 1], glow: true } : { solid: [0.3, 0.32, 0.36, 1] });
      }
    }
    for (i = 0; i < falling.length; i++) {
      var q = falling[i], ca = Math.cos(q.ang), sa = Math.sin(q.ang), ex, ey, ez;
      if (q.axis === 'z') { ex = [ca, sa, 0]; ey = [-sa, ca, 0]; ez = [0, 0, 1]; } else { ex = [1, 0, 0]; ey = [0, ca, sa]; ez = [0, -sa, ca]; }
      boxM(basis(ex, ey, ez, [q.w, BH, q.d], [q.cx, q.y + BH / 2, q.cz]), [q.w, BH, q.d], { E: q.E, n: q.n, org: q.org });
    }

    // прозрачное поверх: пути механик, тень, рекорд и вспышка точного попадания
    gl.enable(gl.BLEND); gl.depthMask(false);
    var yy = my + 0.012;
    if (m && m.mech === 'laby') for (i = 0; i < m.pts.length - 1; i++) {
      var A = m.pts[i], B = m.pts[i + 1], dx = B[0] - A[0], dz = B[1] - A[1];
      var cw = Math.abs(dx) > Math.abs(dz) ? [Math.abs(dx) + 0.5, 0.5] : [0.5, Math.abs(dz) + 0.5];
      box((A[0] + B[0]) / 2, yy, (A[1] + B[1]) / 2, cw[0], 0.16, cw[1], { solid: i === m.gold ? [1.0, 0.78, 0.3, 0.62] : [0.62, 0.2, 0.14, 0.42] });
    }
    if (m && m.mech === 'fig8') {
      var a0 = fig8Pt(m, 0), a1;
      for (i = 1; i <= 40; i++) { a1 = fig8Pt(m, i / 40 * Math.PI * 2); seg([a0[0], yy + 0.02, a0[1]], [a1[0], yy + 0.02, a1[1]], 0.07, 0.03, { solid: LINE, glow: true }); a0 = a1; }
      frameBox(top.cx, yy, top.cz, 0.5, 0.5, 0.06, 0.03, { solid: [1, 0.95, 0.75, 0.95], glow: true });
    }
    if (m && m.mech === 'diag') {
      var dd = RANGE * Math.SQRT1_2, zz = m.axis === 'x' ? dd : -dd;
      seg([top.cx - dd, yy + 0.02, top.cz - zz], [top.cx + dd, yy + 0.02, top.cz + zz], 0.07, 0.03, { solid: LINE, glow: true });
    }
    if (m && m.mech === 'aque') {   // жёлоб с водой: пена бежит с той же скоростью, что и блок
      var len = (RANGE + 1.6) * 2, X = m.axis === 'x';
      box(top.cx, yy, top.cz, X ? len : 0.9, 0.05, X ? 0.9 : len, { solid: [0.2, 0.56, 0.74, 0.62] });
      [-0.5, 0.5].forEach(function (s) { box(top.cx + (X ? 0 : s), yy, top.cz + (X ? s : 0), X ? len : 0.1, 0.14, X ? 0.1 : len, { solid: [0.8, 0.74, 0.66, 0.9] }); });
      for (i = 0; i < 9; i++) {
        var w0 = ((flow + i * len / 9) % len + len) % len - len / 2, o = (i % 3 - 1) * 0.24;
        box(top.cx + (X ? w0 : o), yy + 0.05, top.cz + (X ? o : w0), X ? 0.6 : 0.07, 0.02, X ? 0.07 : 0.6, { solid: [0.93, 0.98, 1, 0.85], glow: true });
      }
    }
    if (m && m.mech === 'sway') {   // тень блока на плавающем верху
      var sx0 = Math.max(p.x - m.w / 2, tx - top.w / 2), sx1 = Math.min(p.x + m.w / 2, tx + top.w / 2), sz0 = Math.max(p.z - m.d / 2, tz - top.d / 2), sz1 = Math.min(p.z + m.d / 2, tz + top.d / 2);
      if (sx1 > sx0 && sz1 > sz0) box((sx0 + sx1) / 2, yy, (sz0 + sz1) / 2, sx1 - sx0, 0.004, sz1 - sz0, { solid: [0.02, 0.02, 0.08, 0.5], glow: true });
      frameBox(tx, yy, tz, top.w, top.d, 0.05, 0.03, { solid: [1, 1, 1, 0.55], glow: true });
    }
    if (m && m.mech === 'print' && m.k < 1) frameBox(p.x, my + p.up, p.z, m.fw, m.fd, 0.04, 0.03, { solid: [1, 0.72, 0.35, 0.85], glow: true });
    if (m && m.mech === 'anti') {   // голограмма: куда блок приплывёт
      var land = m.fl ? m.fl.u + m.dir * m.speed * DRIFT_K : m.u + m.dir * m.speed * DRIFT_K, hx = top.cx + (m.axis === 'x' ? land : 0), hz = top.cz + (m.axis === 'z' ? land : 0);
      var good = Math.abs(land) <= Math.max(TOL, m.speed * TOL_TIME), hc = good ? [1, 0.85, 0.3] : [0.35, 0.95, 1];
      box(hx, yy, hz, m.w, 0.02, m.d, { solid: [hc[0], hc[1], hc[2], 0.3], glow: true });
      frameBox(hx, yy, hz, m.w, m.d, 0.06, 0.04, { solid: [hc[0], hc[1], hc[2], 0.95], glow: true });
    }
    // линия рекорда: свой лучший результат дня или этаж, который просят побить
    mark = null;
    if (goal && phase !== 'end') {
      var gy = (goal + 2) * BH;
      if (Math.abs(gy - camY) < 7) {
        frameBox(0, gy - 0.03, 0, 3.7, 3.7, 0.07, 0.06, { solid: [1, 0.83, 0.3, placed >= goal ? 0.35 : 0.9], glow: true });
        mark = project([1.85, gy, 1.85]);
      }
    }
    for (i = fx.length - 1; i >= 0; i--) {
      var F = fx[i].f, t = (time - fx[i].t) / 0.45;
      if (t >= 1) { fx.splice(i, 1); continue; }
      var g = 0.24 + t;
      frameBox(F.cx + sw[0], F.y, F.cz + sw[1], F.w + g, F.d + g, 0.12, 0.04, { solid: [1, 0.93, 0.7, (1 - t) * 0.85], glow: true });
    }
    gl.depthMask(true);
  }
  function project(v) {
    var x = VP[0] * v[0] + VP[4] * v[1] + VP[8] * v[2] + VP[12], y = VP[1] * v[0] + VP[5] * v[1] + VP[9] * v[2] + VP[13], w = VP[3] * v[0] + VP[7] * v[1] + VP[11] * v[2] + VP[15];
    return [(x / w * 0.5 + 0.5) * W, (0.5 - y / w * 0.5) * H];
  }

  // ---------- надписи ----------
  function U() { return Math.min(W, H * 0.5625, 460) / 360; }
  function text(t, x, y, size, color, align, stroke, font) {
    hud.font = '800 ' + size + 'px ' + (font || '"Alegreya SC", Georgia, serif');
    hud.textAlign = align || 'center'; hud.textBaseline = 'middle';
    if (stroke) { hud.lineJoin = 'round'; hud.lineWidth = size * 0.16; hud.strokeStyle = stroke; hud.strokeText(t, x, y); }
    hud.fillStyle = color; hud.fillText(t, x, y);
  }

  var shown = '', plateShown = null, plateOn = false;
  function drawHud() {
    hud.setTransform(DPR, 0, 0, DPR, 0, 0);
    hud.clearRect(0, 0, W, H);
    var u = U(), i;
    // табличка: день или эпоха, название механики и когда жать; последняя остаётся, пока не поставлен блок
    var on = !!plate && phase === 'play' && time - plate.t < plate.dur && !(plate.n !== undefined && placed > plate.n && time - plate.t > 1.6);
    if (plate !== plateShown && on) { plateShown = plate; put('p-title', plate.title); put('p-name', plate.name); put('p-hint', plate.hint); }
    if (on !== plateOn) { plateOn = on; $('plate').classList.toggle('on', on); }
    if (phase === 'end') return;
    if (shown !== placed + '/' + points) {
      shown = placed + '/' + points; $('floors').textContent = placed;
      $('points').textContent = !DAILY ? T.score + points : beat && placed <= beat ? T.toBeat + beat : bestToday ? T.best + Math.max(bestToday, placed) : '';
    }

    if (storm > 0.02) {   // песок или ветер: полосы летят поперёк кадра
      var sand = ROUTE[era].mech === 'storm';
      if (sand) { hud.fillStyle = 'rgba(214,166,92,' + (storm * 0.2).toFixed(3) + ')'; hud.fillRect(0, 0, W, H); }
      hud.lineCap = 'round';
      for (i = 0; i < 34; i++) {
        var sp = 0.9 + (i * 0.37 % 1), x = ((i * 0.618 + time * sp * 0.9) % 1) * (W * 1.5) - W * 0.3, y = (i * 0.383 % 1) * H, l = (30 + 60 * (i * 0.71 % 1)) * u * (0.5 + storm);
        hud.lineWidth = (1 + 1.6 * (i * 0.29 % 1)) * u;
        hud.strokeStyle = (sand ? 'rgba(250,222,160,' : 'rgba(225,235,255,') + (storm * (0.25 + 0.4 * (i * 0.53 % 1))).toFixed(3) + ')';
        hud.beginPath(); hud.moveTo(x, y); hud.lineTo(x + l, y + l * 0.12); hud.stroke();
      }
    }
    if (mark && placed < goal) text(String(goal), Math.min(W - 16 * u, mark[0] + 16 * u), mark[1] - 2 * u, 17 * u, '#ffd35a', 'center', '#4a2c08', 'Arial, sans-serif');

    for (i = popups.length - 1; i >= 0; i--) {
      var pp = popups[i], a = time - pp.t;
      if (a < 0) continue;
      if (a > 1.1) { popups.splice(i, 1); continue; }
      hud.globalAlpha = Math.min(1, (1.1 - a) * 3);
      text(pp.text, W / 2, 262 * u - a * 30 * u, (pp.text.length > 14 ? 24 : 30) * u, pp.color, 'center', '#6b3d0e');
      hud.globalAlpha = 1;
    }

    if (phase === 'play' && (!hintSeen || tIdle > 4)) {
      var pulse = (time * 1.4) % 1;
      hud.beginPath(); hud.arc(W / 2, H * 0.84, (18 + pulse * 18) * u, 0, Math.PI * 2);
      hud.lineWidth = 3 * u; hud.strokeStyle = 'rgba(255,255,255,' + (1 - pulse).toFixed(2) + ')'; hud.stroke();
      hud.beginPath(); hud.arc(W / 2, H * 0.84, 14 * u, 0, Math.PI * 2);
      hud.fillStyle = 'rgba(255,255,255,0.85)'; hud.fill();
      text(T.tap, W / 2, H * 0.84 - 42 * u, (T.tap.length > 18 ? 17 : 20) * u, '#ffffff', 'center', 'rgba(20,14,30,0.6)');
    }
  }
  function put(id, t) { $(id).textContent = t || ''; }

  // ---------- результаты дня: только в этом браузере ----------
  function read(k) { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var bestToday = 0, dayStreak = 0, goal = 0;
  function loadBest() {
    var d = read('sts_daily') || { best: {}, last: 0, row: 0 };
    bestToday = d.best && d.best[dayNo] || 0; dayStreak = d.row || 0;
    goal = !DAILY ? 0 : beat > bestToday ? beat : bestToday;
  }
  function saveBest() {   // возвращает true, если это новый лучший результат дня
    var d = read('sts_daily') || { best: {}, last: 0, row: 0 }, was = d.best[dayNo] || 0, k;
    if (placed > was) d.best[dayNo] = placed;
    if (day === today && placed > 0 && d.last !== dayNo) { d.row = d.last === dayNo - 1 ? d.row + 1 : 1; d.last = dayNo; }
    for (k in d.best) if (+k < dayNo - 30) delete d.best[k];
    write('sts_daily', d);
    return placed > was && was > 0;
  }

  // Событие для счётчика сайта (stats.js). Нет счётчика или он заблокирован: игра этого не замечает.
  function stat(name) { try { window.goatcounter.count({ path: name, title: name, event: true }); } catch (e) {} }

  // ---------- финал: карточка в разметке, башня за ней остаётся ----------
  var end = $('end');
  function showEnd() {
    var line = '', title;
    if (DAILY) {
      var rec = saveBest();
      loadBest();
      title = beat ? (placed > beat ? T.won : T.goalWas + T.floors(beat)) : T.dailyEnd + dayNo + ', ' + ROUTE[0].name;
      line = (rec ? T.record : bestToday ? (day === today ? T.bestEnd : T.bestEver) + bestToday : '') + (day === today && dayStreak > 1 ? T.streak + dayStreak : '');
      $('share').hidden = !bestToday;
    } else {
      var was = +read('sts_best') || 0;
      if (placed > was) write('sts_best', placed);
      title = endWin ? T.win : T.miss;
      line = placed > was && was ? T.record : was ? T.bestEver + Math.max(was, placed) : '';
    }
    put('end-title', title); put('end-floors', T.floors(placed)); put('end-best', line);
    end.classList.add('on'); stage.classList.add('ended');
  }
  function restart() {
    if (DAILY && !wantDay && dayNow() !== today) { location.reload(); return; }   // за полночь открываем новую башню
    end.classList.remove('on'); stage.classList.remove('ended');
    if (document.activeElement) document.activeElement.blur();
    shown = ''; loadBest(); wake(); reset(); stat('game-again');
  }
  function fallback() {   // нет WebGL: сразу карточка со ссылкой на игру
    gl = null; phase = 'end';
    put('end-title', T.noGL); put('end-floors', 'Stone to Sky'); put('end-best', '');
    $('again').hidden = $('share').hidden = $('mode').hidden = true;
    end.classList.add('on'); stage.classList.add('ended');
  }

  $('again').addEventListener('click', restart);
  $('share').textContent = DAILY ? T.dare : T.share;
  $('share').addEventListener('click', function () {
    stat('game-challenge');
    var b = this, n = DAILY ? bestToday : placed, url = location.origin + location.pathname;
    url += DAILY ? '?d=' + dayNo + '&beat=' + n + '&from=dare' : '?mode=eras&from=dare';
    var t = (DAILY ? T.shareDaily.replace('%d', dayNo).replace('%e', ROUTE[0].name) : T.shareEras).replace('%s', T.floors(n));
    if (navigator.share) { navigator.share({ text: t, url: url }).catch(function () {}); return; }
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(t + ' ' + url).then(function () {
      var was = b.textContent; b.textContent = T.copied;
      setTimeout(function () { b.textContent = was; }, 1600);
    }, function () {});
  });
  function paintMute() { $('mute').setAttribute('aria-pressed', muted ? 'false' : 'true'); }
  $('mute').addEventListener('click', function () {
    muted = !muted; paintMute(); this.blur();
    try { localStorage.setItem('sts_mute', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = muted ? 0 : 1;
    wake();
  });
  paintMute();
  document.addEventListener('visibilitychange', function () { if (actx) { if (document.hidden) actx.suspend(); else if (tFirst >= 0) actx.resume(); } });

  // Метка места, откуда пришёл игрок: …/play/?from=tiktok попадёт в отчёт Play Console как web_game_tiktok.
  var from = param('from', '[a-z0-9_]{1,20}');
  if (from) [].forEach.call(document.querySelectorAll('a[href*="play.google.com"]'), function (a) {
    a.href = a.href.replace(/(utm_campaign%3D[a-z_]+)/, '$1_' + from);
  });
  put('end-more', DAILY ? T.moreDaily : T.moreEras);
  [].forEach.call(document.querySelectorAll('.mode'), function (a) {   // переход между режимами (и от чужого дня к сегодняшнему)
    var past = DAILY && day !== today;
    a.textContent = !DAILY ? T.toDaily : past ? T.toToday : T.toEras;
    a.href = './' + (DAILY && !past ? '?mode=eras' : '?') + (from ? '&from=' + from : '');
  });

  if (param('test', '1') && /^(localhost|127\.)/.test(location.hostname)) {   // только для проверки на ПК: ?test=1
    window.__game = {
      tap: function () { tap(); },
      s: function () { return { day: dayNo, floors: floors.length, placed: placed, phase: phase, streak: streak, points: points, era: ROUTE[era].id, best: bestToday, row: dayStreak, goal: goal,
        mech: mover && mover.mech, speed: mover && +mover.speed.toFixed(2), sway: +swayAmp.toFixed(2), top: { cx: +top.cx.toFixed(2), cz: +top.cz.toFixed(2), w: +top.w.toFixed(2), d: +top.d.toFixed(2) } }; },
      step: function (sec) { for (var n = Math.round(sec * 60); n > 0; n--) { time += 1 / 60; tIdle += 1 / 60; update(1 / 60); } draw3d(); drawHud(); },
      aim: function () { return mover ? aimOff() : null; }, m: function () { return mover; }, plan: function (n) { mechAt(n); return plan.list.map(function (x) { return x ? 1 : 0; }).join(''); },
      // ставит n блоков: ждёт, пока до центра останется err метров; возвращает, сколько кадров ждал каждый
      auto: function (n, err) {
        var waits = [];
        for (var i = 0; i < n && phase === 'play'; i++) {
          var c = 0, was = placed, prev = 1e9;
          while (phase === 'play' && placed === was && c < 1800) {
            if (mover && !mover.fl) { var a = Math.abs(Math.abs(aimOff()) - (err || 0)); if (mover.age > 0.3 && a > prev && prev < 0.14 && !(mover.k < 1)) tap(); else prev = a; }
            time += 1 / 60; tIdle += 1 / 60; update(1 / 60); c++;
          }
          waits.push(c);
        }
        draw3d(); drawHud(); return waits;
      }
    };
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = stage.clientWidth || 360; H = stage.clientHeight || 640;
    cg.width = ch.width = Math.round(W * DPR); cg.height = ch.height = Math.round(H * DPR);
  }

  function ready() {
    resize();
    loadSounds();
    if (!gl || !initGL()) { fallback(); return; }
    loadBest(); reset();
    stage.classList.add('ready');
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
    ch.addEventListener('pointerdown', function (ev) { if (ev.isPrimary === false || ev.button > 0) return; ev.preventDefault(); tap(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.repeat || (ev.key !== ' ' && ev.key !== 'Enter') || /^(A|BUTTON)$/.test(ev.target.tagName)) return;
      ev.preventDefault(); if (phase === 'end') { if (back > 0.6) restart(); } else tap();
    });
    cg.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); });
    cg.addEventListener('webglcontextrestored', function () { initGL(); });
    requestAnimationFrame(function (ts) { last = ts; frame(ts); });
  }
})();
