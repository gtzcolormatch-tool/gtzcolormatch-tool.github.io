// Front view, approximately 5.5 units/mm. The shell and rail are mirrored,
// while the controls, their legends and the indicator lights stay upright.
(() => {
  'use strict';
  let serial = 0;

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  function tone(hex, amount) {
    const target = amount < 0 ? 0 : 255;
    return 'rgb(' + rgb(hex).map(c => Math.round(c + (target - c) * Math.abs(amount))).join(',') + ')';
  }

  // The glyphs have the same stroke and alignment in both native webviews.
  const letters = {
    X: 'M-5.4-7.8 5.4 7.8M5.4-7.8-5.4 7.8',
    Y: 'M-6-7.8 0 1 6-7.8M0 1V7.8',
    A: 'M-6.3 7.8 0-7.8 6.3 7.8M-4.4 3H4.4',
    B: 'M-4.6 7.7V-7.7H.8C6.7-7.7 6.7-.6 1-.6H-4.4M.6-.6C7.6-.6 7.7 7.7 1 7.7H-4.6',
    C: 'M5.8-5.5C1-10.5-6.8-7.2-6.8 0S1 10.5 5.8 5.5'
  };

  window.joyArt = function joyArt(side, colors = [], physical = true) {
    const left = side === 'L';
    const defaults = ['#323232', '#aaaaaa', left ? '#36baff' : '#ff553e', '#262628'];
    let [body, key, ring, cap, rail = ring] = [...defaults, undefined].map((fallback, i) =>
      /^#[0-9a-f]{6}$/i.test(colors[i]) ? colors[i] : fallback);
    // The factory button entry is the console graphic's gray. Model the dark
    // molded keys in hardware view and keep the raw channels in RGB view.
    if (physical) {
      if(key.toUpperCase()==='#AAAAAA') key='#303136';
      if(body.toUpperCase()==='#323232') body='#2B2C30';
      if(cap.toUpperCase()==='#323232') cap='#242529';
    }
    const [r, g, b] = rgb(key);
    const ink = .21 * r + .72 * g + .07 * b > 145 ? '#191a1d' : '#cdd0d6';
    const stamped = physical && key==='#303136' ? '#111216' : ink;
    const prefix = 'joy' + (++serial) + '-';
    const paint = name => 'url(#' + prefix + name + ')';
    const mirror = left ? '' : 'translate(240 0) scale(-1 1)';
    const axis = left ? 107 : 133;
    const inner = left ? 148 : 92;
    const stickY = left ? 166 : 338;
    const faceY = left ? 338 : 166;
    const definitions = [];

    function gradient(name, coords, stops, tag = 'linearGradient') {
      const values = stops.map(([offset, color, opacity = 1]) =>
        `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('');
      definitions.push(`<${tag} id="${prefix + name}" ${coords}>${values}</${tag}>`);
    }
    const down = 'x2=".26" y2="1"';
    const diag = 'x2=".62" y2="1"';
    const across = left ? 'x2="1"' : 'x1="1" x2="0"';
    const shellDir = left ? 'x2=".85" y2=".8"' : 'x1="1" x2=".15" y2=".8"';
    const white = '#ffffff', black = '#000000';
    const shades = (color, pairs) => pairs.map(([pos, shift]) => [pos, tone(color, shift)]);

    gradient('shell', shellDir, shades(body, [[0,.135],[.22,.065],[.51,.01],[.83,-.075],[1,-.16]]));
    gradient('edge', across, [
      [0,black,.48],[.006,white,.13],[.015,white,.14],[.045,white,.02],[.14,white,0],
      [.87,black,0],[.968,black,.04],[.989,black,.23],[.996,white,.1],[1,black,.44]
    ]);
    gradient('lip', shellDir, [[0,white,.54],[.34,white,.08],[.5,white,0],[.72,black,.1],[1,black,.53]]);
    gradient('heel', 'x2="0" y2="1"', [
      [0,white,.25],[.005,white,.05],[.038,white,0],[.94,black,0],[.988,black,.09],[1,black,.5]
    ]);
    gradient('bumper', shellDir, [[0,'#111214'],[.18,'#47484a'],[.42,'#292a2c'],[.76,'#151618'],[1,'#08090b']]);
    gradient('rail', 'x2="1"', shades(rail, [[0,-.35],[.25,-.14],[.64,.03],[.95,.13],[1,-.12]]));
    gradient('end', 'x2="0" y2="1"', [[0,black,.44],[.01,white,.3],[.09,white,0],[.9,black,0],[1,black,.42]]);
    gradient('seam', diag, [[0,black,.85],[.48,black,.23],[.76,white,.1],[1,white,.4]]);
    gradient('rim', diag, [[0,white,.45],[.18,white,.12],[.55,white,0],[1,black,.46]]);
    gradient('keyWall', down, shades(key, [[0,.09],[.47,-.12],[1,-.61]]));
    gradient('key', 'cx=".32" cy=".14" r=".9"', shades(key, [
      [0,.17],[.21,.07],[.60,.0],[.9,-.11],[.99,-.30]
    ]), 'radialGradient');
    gradient('ring', diag, shades(ring, [[0,.24],[.22,.06],[.52,0],[.9,-.06],[1,-.24]]));
    gradient('rubber', diag, shades(cap, [[0,.24],[.15,.085],[.45,-.03],[.83,-.26],[1,-.56]]));
    gradient('grip', 'cx=".5" cy=".5" r=".5"', [
      [0,black,0],[.61,black,.22],[.69,black,.06],[.8,white,.04],[.92,white,0],[1,black,.28]
    ], 'radialGradient');
    gradient('pad', 'cx=".59" cy=".73" r=".76"', shades(cap, [
      [0,.09],[.46,.028],[.83,-.09],[1,-.30]
    ]), 'radialGradient');
    gradient('shadow', 'r=".5"', [[0,black,.72],[.57,black,.58],[.76,black,.3],[.9,black,.07],[1,black,0]], 'radialGradient');
    gradient('metal', 'x2=".72" y2=".86"', [
      [0,'#55585c'],[.14,'#e7eaeb'],[.37,'#888c91'],[.51,'#474c51'],[.79,'#afb4b7'],[1,'#4b4e51']
    ]);

    // A small repeating tile keeps the fine matte finish inexpensive to redraw.
    definitions.push(`
      <filter id="${prefix}noise" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
      <pattern id="${prefix}grain" patternUnits="userSpaceOnUse" width="72" height="72">
        <rect width="72" height="72" filter="${paint('noise')}"/>
      </pattern>`);

    const outline = 'M198 7Q201 7 201 10V644Q201 648 198 648C57 648 6 572 6 446V220C6 82 66 7 198 7Z';
    const shoulder = 'M4 149C14 42 76 1 178 1Q180 1 180 3V20L13 151Q4 152 4 149Z';
    const spine = 'M195 44H231Q235 44 235 49V96L231 112V219L235 228V426L231 435V542L235 556V605Q235 611 231 611H195Z';
    const railArt = `
      <g data-part="4" transform="${mirror}">
        <path d="${spine}" fill="${paint('rail')}" stroke="${tone(rail,-.54)}" stroke-width="1.2"/>
        <path d="${spine}" fill="${paint('end')}"/>
        ${[112,435].map(y => `<rect x="231" y="${y}" width="3.5" height="107" rx="2" fill="${tone(rail,-.28)}"/>
          <rect x="231" y="${y+1}" width="2" height="104" rx="1.25" fill="${tone(rail,.09)}"/>`).join('')}
        <path d="M204 45V610" stroke="#000" stroke-opacity=".12" stroke-width="2"/>
        ${[289,311,333,355].map(y => `<rect x="213" y="${y}" width="8" height="8" rx=".8" fill="#353a43" opacity=".56" stroke="black" stroke-opacity=".5"/>`).join('')}
      </g>`;
    const shellArt = `
      <g data-part="0" transform="${mirror}">
        <path d="${shoulder}" fill="${paint('bumper')}" stroke="#0c0d0e" stroke-width="1.6"/>
        <path d="M6 148C18 47 75 4 178 3" fill="none" stroke="${paint('lip')}" stroke-width="1.4"/>
        <path d="${outline}" fill="${paint('shell')}" stroke="${tone(body,-.6)}" stroke-width="1.75"/>
        <path d="${outline}" fill="${paint('edge')}"/>
        <path d="${outline}" fill="${paint('heel')}"/>
        <path d="${outline}" fill="${paint('grain')}" opacity=".065"/>
        <path d="M200 12C70 12 11 82 11 220V446C11 570 58 642 200 642"
          fill="none" stroke="${paint('lip')}" opacity=".17" stroke-width="6"/>
        <path d="M199 10C66 10 8 83 8 220V446C8 570 58 645 199 645Z"
          fill="none" stroke="${paint('lip')}" stroke-width="2.1"/>
      </g>`;

    const stickArt = `
      <g transform="translate(${axis} ${stickY})">
        <g data-part="2">
          <circle r="62" fill="transparent"/>
          <circle r="55" fill="#0c0d10" stroke="${paint('seam')}" stroke-width="2.3"/>
          <circle r="53" fill="${paint('ring')}" stroke="${paint('rim')}" stroke-width="1.3"/>
          <circle r="49" fill="#131416" stroke="${paint('seam')}" stroke-width="1.8"/>
          <circle cx="2" cy="5" r="51" fill="${paint('shadow')}" opacity=".78" pointer-events="none"/>
        </g>
        <g data-part="3" data-axis="${left?"L":"R"}" transform="translate(0 -2.8)">
          <circle r="46.6" cy="2.8" fill="#090a0b"/>
          <circle r="46" fill="${paint('rubber')}" stroke="${paint('rim')}" stroke-width="1.4"/>
          <circle r="45.6" fill="${paint('grip')}"/>
          <circle r="43.3" fill="none" stroke="${paint('rim')}" stroke-opacity=".45" stroke-width="1.2"/>
          <circle r="30.1" fill="none" stroke="${paint('seam')}" stroke-width="1.9"/>
          <circle r="27.5" fill="${paint('pad')}" stroke="${paint('rim')}" stroke-width="1.6"/>
          <circle r="44" fill="${paint('grain')}" opacity=".17"/>
        </g>
      </g>`;

    function roundKey(x, y, label, angle = 0) {
      const symbol = label
        ? `<path d="${letters[label]}" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="square"/>`
        : `<path d="M0-7 8.4 5.3H-8.4Z" transform="rotate(${angle})" stroke="${stamped}" fill="${stamped}" stroke-linejoin="round" stroke-width="1.2"/>`;
      return `<g transform="translate(${x} ${y})">
        <circle cx="1.2" cy="4.3" r="29" fill="${paint('shadow')}" pointer-events="none"/>
        <circle r="23.1" fill="#101114" stroke="${paint('seam')}" stroke-width="1.8"/>
        <circle r="20.9" fill="${paint('keyWall')}"/>
        <g transform="translate(-.25 -1.7)">
          <circle r="20.7" fill="${paint('key')}" stroke="${paint('rim')}" stroke-width="1.45"/>
          <circle r="19.6" fill="${paint('grain')}" opacity=".09"/>
          ${symbol}
        </g></g>`;
    }
    const menu = left ? 'M-16-4.5H16V4.5H-16Z' :
      'M-16-4.5H-4.5V-16H4.5V-4.5H16V4.5H4.5V16H-4.5V4.5H-16Z';
    const smallSquare = left
      ? `<circle r="10.6" fill="${tone(key,-.45)}" stroke="${paint('seam')}" stroke-width="2"/>`
      : `<path d="${letters.C}" fill="none" stroke="${stamped}" stroke-width="3"/>`;
    const controls = `
      <g data-part="1">
        <g transform="translate(${left ? 166 : 74} 78)" stroke-linejoin="round">
          <path d="${menu}" fill="none" stroke="${paint('seam')}" stroke-width="8"/>
          <path d="${menu}" fill="#111214" stroke="#111214" stroke-width="5"/>
          <path d="${menu}" fill="${paint('keyWall')}" stroke="${tone(key,-.3)}" stroke-width="1.6"/>
          <path d="${menu}" transform="translate(0 -1.4)" fill="${paint('key')}" stroke="${paint('rim')}" stroke-width="1.5"/>
        </g>
        ${roundKey(axis,faceY-46,left ? null : 'X')}
        ${roundKey(axis+47,faceY,left ? null : 'A',90)}
        ${roundKey(axis,faceY+46,left ? null : 'B',180)}
        ${roundKey(axis-47,faceY,left ? null : 'Y',270)}
        ${left ? '' : `<g transform="translate(${inner} 448) scale(.91)">
          <circle cx="1.2" cy="3.6" r="29" fill="${paint('shadow')}" pointer-events="none"/>
          <circle r="23.6" fill="#141517" stroke="${paint('seam')}" stroke-width="2"/>
          <circle r="21.9" fill="${physical ? tone(key,.16) : paint('metal')}"/>
          <circle r="18.7" fill="#151619"/>
          <circle r="16.8" fill="${paint('key')}" stroke="${paint('rim')}" stroke-width="1.5"/>
          <path d="M-10.6-1 0-10 10.6-1H8V8H-8V-1ZM-3-2V4H3V-2Z" fill-rule="evenodd" fill="${stamped}"/>
        </g>`}
        <g transform="translate(${inner} ${left ? 448 : 513}) scale(.9)">
          <rect x="-20" y="-20" width="40" height="40" rx="5" fill="#111214" stroke="${paint('seam')}" stroke-width="1.8"/>
          <rect x="-17.7" y="-17.7" width="35.4" height="35.4" rx="3.2" fill="${paint('keyWall')}"/>
          <rect x="-17.3" y="-18" width="34.6" height="34.6" rx="3" fill="${paint('key')}" stroke="${paint('rim')}" stroke-width="1.2"/>
          ${smallSquare}
        </g>
      </g>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 240 650"
      role="img" aria-label="${left ? 'Left' : 'Right'} Joy-Con 2">
      <defs>${definitions.join('')}</defs>
      ${railArt}${shellArt}${stickArt}${controls}
    </svg>`;
  };
})();
