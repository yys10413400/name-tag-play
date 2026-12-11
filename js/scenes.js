// 놀이터와 교실: 아이들이 그린 얼굴을 오려서 노는 몸에 붙여요. 자리를 더하려면 spots에 한 줄을 더하면 돼요.
const PLACES = (() => {
  const L = (c, w, d) => ['선', c, w, d], P = (c, d) => ['종이', c, d], F = (c, w, d) => ['칠', c, w, d];
  const box = (c, x, y, w, h, t = 4) => P(c, `M${x} ${y + t}L${x + w * .55} ${y}L${x + w} ${y + t * .7}L${x + w - t} ${y + h}L${x + w * .3} ${y + h - t * .6}L${x + t * .6} ${y + h}Z`);
  const blob = (c, x, y, rx, ry = rx, n = 11) => P(c, 'M' + Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, k = i % 2 ? .93 : 1.04; return `${(x + rx * k * Math.cos(a)).toFixed(0)} ${(y + ry * k * Math.sin(a)).toFixed(0)}`; }).join('L') + 'Z');
  const R = '#E4472F', Y = '#F5BE2E', B = '#2E63C8', G = '#2B8F52', W = '#fff', WOOD = '#B97A45', PINK = '#F39DB4';
  const yard = [
    blob(Y, 1010, 92, 44), P(W, 'M395 118L412 84L452 74L486 92L526 84L548 118L470 128Z'), P(W, 'M782 104L800 74L842 70L866 92L892 104L840 114Z'),
    P('#8CC66B', 'M0 352L210 336L520 350L860 334L1130 348L1300 352L1300 672L0 672Z'),
    // 나무
    box('#8A5A36', 1170, 210, 42, 200), blob('#3F9A55', 1188, 162, 104, 98, 13), L(G, 8, 'M1128 150C1138 130 1166 128 1176 140M1200 190C1212 174 1228 176 1236 190M1200 110C1210 98 1224 98 1232 110'),
    // 미끄럼틀
    L(B, 12, 'M112 262L92 440M150 262L136 440M108 300L146 300M103 340L143 340M98 382L139 382'), L(B, 12, 'M214 262L214 420'),
    P(R, 'M206 258L238 254L440 420L478 430L476 448L426 446Z'), box(Y, 98, 258, 134, 16), L(R, 10, 'M100 258L100 196L120 190'),
    // 그네
    L(R, 14, 'M508 120L470 420M508 120L536 420M782 120L750 420M782 120L822 420'), L(R, 17, 'M490 120L800 118'),
    L(K, 5, 'M543 122L545 292M607 122L605 292M683 122L685 292M747 122L745 292'), box(K, 536, 288, 78, 12), box(K, 676, 288, 78, 12),
    // 정글짐
    L(Y, 12, 'M856 206L850 424M928 206L928 430M1000 206L1002 430M1072 206L1080 424'), L(B, 12, 'M850 206L1078 204M850 278L1078 278M848 352L1080 350'),
    // 모래밭
    blob('#EBCF93', 190, 540, 172, 46, 15), L('#C9A25C', 5, 'M60 548C90 538 110 552 140 544M220 566C250 556 280 566 310 556'), P(R, 'M180 528L212 526L206 556L186 557Z'), L(K, 4, 'M181 528C186 512 206 512 211 526'),
    // 시소와 공
    P(B, 'M636 566L662 514L690 566Z'), P(Y, 'M498 552L500 538L822 476L826 490Z'),
    blob(W, 1012, 548, 25), L(K, 5, 'M1012 523C1000 538 1000 558 1012 573M988 544C1002 552 1022 552 1036 544'),
    L('#4E9A48', 5, 'M380 590L388 572L396 590M866 480L873 464L880 480M1240 590L1248 570L1256 590M560 600L566 586L573 600'),
  ];
  const room = [
    // 창문
    box(W, 46, 88, 250, 178), box('#6F9BEA', 60, 102, 106, 150), box('#6F9BEA', 178, 102, 104, 150), blob(Y, 240, 140, 22), P(W, 'M76 190L90 168L118 168L142 190Z'),
    // 칠판
    box(WOOD, 384, 80, 500, 196), box('#2F7D5B', 398, 94, 472, 166), L(W, 6, 'M560 130L560 180M540 155L580 155M610 130C640 122 650 148 622 178L652 178M690 146L724 146M690 166L724 166'), L(PINK, 6, 'M760 150C750 130 728 150 760 178C792 150 770 130 760 150'),
    P('#E8BE85', 'M0 352L300 346L700 354L1020 345L1300 352L1300 672L0 672Z'), L('#CF9F62', 4, 'M0 430L1300 426M0 520L1300 524M200 352L180 430M560 354L552 428M930 350L944 428M80 430L60 522M700 428L708 522M1150 428L1170 522'),
    // 책장과 화분
    box(WOOD, 926, 150, 160, 236), box('#8A5A36', 940, 166, 132, 62), box('#8A5A36', 940, 240, 132, 62), box('#8A5A36', 940, 314, 132, 60),
    ...[[946, R], [966, Y], [988, B], [1010, PINK], [1032, G], [1052, Y]].flatMap(([x, c], i) => [box(c, x, 174 + i % 3 * 5, 17, 52 - i % 3 * 5, 2), box([B, G, R, Y, PINK, W][i], x - 2, 250 + i % 2 * 6, 17, 50 - i % 2 * 6, 2)]),
    box(W, 1146, 120, 120, 268), box(Y, 1158, 134, 96, 252), blob(K, 1238, 270, 6), box('#6F9BEA', 1178, 156, 56, 70),
    // 깔개
    blob(PINK, 640, 548, 232, 46, 17), L(R, 6, 'M440 550C500 586 780 586 842 548'),
  ];

  // 운동회 날 운동장. 가운데 하얀 줄에서 매듭이 양쪽 줄까지 끌려가면 이겨요
  const flags = [R, Y, '#fff', B, PINK, G], sag = x => 92 + 70 * (1 - Math.abs(x % 650 - 325) / 325) ** .8;
  const field = [
    blob(Y, 868, 56, 42), P(W, 'M250 208L268 172L310 162L344 180L384 172L408 208L328 218Z'), P(W, 'M930 232L948 202L990 198L1016 220L1040 232L990 242Z'),
    // 학교
    box('#F6E3BF', 420, 222, 460, 150), P(R, 'M400 232L428 196L872 194L902 230Z'), box('#F6E3BF', 586, 160, 128, 214), P(R, 'M570 168L650 112L732 166Z'),
    ...[440, 490, 540, 728, 778, 828].flatMap(x => [box('#6F9BEA', x, 246, 36, 34, 2), box('#6F9BEA', x, 300, 36, 34, 2)]),
    blob(W, 650, 204, 26), L(K, 5, 'M650 190L650 205L662 210'), box('#8A5A36', 622, 296, 56, 80),
    // 나무
    ...[[84, 300, 92, 86], [236, 322, 62, 58], [1068, 322, 62, 58], [1222, 298, 96, 90]].flatMap(([x, y, rx, ry]) => [box('#8A5A36', x - 12, y + 40, 24, 70), blob('#3F9A55', x, y, rx, ry, 13), L(G, 7, `M${x - 34} ${y - 14}C${x - 26} ${y - 30} ${x - 8} ${y - 30} ${x} ${y - 16}M${x + 12} ${y + 22}C${x + 20} ${y + 8} ${x + 36} ${y + 8} ${x + 42} ${y + 22}`)]),
    // 만국기
    L(K, 4, 'M0 92C120 190 530 190 650 92C770 190 1180 190 1300 92'),
    ...Array.from({ length: 22 }, (_, i) => { const x = 34 + i * 58.6, y = sag(x) - 2; return P(flags[i % 6], `M${x - 18} ${y}L${x + 18} ${y + 2}L${x + 1} ${y + 40}Z`); }),
    P('#8CC66B', 'M0 366L300 360L700 368L1300 360L1300 420L0 420Z'), P('#EBCB96', 'M0 392L400 384L900 394L1300 386L1300 672L0 672Z'),
    L('#fff', 8, 'M650 400L650 634'), L('#fff', 6, 'M545 404L532 630M755 404L768 630'), L('#D3AC70', 5, 'M60 600C90 592 110 604 140 596M1120 612C1150 602 1180 614 1210 604M300 620C320 614 340 622 360 616'),
  ];

  // 몸: 목이 (100,106), 얼굴은 나중에 그 위에 붙어요. [팔 둘, 다리 둘, 앞에 놓이는 것]
  const POSE = {
    stand: [['M86 118L62 152', 'M114 118L138 150'], ['M90 158L88 204', 'M110 158L112 204']],
    cheer: [['M86 118L46 86', 'M114 118L154 84'], ['M90 158L80 204', 'M110 158L122 204']],
    hang: [['M86 118L54 70L58 16', 'M114 118L146 70L142 16'], ['M90 158L76 202', 'M110 158L116 206']],
    run: [['M86 120L58 134L44 112', 'M114 120L140 132L156 112'], ['M90 158L72 184L44 180', 'M110 158L134 178L128 206']],
    kick: [['M86 120L52 104', 'M114 120L142 138'], ['M90 158L84 206', 'M110 158L154 178']],
    swing: [['M86 118L64 92', 'M114 118L136 92'], ['M90 156L118 166L124 202', 'M108 156L140 162L148 198']],
    ride: [['M86 118L112 142', 'M114 118L138 140'], ['M90 156L118 172L108 202', 'M108 156L138 168L134 200']],
    slide: [['M86 118L48 88', 'M114 118L152 86'], ['M90 156L146 166', 'M106 158L162 178']],
    squat: [['M86 120L68 162', 'M114 120L134 162'], ['M88 158L60 176L78 200', 'M112 158L140 176L122 200']],
    // 줄 당기기: 몸을 뒤로 눕힌 채로 손이 줄에 닿는 자리예요. 뒷줄은 줄을 허리에서, 앞줄은 어깨에서 잡아요
    pullB: [['M88 122L148 172', 'M114 122L165 178'], ['M90 158L98 182L82 204', 'M110 158L132 180L152 200']],
    pullF: [['M90 118L198 78', 'M114 122L217 70'], ['M90 158L98 182L82 204', 'M110 158L132 180L152 200']],
    write: [['M86 118L62 150', 'M114 118L154 88'], ['M90 158L88 204', 'M110 158L112 204']],
    read: [['M86 118L78 148', 'M114 118L122 148'], ['M88 160L54 182L104 190', 'M112 160L146 182L96 192'], [P(W, 'M66 138L100 146L134 137L135 168L100 176L65 169Z'), L(K, 4, 'M100 147L100 174')]],
    desk: [['M86 118L64 152', 'M114 118L136 152'], [], [P(WOOD, 'M26 154L172 151L178 168L22 171Z'), L('#8A5A36', 10, 'M40 172L36 210M160 170L165 210'), P(W, 'M74 146L124 144L130 154L70 156Z')]],
  };
  const PANTS = ['#2F4B7C', '#57534F', '#8A3F2B', '#2B6E55'];
  const body = (pose, shirt, n) => {
    const [arms, legs, front = []] = POSE[pose], end = d => d.match(/(-?\d+) (-?\d+)$/).slice(1).map(Number), dot = (c, w, [x, y]) => L(c, w, `M${x} ${y}l.1 0`);
    return Crayon.art(`몸${pose}${shirt}${n}`, pose.startsWith('pull') ? 240 : 200, 220, [
      ...legs.flatMap(d => [L(PANTS[n], 17, d), dot(K, 19, end(d))]), L('#F2C49B', 16, 'M100 92L100 110'),
      P(shirt, 'M78 108L100 104L122 107L126 160L102 164L74 161Z'), ...arms.flatMap(d => [L(shirt, 14, d), dot('#F2C49B', 15, end(d))]), ...front], 2);
  };
  const MIX = ['#E4472F', '#2E63C8', '#F5BE2E', '#7A52B8', '#FFFFFF', '#EE7F9B', '#2B8F52', '#F08A3C'];

  // [얼굴 x, y, 자세, 뒤집기] 앞에 적은 자리부터 채워요
  const places = {
    yard: { name: '놀이터', art: yard, ground: '#8CC66B', spots: [
      [575, 215, 'swing'], [545, 460, 'ride'], [780, 400, 'ride', 1], [312, 248, 'slide'], [936, 440, 'kick'], [118, 436, 'squat'], [965, 254, 'hang'], [1104, 446, 'cheer'], [715, 215, 'swing'], [165, 146, 'cheer'],
      [400, 462, 'run', 1], [262, 446, 'squat'], [892, 130, 'swing'], [1200, 304, 'read'], [660, 335, 'run'], [72, 310, 'stand'], [1228, 468, 'run', 1], [458, 330, 'cheer'], [1050, 318, 'stand'], [872, 290, 'run', 1]] },
    room: { name: '교실', art: room, ground: '#E8BE85', spots: [
      [440, 208, 'write'], [618, 462, 'read'], [362, 316, 'desk'], [930, 300, 'desk'], [796, 208, 'cheer'], [150, 440, 'desk'], [1122, 466, 'desk'], [708, 300, 'run'], [490, 454, 'read'], [746, 454, 'squat'],
      [1096, 262, 'write', 1], [170, 250, 'stand'], [528, 300, 'run', 1], [312, 468, 'desk'], [1000, 458, 'desk'], [618, 204, 'stand'], [1196, 212, 'cheer'], [72, 320, 'stand'], [866, 440, 'run'], [1228, 380, 'stand']] },
  };
  const S = .85;
  // cast: [{p, i(자리)}]. named(p)는 이름표를 보일지, only는 혼자만 보일 친구('all'이면 모두 보이지만 누를 수는 없어요)
  // tall: 화면이 위아래로 길면 장면을 그만큼 늘리고 친구들도 키워요. 발과 엉덩이가 닿는 곳은 그대로 맞아요
  function draw(kind, cast, { named = () => false, only, view, tall = 1 } = {}) {
    const ky = Math.max(1, Math.min(1.45, tall)), z = 1 + (ky - 1) * .6, H = 640 * ky;
    const { art, ground, spots } = places[kind];
    let names = ''; // 이름은 모두 그린 다음 맨 위에 올려요
    const kids = cast.filter(c => !only || only === 'all' || c.p === only).sort((a, b) => spots[a.i][1] - spots[b.i][1]).map(({ p, i }) => {
      const [x, y0, pose, flip] = spots[i], y = Math.round(y0 * ky + 70 * (ky - z)), known = named(p), fs = p.name.length > 4 ? 21 : p.name.length > 3 ? 23 : 27, w = p.name.length * fs * .8 + 16;
      if (known) names += `<g class="kid" transform="translate(${Math.max(w / 2 + 4, Math.min(1296 - w / 2, x))} ${y}) scale(${z})"><path d="M${-w / 2} 57L0 55L${w / 2} 57L${w / 2 - 2} 84L${-w / 2 + 3} 85Z" fill="#fff"/><text y="${fs > 21 ? 79 : 77}" font-size="${fs}">${esc(p.name)}</text></g>`;
      return `<g class="kid${known ? ' known' : ''}" data-k="${esc(p.id)}" ${only || known ? '' : `role="button" tabindex="0" aria-label="${places[kind].name}에서 노는 친구 ${i + 1}"`} transform="translate(${x} ${y}) scale(${z})"><g class="wob" style="animation-delay:${-(i % 5) * .23}s">
        <image href="${body(pose, MIX[(i * 3 + 1) % 8], i % 4)}" x="${-100 * S}" y="${-70 * S}" width="${200 * S}" height="${220 * S}"${flip ? ' transform="scale(-1 1)"' : ''}/>
        <image href="${Crayon.cutout(p.draw)}" x="-65" y="-74" width="130" height="130"/></g>
        ${known ? '' : '<circle r="62" cy="4" fill="transparent"/>'}</g>`;
    }).join('');
    return `<svg class="place" viewBox="${view ? view.join(' ') : `0 0 1300 ${H}`}" preserveAspectRatio="xMidYMax meet"><rect x="-3000" y="${352 * ky}" width="7300" height="3000" fill="${ground}"/><image href="${Crayon.art('곳' + kind, 1300, 672, art)}" width="1300" height="${672 * ky}" preserveAspectRatio="none"/>${kids}${names}</svg>`;
  }
  // 줄다리기: teams는 [청군, 백군], won은 이긴 팀(-1이면 비김)
  function tug(teams, { tall = 1, won = null } = {}) {
    const ky = Math.max(1, Math.min(1.45, tall)), LEAN = 15;
    const kids = teams.flatMap((ps, t) => {
      const gap = Math.min(112, 440 / Math.max(1, ps.length - 1)), k = Math.max(.62, Math.min(1.3, gap / 50));
      return ps.map((p, i) => {
        const front = i % 2, dir = t ? -1 : 1, x = 650 - dir * (76 + 20 * k + i * gap), y = 440 * ky + (front ? 22 : -78) * k;
        const pose = won === null ? front ? 'pullF' : 'pullB' : won === t ? 'cheer' : won < 0 ? 'stand' : 'slide', lean = won === null ? LEAN : 0;
        // 몸을 모두 그린 다음 얼굴을 올려서, 어떤 손도 얼굴을 가리지 않아요
        const g = inner => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(dir * k).toFixed(3)} ${k.toFixed(3)}) rotate(${-lean} 0 116)"><g class="heave${won === t ? ' hop' : ''}" style="--i:${i}">${inner}</g></g>`;
        return { z: front, html: g(`<image href="${body(pose, t ? '#FFFFFF' : B, i % 4)}" x="${-100 * S}" y="${-70 * S}" width="${(won === null ? 240 : 200) * S}" height="${220 * S}"/>`), face: g(`<image href="${Crayon.cutout(p.draw)}" x="-62" y="-71" width="124" height="124" transform="scale(${dir} 1) rotate(${dir * lean * .6} 0 -9)"/>`) };
      });
    }).flatMap(o => [o, { z: o.z + 2, html: o.face }]).sort((a, b) => a.z - b.z).map(o => o.html).join('');
    const rope = Crayon.art('긴줄', 1000, 26, [L('#C08A4B', 18, 'M-20 13L1020 13'), L('#7A4A2B', 5, Array.from({ length: 41 }, (_, i) => `M${i * 25 - 6} 20L${i * 25 + 6} 6`).join(''))], 2);
    const knot = Crayon.art('매듭', 60, 110, [P(R, 'M14 6L48 4L44 34L54 100L33 84L10 104L18 34Z'), L('#A82A17', 5, 'M17 34L45 32')], 2);
    return `<svg class="place" viewBox="0 0 1300 ${640 * ky}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="운동장에서 줄다리기하는 친구들"><rect x="-3000" y="${400 * ky}" width="7300" height="3000" fill="#EBCB96"/><image href="${Crayon.art('곳운동장', 1300, 672, field)}" width="1300" height="${672 * ky}" preserveAspectRatio="none"/>
      <g id="rope">${[-1000, 0, 1000, 2000].map(x => `<image href="${rope}" x="${x - 350}" y="${440 * ky - 13}" width="1001" height="26"/>`).join('')}${kids}<image href="${knot}" x="620" y="${440 * ky - 26}" width="60" height="110"/></g></svg>`;
  }
  const near = (kind, i) => { const [x, y] = places[kind].spots[i]; return [x - 118, y - 92, 236, 236]; };
  return { draw, near, tug, name: kind => places[kind].name, size: kind => places[kind].spots.length };
})();
