(() => {
  // <define:MEDIA>
  var define_MEDIA_default = { "fox.webp": "assets/fox.webp", "night.mp3": "assets/night.mp3", "portal.webp": "assets/portal.webp", "star.mp3": "assets/star.mp3", "step.mp3": "assets/step.mp3", "tap.mp3": "assets/tap.mp3", "tile.webp": "assets/tile.webp", "warp.mp3": "assets/warp.mp3", "win.mp3": "assets/win.mp3" };

  // src/guides.js
  var rules = [
    ["o", "Ⅱ", "#7bffe2", "<b>回声石</b>可以踏上两次，第一次离开后变成普通石板。"],
    ["pq", "◎", "#d1a5ff", "<b>漩涡</b>会把你传到另一个同色漩涡，一对漩涡只能用一次。"],
    ["!", "☼", "#ffe5a4", "踩上<b>日月石</b>切换昼夜。白天走太阳桥，月夜走月亮桥。"],
    ["K", "⚿", "#faca6b", "先踩到<b>金钥匙</b>，才可踏上同一座岛的锁。"],
    ["23", "✦", "#fbd881", "<b>星桥</b>上的数字是你至少要持有的星数。过桥不消耗星星。"],
    ["^>v<", "➜", "#96ffe1", "<b>绿色风道</b>可从任意方向进入，离开时必须顺着箭头。"],
    ["x", "❄", "#9be6ff", "两块<b>雪花冰面</b>只能选一块，踩上后另一块立即碎裂。"],
    ["A", "①", "#ffd385", "<b>编号星</b>必须按 1、2、3 的顺序拾取。普通星没有顺序限制。"]
  ];
  function guideFor(level2) {
    const map = level2.rows.join("");
    return rules.filter(([keys]) => [...keys].some((k) => map.includes(k))).map(([, mark, color, text]) => '<i style="color:' + color + '">' + mark + "</i><p>" + text + "</p>").join("");
  }
  var lessons = [
    "离开后石板会<b>坠落</b>，别忘了给自己留条路",
    "刻有 <b>Ⅱ</b> 的回声石可以踏上<b>两次</b>",
    "踏入<b>漩涡</b>，会立刻移到另一个同色漩涡",
    "踏上<b>日月石</b>切换昼夜，只有亮起的桥能走",
    "先拿到<b>金钥匙</b>，才能通过锁住的石板",
    "踏上<b>回声石</b>取钥匙，记得留一条回路",
    "<b>星桥</b>上的数字表示通行所需的星星数量",
    "算好星星数量，再借<b>漩涡</b>越过天井",
    "踏上<b>绿色风道</b>后，下一步只能顺着箭头",
    "看清<b>风向</b>，安排好第二次经过回声石的时机",
    "两块<b>雪花冰面</b>只能选一块，另一块会碎裂",
    "先想好从哪块冰面离开，再进入<b>漩涡</b>",
    "按 <b>1 → 2 → 3</b> 收集编号星，普通星不限顺序",
    "<b>编号星</b>有先后，沿途别漏掉普通星星",
    "拿到<b>金钥匙</b>，还要让日月桥在对的时刻亮起",
    "先找到下一颗<b>编号星</b>，再选择传送的时机",
    "<b>冰面</b>只能留一块，<b>风道</b>只能朝一个方向离开",
    "切换<b>昼夜</b>之前，想好要保留哪块冰面",
    "沿风向预演下一步，按顺序收集<b>编号星</b>",
    "记得先收集<b>编号星 1</b>，再去找 2 和 3"
  ];
  function blockedMessage(tile) {
    if (tile.type === "L") return "先找到金钥匙，就能打开这把锁";
    if ("23".includes(tile.type)) return "至少收集 " + tile.type + " 颗星才能上桥";
    if ("BC".includes(tile.type)) return "编号星要按 1、2、3 的顺序收集";
    return "这座桥正在沉睡，踏上日月石唤醒它";
  }

  // src/engine.js
  var winds = "^>v<";
  var isStar = (k) => "*ABC".includes(k);
  function validate(rows) {
    const text = rows.join("");
    const count = (k) => text.split(k).length - 1;
    if (!rows.length || rows.some((r) => r.length !== rows[0].length) || [...text].some((k) => !"#.SG*opq!+-KL23^>v<xABC".includes(k)))
      throw Error("Invalid map");
    if (count("S") !== 1 || count("G") !== 1 || ![...text].some(isStar)) throw Error("Missing objective");
    for (const k of "pqx") if (![0, 2].includes(count(k))) throw Error("Invalid pair " + k);
    if (count("K") !== count("L") || count("K") > 1) throw Error("Invalid key");
    if (count("A") !== count("B") || count("B") !== count("C") || count("A") > 1)
      throw Error("Invalid star sequence");
  }
  var directions = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ];
  function makeBoard(rows) {
    validate(rows);
    const tiles = [], grid = [], stars = [];
    let start2, exit;
    rows.forEach((row, y) => {
      grid[y] = [];
      [...row].forEach((type, x) => {
        if (type === "#") return;
        const id = tiles.length;
        if (type === "S") start2 = id;
        if (type === "G") exit = id;
        if (isStar(type)) stars.push(id);
        tiles.push({ id, type, x, y, u: x - y, v: x + y, bit: 2 ** id });
        grid[y][x] = id;
      });
    });
    if (tiles.length > 30) throw new Error("The board mask supports up to 30 tiles");
    let double = 0;
    for (const t of tiles) {
      t.neighbors = directions.map(([dx, dy]) => grid[t.y + dy]?.[t.x + dx] ?? -1);
      t.wind = winds.indexOf(t.type);
      if (t.wind >= 0 && t.neighbors[t.wind] === -1) throw Error("Wind points outside board");
      if (t.type === "x") t.shatter = tiles.find((a) => a !== t && a.type === "x").bit;
      const need = { L: "K", B: "A", C: "B" }[t.type];
      if (need) t.required = tiles.find((a) => a.type === need).bit;
      if (t.type === "o") double |= t.bit;
      if ("pq".includes(t.type)) t.twin = tiles.find((a) => a !== t && a.type === t.type).id;
    }
    const initial = { pos: start2, broken: 0, double, moon: false, count: 0 };
    return { rows, tiles, start: start2, exit, stars, initial };
  }
  function asleep(t, s) {
    if (t.required && !(t.required & (s.broken | 2 ** s.pos))) return true;
    if ("23".includes(t.type) && s.count < Number(t.type)) return true;
    return t.type === "-" && !s.moon || t.type === "+" && s.moon;
  }
  function choices(b, s) {
    if (s.pos === b.exit) return [];
    const out = [];
    const from = b.tiles[s.pos];
    for (const id of from.neighbors) {
      if (from.wind >= 0 && id !== from.neighbors[from.wind]) continue;
      const t = b.tiles[id];
      if (!t || s.broken & t.bit || asleep(t, s)) continue;
      if (id === b.exit && s.count !== b.stars.length) continue;
      out.push(id);
    }
    return out;
  }
  function move(b, s, id) {
    const tile = b.tiles[id], bit = b.tiles[s.pos].bit;
    let broken = s.broken;
    if (!(s.double & bit)) broken |= bit;
    if (tile.shatter) broken |= tile.shatter;
    if (tile.twin != null) broken |= tile.bit;
    return {
      pos: tile.twin ?? id,
      broken,
      double: s.double & ~bit,
      moon: tile.type === "!" ? !s.moon : s.moon,
      count: s.count + (isStar(tile.type) ? 1 : 0)
    };
  }
  function solver(b) {
    const memo = /* @__PURE__ */ new Map();
    function search(s) {
      if (s.pos === b.exit) return { distance: 0, next: null };
      const key = s.broken * 64 + 2 * s.pos + +s.moon + ":" + s.double;
      let best = memo.get(key);
      if (best) return best;
      best = { distance: Infinity, next: null };
      for (const id of choices(b, s)) {
        const distance = 1 + search(move(b, s, id)).distance;
        if (distance < best.distance) best = { distance, next: id };
      }
      memo.set(key, best);
      return best;
    }
    return search;
  }
  function restore(board2, path2) {
    const trail2 = [board2.initial], route2 = [];
    for (const target of path2) {
      const state = trail2.at(-1);
      if (!choices(board2, state).includes(target) || target === board2.exit) break;
      trail2.push(move(board2, state, target));
      route2.push(target);
    }
    return { trail: trail2, route: route2 };
  }

  // src/content/chapters.js
  var chapters_default = [
    {
      name: "云海初行",
      maps: [
        ["星光初遇", "#..G/.*.*/..../S*.#"],
        ["风的岔路", "#.*G/.*../...#/S.*#"],
        ["环岛微光", "##.G#/**.../..#../S..*#"],
        ["雾里寻星", "#G..*/*..../.*#../.S..#"],
        ["云上迷径", "#G*##/#..*./..*../..#../#S.*#"],
        ["长夜之桥", "#...G/*.#.#/..*../....*/.S*##"]
      ]
    },
    {
      name: "月影回廊",
      maps: [
        ["回声石", "##.G/*#../o*.*/.S##"],
        ["折返之丘", "#G*.#/*..o./.##*./..S.#"],
        ["月下涟漪", "#oG./..#*/*..o/.S../#*.."],
        ["交错之弦", "##G.#/**#.o/...../*So../#.*##"],
        ["双生月", "#G#.o/*..../o.#../.S#.*/.**.#"],
        ["回声尽头", "##..*./.Go.../..*#.*/#S..##/#.oo*#"]
      ]
    },
    {
      name: "星海折叠",
      maps: [
        ["穿越星隙", "###*p/p#G.#/.S*.#/.*..#"],
        ["镜中之海", "#.G*./#*#../p...p/.*.S#"],
        ["遥远的岸", "##.pG/#.*#./*o.*./..pS./##.*#"],
        ["双重漩涡", "p*#Gq/#.*../*.#../.*.Sp/.q###"],
        ["千里一瞬", "p.*#G/....q/#.#q./.oS.*/**p.#"],
        ["星轨迷阵", "G#**.*/....q./#.#o*p/#p#.q*/oS..##"]
      ]
    },
    {
      name: "昼夜之境",
      maps: [
        ["日月轮转", "#..#G/*-.../!**##/#.+S#"],
        ["黄昏交界", "###*-/G!*../#*!../++..#/S.###"],
        ["月食之刻", "#G#.../..-+../S*o*!*/##..*#"],
        ["永夜之庭", "#!.+G/.o*#./*+!.*/.-.../##S.*"],
        ["破晓之前", ".*-G#p/.p*##!/.-...*/S.!.##/*.+.##"],
        ["群星归途", "##G+!p/#####./.*-*#o/!...##/p-*o.*/#*...S"]
      ]
    },
    {
      name: "琥珀钥匙",
      maps: [
        ["金色印记", "###G./####L/#.**./KS..#/..*##"],
        ["锁住的风", "*L./.*./.KG/S../..*"],
        ["悬庭访客", "##.../.K.L*/*..G#/.S.##/*.###"],
        ["失落密室", "*..o*/.L.G#/K.*.#/*S..#/..###"],
        ["临崖取钥", "*L.*#/.GKo*/..*.#/S.###/*..##"],
        ["金锁之城", "*p..../.K*##*/.*o*GL/##S.##/#p.###"]
      ]
    },
    {
      name: "回音宝库",
      maps: [
        ["折返取钥", "###G./#..../.*KL*/.S###/.o*##"],
        ["双重门扉", "L..*./.#..G/K##o./.S.*#/**###"],
        ["涌泉之眼", "###..L/##.GK*/*S...p/p###.*/###*o."],
        ["重回长廊", ".G.*L./*Ko..o/.S*##*"],
        ["月下秘藏", "p..##/*K#G#/.SLo*/..p##/*..##/.**##"],
        ["千金一诺", "#.G*/-o*L/..#K/..+./!!*#/S**#"]
      ]
    },
    {
      name: "群星阶梯",
      maps: [
        ["二星之约", "*..G./2S..*/...*."],
        ["雾中石阶", "####G./####*./#.*##./S.*.#2/..*..."],
        ["三星之约", "#####G/..###./*..##3/....#./.S**.*"],
        ["星砂小径", "#*.G./*o.2*/#...#/#S.##/..*##"],
        ["锁上星辉", "#..#/#.L*/#G../*..*/3.*K/.*S."],
        ["群星长阶", "p..*../.##.p*/.S..G#/*.K*L#/3*#.##"]
      ]
    },
    {
      name: "折光天井",
      maps: [
        ["井底星河", ".*.2*/*G#../..#.p/...##/S.p##"],
        ["光的折线", "..pG../.*3#../..*#p*/.S####/*.####"],
        ["双环相扣", "*....G/2...p*/*..###/S.p###/.o*###"],
        ["逐影回旋", "#*q###/**.##G/...#q3/..#.p./.p..../S.#.*#"],
        ["拾级而上", "#####G/#*...3/.L.*.*/p*S..#/..Kp*."],
        ["天井尽头", "#G.*/.*.p/#3.*/*o.L/p.../K.S*"]
      ]
    },
    {
      name: "风向之森",
      maps: [
        ["顺风而行", "..*/G../.../*<./S.*"],
        ["转角树屋", "..*>./..#G./S*#^*/...../###.*"],
        ["风铃路口", "*.####/..##.G/.S...*/.>.*##/.^.*##"],
        ["远帆归处", "*..G/..*#/...*/.S2./*<.^"],
        ["借风取钥", "*.>.LG/..K*../.S*#.#/>*.*.#"],
        ["林间逆旅", "#L*#.*/*o..*./#.G.>./#*K^##/#S.###"]
      ]
    },
    {
      name: "风暴走廊",
      maps: [
        ["回旋气流", ".>*.o*/.##G.#/...###/.*S###/*..###"],
        ["向风而立", "#..*./*oG.*/#^#.v/#...*/#S..#"],
        ["乘风越隙", "#G.p../##*.<./>*#.../.p..**/.S####"],
        ["天际之舵", "G.<*/#.../K.#L/.v.*/..../*S*."],
        ["风眼寻星", "2p.*../.>.vG*/.*S.../.#.*p*"],
        ["暴风之心", "K.*p##/v#G.##/.*#*.p/..So>./.*...#/*L####"]
      ]
    },
    {
      name: "碎冰双岛",
      maps: [
        ["同心薄冰", ".x..../*.##xG/.*####/..S###/*.*###"],
        ["两岸之间", "#*...G/#..*##/#..x##/*S..##/x*.###"],
        ["蓝冰裂纹", ".*.*/.x../.#.2/..G./*.#x/S..*"],
        ["只选其一", "...##/..*G#/*S.o*/x..x./#*.##"],
        ["冰下宝箱", "*L../..**/.Kx*/S..G/..#./x.*."],
        ["冻海残星", "##G*p/##.../#*.*#/xo.p./*.S#x/...*."]
      ]
    },
    {
      name: "冬日迷宫",
      maps: [
        ["极夜微光", "##p..*/#..##./.*x..*/S..G.x/.*##.p"],
        ["破冰之路", "##.p#G/#.x.#./...##*/*.###./So*.#*/##xp.."],
        ["冰上风车", "..*x./.###G/..###/*.<x#/*S.<#/...*#"],
        ["霜河渡口", ".*###/.pG../..x.*/.##L*/.K.x#/*S.p#"],
        ["两极之门", ".*#xp./....#*/.2.<.x/#p**G#/#*.S##/#...##"],
        ["飞雪无痕", "..-.x./*.p.**/xLG.!#/p*...#/+*S.##/##.K##"]
      ]
    },
    {
      name: "星序之歌",
      maps: [
        ["第一乐句", "#G#B./#C.../#.#../S.#../....A"],
        ["颠倒音阶", "..A./*..G/...C/.B../.S.#"],
        ["藏起的音符", "#*oB/.G.A/..../..C./S..."],
        ["星光和弦", "#...*/#..Gp/#..#./#S.../pAB.C"],
        ["三拍舞曲", "K..##/..#.G/..BC#/..L*#/A..*#/#.S##"],
        ["终曲回响", "Ao*###/#...##/.*p..G/S.C.#p/....##/#B.###"]
      ]
    },
    {
      name: "流星织锦",
      maps: [
        ["银线穿梭", "*..#/.CG./...B/.A../.<.S"],
        ["光针引路", "A.#.C2/...*p./.S.GB./..####/..p###"],
        ["闪烁经纬", "#...B/#AG#./S..../..o../#.*^./###C."],
        ["云上织机", "p.C.../.AG.q./.Bp#*./.S..../##.q##"],
        ["逆光绣影", "##..G#/##C..p/#....3/.S.*#./*>Ap../####.B"],
        ["流星成网", "**..##/LK.^.p/.....#/.C#G##/Sp..##/A..B##"]
      ]
    },
    {
      name: "日蚀圣殿",
      maps: [
        ["正午密钥", "*.!.*-/...##K/..##GL/.S##*./+*####"],
        ["日影西斜", ".+*K#/...*./*S2-G/L.*##/.!.##"],
        ["破晓神谕", "*!K.G/..-../..#../S**L#/...+#/##*!#"],
        ["日轮天窗", "##..G/##-#./K..##/..!.#/.**+#/S*Lo*"],
        ["月光长廊", "#.p###/*.#G!L/-*S*p*/K...*#/..!.+."],
        ["全食时分", "##L*#/#.3.*/#G!*-/...+./#SK!./*o..*"]
      ]
    },
    {
      name: "双星潮汐",
      maps: [
        ["引潮星", "#p.*./#B.../..G#./S.p../A.C.."],
        ["双涡入海", "##G.../##q#pC/p#.#.#/q.B#A./#....*/#.S..."],
        ["潮来潮往", "A...../pCB..o/....#*/#S.G##/#.p.##"],
        ["沉没之岛", "##q.G#/##x.##/C...B#/p*#..#/Sx...p/A....q"],
        ["星潮相汇", "##.L.#/#.C#../*...*G/..q.##/.SB..p/.Ap.qK"],
        ["沧海回流", "..A..*/#q2.Gq/B...C./.p..#p/##S.##/#*o.##"]
      ]
    },
    {
      name: "冰风王座",
      maps: [
        ["雪原号角", "#.../#G*./*.K*/.x../Lv../x*S."],
        ["极光密道", "#*o../#x.*L/##.*./###GK/S...x/*>..."],
        ["穿冰之箭", "..*x.G/*...../p...xp/.S^*^*"],
        ["风中残钥", "##..*/#GL../#K..x/#^x2./*.S*./..*#."],
        ["霜封堡垒", "##*.##/##G.##/*p...#/..#x.p/S..K.*/*.>x*L"],
        ["雪冠加冕", "####.p/##.*../#.G#x./*o<p*./xKL.../#S..**"]
      ]
    },
    {
      name: "长夜天平",
      maps: [
        ["晨昏两端", "##.xG/##*../2..!+/.x-*./.*S*."],
        ["摇摆星盘", "..!./xG*./..*./x.../+-.*/!*S."],
        ["冰河落日", "x..+*!/*G...-/#.*..#/##..##/#xS.##/#*o!##"],
        ["称量月色", "##xp./*...!/.#G3./x#.../.p*-+/#S*.*"],
        ["长夜砝码", "##..G/L*x#./*!..+/-*#K!/S..../*x*.."],
        ["天地平分", "-!x.*L/!...#+/*#G.#*/.##p../*KS.x#/#p.*##"]
      ]
    },
    {
      name: "星轨交响",
      maps: [
        ["序曲再临", "##GC#/*.#B./o<##./....A/.S..#/....#"],
        ["四方奏鸣", "..p.</..G../...../.p.C*/.BSA."],
        ["逐星之舞", ">..K#/A..o*/..G../.LC../...##/SB.##"],
        ["星光变奏", ".o*./..G./...#/..^./B.3./ASC."],
        ["无限回旋", ".A<.*#/p#.C../..*.G./qB..#q/...###/#S.p##"],
        ["万籁俱静", "p....#/.G#Cp#/..*.o*/A..<.#/..K.##/.SLB##"]
      ]
    },
    {
      name: "星屿之心",
      maps: [
        ["拾梦之门", "####G#/###..p/##.L../.C.#.B/Kp.##./..*S.A"],
        ["星海余烬", "##.!##/##*.GL/#.*.-*/#x...K/x.S^##/*..+##"],
        ["晨星回廊", ".G####/.#...p/+p-..o/..B!#*/C.S.##/!.A.##"],
        ["最后的风", "#G..A/.#x../.L.p./S^B../.K..*/pC.x."],
        ["天穹彼岸", "#...p/#.G+K/..-*A/xS.!x/*oL.C/#p#B."],
        ["群星长明", "#xvK##/#p.AG#/....L#/.Bx+p./-.S.o*/!C*..#"]
      ]
    }
  ];

  // src/catalog.js
  var perChapter = 6;
  var levels = chapters_default.flatMap(
    ({ maps }, chapter) => maps.map(([title, map], slot) => ({
      title,
      chapter,
      slot,
      rows: map.split("/")
    }))
  );
  var starTotal = levels.reduce((n, l) => n + [...l.rows.join("")].filter(isStar).length, 0);
  function chapterName(i) {
    const n = i + 1, digits = "零一二三四五六七八九";
    const tens = n < 10 ? "" : (n < 20 ? "" : digits[Math.floor(n / 10)]) + "十";
    return "第" + tens + (digits[n % 10] === "零" ? "" : digits[n % 10]) + "章";
  }

  // src/storage.js
  var KEY = "star-isles.v1";
  function decode(raw, total) {
    const save2 = { level: 0, path: [], best: [], sound: true };
    try {
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.best) || !Array.isArray(data.path)) return save2;
      save2.sound = data.sound !== false;
      for (const steps of data.best.slice(0, total)) {
        if (!Number.isInteger(steps) || steps <= 0 || steps > 60) break;
        save2.best.push(steps);
      }
      if (Number.isInteger(data.level) && data.level >= 0 && data.level < total && data.level <= save2.best.length) {
        save2.level = data.level;
        save2.path = data.path.slice(0, 60);
      }
      if (total > 24 && save2.best.length === 24 && save2.level === 23 && !save2.path.length && !data.version)
        save2.level = 24;
    } catch {
    }
    return save2;
  }
  function readSave(total) {
    try {
      return decode(localStorage.getItem(KEY), total);
    } catch {
      return decode(null, total);
    }
  }
  function store(save2) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...save2, version: 2 }));
    } catch {
    }
  }

  // src/ui.js
  var $ = (sel) => document.querySelector(sel);
  var pad = (n) => String(n).padStart(2, "0");
  var icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
  function iconButton(btn, name, label) {
    btn.innerHTML = icon(name);
    btn.title = label;
    btn.setAttribute("aria-label", label);
  }

  // src/audio.js
  function setupAudio(save2, persist2) {
    const sounds = {};
    for (const [id, volume] of Object.entries({
      night: 0.32,
      step: 0.42,
      tap: 0.38,
      star: 0.52,
      win: 0.66,
      warp: 0.4
    })) {
      const a = new Audio(define_MEDIA_default[id + ".mp3"]);
      a.volume = volume;
      a.loop = id === "night";
      sounds[id] = a;
    }
    let active = false;
    function play2(key) {
      if (!save2.sound || document.hidden) return;
      const a = sounds[key];
      if (key === "night") {
        if (!a.paused) return;
      } else a.currentTime = 0;
      a.play().catch(() => {
      });
    }
    function activate(e) {
      if (e.target.closest?.("#audio")) return;
      active = true;
      play2("night");
    }
    window.addEventListener("pointerdown", activate);
    window.addEventListener("keydown", activate);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) Object.values(sounds).forEach((a) => a.pause());
      else if (active) play2("night");
    });
    function updateAudio() {
      iconButton($("#audio"), save2.sound ? "volume" : "mute", save2.sound ? "关闭声音" : "打开声音");
    }
    updateAudio();
    $("#audio").onclick = () => {
      save2.sound = !save2.sound;
      if (save2.sound) {
        active = true;
        play2("night");
        play2("tap");
      } else Object.values(sounds).forEach((a) => a.pause());
      updateAudio();
      persist2();
    };
    return play2;
  }

  // src/paint.js
  var TAU = 2 * Math.PI;
  var clamp = (n) => Math.max(0, Math.min(1, n));
  var mix = (a, b, p) => a + (b - a) * p;
  var ease = (p) => p * p * (3 - 2 * p);
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var pictures = {};
  for (const key of ["tile", "fox", "portal"]) {
    const image = new Image();
    image.src = define_MEDIA_default[key + ".webp"];
    pictures[key] = image;
  }
  function oval(c, x, y, w, h, fill, stroke, lw = 0.01) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, TAU);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = lw;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function glow(c, x, y, r, color, strength = 1) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    c.save();
    c.globalAlpha *= strength;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  function path(c, points, fill, stroke, lw = 0.01) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  function glint(c, x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + 0.1 * r, y - 0.12 * r, x + 0.81 * r, y);
    c.quadraticCurveTo(x + 0.1 * r, y + 0.12 * r, x, y + r);
    c.quadraticCurveTo(x - 0.1 * r, y + 0.12 * r, x - 0.81 * r, y);
    c.quadraticCurveTo(x - 0.1 * r, y - 0.12 * r, x, y - r);
    c.fill();
  }
  function fit(c, ratio) {
    const w = c.canvas.clientWidth, h = c.canvas.clientHeight;
    c.canvas.width = w * ratio;
    c.canvas.height = h * ratio;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.lineJoin = c.lineCap = "round";
    c.imageSmoothingQuality = "high";
    return [w, h];
  }
  var Atmosphere = class {
    constructor(el) {
      this.c = el.getContext("2d");
      this.dust = Array.from({ length: 155 }, () => ({
        x: Math.random(),
        y: Math.random(),
        phase: Math.random() * TAU,
        r: Math.random() ** 2,
        rate: Math.random() + 0.5
      }));
      this.resize();
    }
    resize() {
      [this.w, this.h] = fit(this.c, Math.min(devicePixelRatio, 2));
    }
    draw(t) {
      const { w, h, c } = this;
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i], firefly = d.y > 0.59;
        const phase = t * d.rate + d.phase, p = 0.52 + 0.48 * Math.cos(phase);
        const x = d.x * w + Math.cos(phase * 0.32) * (firefly ? 16 : 1);
        const y = d.y * h + Math.sin(phase * 0.52) * (firefly ? 17 : 1);
        const r = (0.75 + d.r * 1.45) * (0.55 + 0.45 * p);
        c.globalAlpha = p * 0.83;
        if (i % 8 === 0) glint(c, x, y, r * 3, "#fff6cf");
        else oval(c, x, y, r * 0.88, r * 0.88, firefly ? "#ffde81" : "#c8eaff");
        if (d.r > 0.5) glow(c, x, y, r * 5, firefly ? "#ffbc3d88" : "#8bcfff70");
      }
      const m = (t + 1) % 8;
      if (m < 1.65) {
        const x = w * (0.21 + 0.6 * Math.abs(Math.cos(Math.floor((t + 1) / 8) * 4))) - m * 192, y = 15 + m * 92;
        c.globalAlpha = Math.sin(m / 1.65 * Math.PI) * 0.92;
        const grad = c.createLinearGradient(x, y, x + 145, y - 69);
        grad.addColorStop(0, "#ffe697");
        grad.addColorStop(1, "#dbedff00");
        path(
          c,
          [
            [x, y],
            [x + 145, y - 69]
          ],
          null,
          grad,
          1.5
        );
        glow(c, x, y, 9, "#ffc872bb");
        glint(c, x, y, 3, "#fffbd2");
      }
      c.globalAlpha = 1;
    }
  };
  var IsoView = class {
    constructor(canvas2) {
      this.canvas = canvas2;
      this.c = canvas2.getContext("2d");
      this.sky = new Atmosphere(document.querySelector("#skyFX"));
      this.fx = [];
      this.hover = -1;
      this.hint = -1;
      this.resize();
      this.frame = this.frame.bind(this);
      requestAnimationFrame(this.frame);
    }
    resize() {
      [this.w, this.h] = fit(this.c, Math.min(2.5, Math.max(1.4, window.devicePixelRatio)));
      this.sky.resize();
      if (!this.board || !this.h) return;
      const { w, h, board: b } = this;
      this.pitch = 0.292 + 0.084 * clamp((h / w - 0.54) * 1.45);
      const ts = b.tiles, xs = ts.map((t) => t.u / 2), ys = ts.map((t) => t.v * this.pitch);
      const left = Math.min(...xs) - 0.5, right = Math.max(...xs) + 0.5;
      const top = Math.min(
        ...ts.map(
          (t, i) => ys[i] - (t.type === "G" ? 0.65 : t.type === "S" ? 0.56 : isStar(t.type) ? 0.41 : this.pitch)
        )
      );
      const bottom = Math.max(...ys) + this.pitch * 1.52;
      this.unit = Math.min(
        h * (h < 300 ? 0.91 : 0.84) / (bottom - top),
        w * (w < 930 ? 0.945 : Math.min(0.78, 0.65 + Math.max(0, h / w - 0.49))) / (right - left),
        w * 0.28
      );
      this.ox = (w - this.unit * (left + right)) / 2;
      this.oy = (h - this.unit * (top + bottom)) / 2;
      this.points = ts.map((t, i) => ({ x: xs[i], y: ys[i] }));
    }
    load(b, s) {
      this.board = b;
      this.order = [...b.tiles].sort((a, b2) => a.v - b2.v);
      this.face = b.tiles[b.exit].u < b.tiles[s.pos].u ? -1 : 1;
      this.fx = [];
      this.since = performance.now();
      this.sync(s);
      this.resize();
    }
    sync(s) {
      this.state = s;
      this.jump = null;
      this.petAt = 0;
      this.hover = this.hint = -1;
      this.cursor(false);
      this.valid = choices(this.board, s);
    }
    cursor(active) {
      this.canvas.style.cursor = active ? "pointer" : "default";
    }
    pick(x, y) {
      if (this.w !== this.canvas.clientWidth || this.h !== this.canvas.clientHeight) this.resize();
      const point = this.canvas.getBoundingClientRect();
      const sx = (x - point.left - this.ox) / this.unit;
      const sy = (y - point.top - this.oy) / this.unit;
      const s = this.state;
      const hero = this.points[s.pos];
      if (Math.abs(sx - hero.x) < 0.207 && sy > hero.y - 0.44 && sy < hero.y + 0.08) return s.pos;
      let best = -1, dist = 1.09;
      for (const t of this.order) {
        if (s.broken & t.bit || s.pos === t.id) continue;
        const p = this.points[t.id], dx = sx - p.x, dy = sy - p.y;
        let test = Math.abs(dx * 2) + Math.abs(dy / this.pitch);
        if (t.type === "G" && Math.abs(dx) < 0.24 && dy > -0.53 && dy < 0) test = Math.min(0.42, test);
        if (isStar(t.type) && Math.hypot(dx, dy + 0.19) < 0.15) test = Math.min(0.43, test);
        if (test < dist) {
          dist = test;
          best = t.id;
        }
      }
      return best;
    }
    burst(id, col = "#ffdc70", n = 24, delay = 0) {
      if (reduced.matches) return;
      for (let k = 0; k < n; k++) {
        const a = Math.random() * TAU, speed = 0.12 + Math.random() * 0.42;
        this.fx.push({
          id,
          col,
          at: performance.now() + delay,
          life: 420 + Math.random() * 440,
          dx: Math.cos(a) * speed,
          dy: Math.sin(a) * speed - 0.38,
          size: 9e-3 + Math.random() * 0.032
        });
      }
    }
    animate(old, s, target, back = false) {
      this.sync(s);
      const b = this.board, warp = b.tiles[target].twin != null;
      const dest = back ? s.pos : target;
      this.face = Math.sign(b.tiles[dest].u - b.tiles[old.pos].u) || this.face;
      const duration = reduced.matches ? 35 : warp ? 470 : back ? 190 : 245;
      this.jump = { old, target, warp, back, duration, start: performance.now() };
      if (warp) this.burst(dest, "#dab8ff", 30, duration * 0.4);
      if (!back && old.count < s.count) this.burst(s.pos, "#ffdf75", 32, duration * 0.63);
      if (b.tiles[s.pos].type === "!") this.burst(s.pos, "#ffede2", 24, duration * 0.7);
      return duration;
    }
    frame(now) {
      requestAnimationFrame(this.frame);
      if (!this.board || !this.unit || document.hidden) return;
      const slow = !!document.querySelector("dialog[open]");
      if (now - this.last < (slow ? 75 : reduced.matches ? 31 : 14)) return;
      this.last = now;
      const t = reduced.matches ? 0 : now / 1e3;
      if (now - (this.skyTime || 0) > 38 || !this.skyTime) {
        this.sky.draw(t);
        this.skyTime = now;
      }
      const { c, unit: w, state: s, board: b } = this;
      c.clearRect(0, 0, this.w, this.h);
      c.save();
      c.translate(this.ox, this.oy);
      c.scale(w, w);
      const j = this.jump, progress = j ? clamp((now - j.start) / j.duration) : 1;
      const intro = reduced.matches ? 1 : clamp((now - this.since) / 460);
      const drops = [], items = [];
      for (const tile of this.order) {
        const { id, bit } = tile, p = this.points[id], gone = !!(s.broken & bit);
        const wasGone = j && !!(j.old.broken & bit);
        if (gone && (!j || wasGone || progress >= 1)) continue;
        let fall = 0;
        if (gone) fall = clamp((progress - 0.18) / 0.82);
        if (!gone && wasGone) fall = 1 - progress;
        const arrival = ease(clamp(intro * 1.45 - 0.38 * (tile.v / 10)));
        const alpha = arrival * (1 - fall * fall), drop = fall * fall * 0.68 + (1 - arrival) * 0.26;
        const hover = this.hover === id && this.valid.includes(id);
        const entry = { tile, x: p.x, y: p.y + drop - (hover ? 0.02 : 0), alpha, fall };
        (fall > 0 ? drops : items).push(entry);
      }
      for (const v of [...drops, ...items]) {
        c.save();
        c.translate(v.x, v.y);
        c.globalAlpha = v.alpha;
        this.stone(v.tile, t, v.fall);
        c.restore();
      }
      for (const { tile, x: x2, y: y2, alpha } of items) {
        const { id, type } = tile;
        c.save();
        c.translate(x2, y2);
        c.globalAlpha = alpha;
        if (type === "G") this.portal(t, s.count === b.stars.length);
        if (isStar(type) && (id !== s.pos || j && !j.back && progress < 0.68))
          this.star(t, id, type, asleep(tile, s));
        if (this.hint === id) this.arrow(t, type);
        c.restore();
      }
      if (this.hint >= 0) {
        const p = this.points[s.pos], q = this.points[this.hint];
        c.save();
        c.setLineDash([0.028, 0.035]);
        c.lineDashOffset = -t * 0.13;
        path(
          c,
          [
            [p.x, p.y - 0.03],
            [q.x, q.y - 0.03]
          ],
          null,
          "#fff499",
          0.018
        );
        c.restore();
      }
      const hero = this.points[s.pos];
      let x = hero.x, y = hero.y, bounce = 0, show = 1;
      if (j) {
        const a = this.points[j.old.pos], m = this.points[j.target];
        let from = a, to = hero, u = progress;
        if (j.warp) {
          if (!j.back) {
            to = m;
            u = clamp(progress * 1.85);
            show = clamp(Math.abs(progress - 0.62) * 5);
            if (progress > 0.62) to = hero;
          } else {
            from = m;
            u = clamp((progress - 0.4) / 0.6);
            show = clamp(Math.abs(progress - 0.36) * 5);
            if (progress < 0.36) from = a;
          }
        }
        x = mix(from.x, to.x, ease(u));
        y = mix(from.y, to.y, ease(u));
        bounce = 4 * u * (1 - u) * 0.17;
        if (progress === 1) this.jump = null;
      }
      if (s.pos === b.exit && this.wonAt) show *= 1 - ease(clamp((now - this.wonAt) / 360));
      c.save();
      c.translate(x, y);
      c.globalAlpha = show * ease(intro);
      const pet = this.petAt ? clamp((now - this.petAt) / 1040) : 1;
      const hop = reduced.matches ? 0 : Math.max(0, Math.sin(Math.min(1, pet * 3) * Math.PI) * 0.088);
      this.fox(t, bounce + hop);
      if (pet < 1) {
        c.globalAlpha = 1 - ease(clamp((pet - 0.62) / 0.38));
        for (let i = -1; i <= 1; i++) {
          c.save();
          c.translate(i * (0.1 + pet * 0.06), -0.57 - (i === 0 ? 0.25 : 0.145) * pet);
          c.scale(i === 0 ? 0.064 : 0.042, i === 0 ? 0.064 : 0.042);
          c.fillStyle = i === 0 ? "#ff81a0" : "#ffb4c4";
          c.lineWidth = 0.13;
          c.strokeStyle = "#fff4ce";
          c.beginPath();
          c.moveTo(0, 0.86);
          c.bezierCurveTo(-1.86, -0.6, -0.54, -1.3, 0, -0.56);
          c.bezierCurveTo(0.54, -1.3, 1.86, -0.6, 0, 0.86);
          c.fill();
          c.stroke();
          c.restore();
        }
      }
      c.restore();
      this.fx = this.fx.filter((f) => now < f.at + f.life);
      for (const f of this.fx) {
        if (now < f.at) continue;
        const k = (now - f.at) / f.life, p = this.points[f.id], a = 1 - (1 - k) ** 2;
        const x2 = p.x + f.dx * a, y2 = p.y - 0.19 + f.dy * a + k * k * 0.52;
        c.globalAlpha = 1 - k;
        glint(c, x2, y2, f.size * (1 - k * 0.6), f.col);
      }
      c.restore();
    }
    mechanism(tile, sleeping, t) {
      const c = this.c, k = tile.type;
      c.save();
      if (tile.wind >= 0) {
        const right = tile.wind < 2;
        c.rotate(Math.atan2([-1, 1, 1, -1][tile.wind] * this.pitch, right ? 0.5 : -0.5));
        const marker = [
          [-0.155, -0.028],
          [0, -0.028],
          [0, -0.087],
          [0.152, 0],
          [0, 0.087],
          [0, 0.028],
          [-0.155, 0.028]
        ];
        path(c, marker, "#fffacc", "#165644", 0.016);
        path(
          c,
          [
            [0.088, -0.088],
            [0.221, 0],
            [0.088, 0.088]
          ],
          null,
          "#baffed",
          0.022
        );
      } else if (k === "x") {
        glow(c, 0, 0, 0.24, "#73e4ff");
        for (let i = 0; i < 6; i++) {
          c.rotate(TAU / 6);
          path(
            c,
            [
              [0, 0],
              [0, 0.144]
            ],
            null,
            "#f0fdff",
            0.021
          );
          path(
            c,
            [
              [-0.04, 0.11],
              [0, 0.071],
              [0.04, 0.11]
            ],
            null,
            "#fff",
            0.015
          );
        }
        for (const side of [-1, 1])
          path(
            c,
            [
              [side * 0.15, 0.04],
              [side * 0.22, -0.055],
              [side * 0.236, -0.02],
              [side * 0.326, -0.055]
            ],
            null,
            "#cdfaff",
            0.012
          );
      } else if (k === "K") {
        glow(c, 0, 0, 0.25, "#ffbf53");
        c.rotate(-0.49);
        oval(c, -0.093, 0, 0.073, 0.073, "#854025", "#fff094", 0.035);
        path(
          c,
          [
            [-0.018, 0],
            [0.156, 0],
            [0.156, 0.06]
          ],
          null,
          "#fff39f",
          0.039
        );
        path(
          c,
          [
            [0.087, 0],
            [0.087, 0.048]
          ],
          null,
          "#fff39f",
          0.027
        );
        glint(c, -0.14, -0.055, 0.042 + 0.014 * Math.sin(t * 3), "#fff");
      } else if (k === "L") {
        const x = sleeping ? 0 : 0.128;
        c.lineWidth = 0.033;
        c.strokeStyle = sleeping ? "#ffe2a2" : "#c2fff6";
        c.beginPath();
        c.arc(x, -0.043, 0.064, Math.PI, TAU);
        c.lineTo(x + 0.064, 0.012);
        c.stroke();
        path(
          c,
          [
            [x - 0.064, -0.043],
            [x - 0.064, 0.012]
          ],
          null,
          c.strokeStyle,
          0.033
        );
        c.beginPath();
        c.roundRect(-0.11, -0.023, 0.22, 0.144, 0.025);
        c.fillStyle = sleeping ? "#ffcb75" : "#acffee";
        c.fill();
        oval(c, 0, 0.029, 0.028, 0.028, "#4b3547");
        path(
          c,
          [
            [0, 0.03],
            [0, 0.077]
          ],
          null,
          "#4b3547",
          0.021
        );
      } else if ("23".includes(k)) {
        oval(
          c,
          0,
          0,
          0.189,
          0.131,
          sleeping ? "#151e42" : "#4e4028",
          sleeping ? "#a9c8f7" : "#ffec90",
          0.013
        );
        glint(c, -0.083, 0, 0.067, "#ffda70");
        c.scale(0.01, 0.01);
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = "bold 19px Arial";
        c.fillStyle = "#fff5c7";
        c.fillText(k, 4, 0.5);
      }
      c.restore();
    }
    stone(tile, t, fall) {
      const { c, state: s } = this, { type, id } = tile;
      const can = this.valid.includes(id), hot = can && id === this.hover, hint2 = id === this.hint;
      const sleeping = asleep(tile, s), strong = !!(s.double & tile.bit);
      const a = this.pitch, edge = 0.466, dy = a * 0.917;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 - id * 0.1);
      const diamond = [
        [0, -dy],
        [edge, 0],
        [0, dy],
        [-edge, 0],
        [0, -dy]
      ];
      c.save();
      if (sleeping) c.globalAlpha *= 0.38;
      if (!fall)
        path(
          c,
          [
            [0, -dy + 0.1],
            [0.476, 0.13],
            [0, dy + 0.16],
            [-0.476, 0.13]
          ],
          "#00112c88"
        );
      if (pictures.tile.complete) c.drawImage(pictures.tile, -0.486, -a * 0.976, 0.972, 2.43 * a);
      if (!fall) {
        let tint = tile.wind >= 0 ? "#108662ce" : type === "x" ? "#2999c2de" : type === "K" ? "#c77533ce" : type === "L" ? sleeping ? "#843b32" : "#2f937edd" : "23".includes(type) ? "#65408bcf" : type === "o" && strong ? "#06b49bc9" : type === "p" ? "#7129c7bb" : type === "q" ? "#d7388dc9" : type === "!" ? "#21499ee0" : type === "+" ? "#d78033d4" : type === "-" ? "#653abae8" : type === "G" ? "#30d3cc5e" : id === s.pos ? "#91edffa8" : can ? "#62f4f89e" : "#19427745";
        path(c, diamond, tint);
        if (can || hot || hint2 || id === s.pos) {
          c.save();
          c.shadowColor = hint2 ? "#ffbb28" : hot ? "#ffffff" : "#30edff";
          c.shadowBlur = (hot || hint2 ? 0.074 : 0.036) * this.unit;
          path(
            c,
            diamond,
            hint2 ? "#ffd95c91" : hot ? "#e6ffff69" : null,
            hint2 ? "#fff29b" : hot ? "#ffffff" : id === s.pos ? "#f7f5d3" : "#a7ffff",
            hint2 ? 0.027 : hot ? 0.021 : 0.013
          );
          c.restore();
        }
      }
      c.restore();
      if (fall) return;
      if (type === "o" && strong) {
        oval(c, 0, 0, 0.23, 0.116, "#005c7799", "#99ffea", 0.012);
        oval(c, 0, 0, 0.193, 0.092, null, "#a1f9e8", 7e-3);
        path(
          c,
          [
            [-0.054, -0.051],
            [-0.054, 0.05]
          ],
          null,
          "#e4fffc",
          0.032
        );
        path(
          c,
          [
            [0.054, -0.051],
            [0.054, 0.05]
          ],
          null,
          "#e4fffc",
          0.032
        );
      } else if (type === "p" || type === "q") this.vortex(t, type);
      else if (type === "+" || type === "-" || type === "!") this.phaseIcon(type, sleeping);
      else this.mechanism(tile, sleeping, t);
      if (!hint2 && can && (type === "." || type === "S" || type === "o" && !strong)) {
        const p = this.points[id], cur = this.points[s.pos];
        const angle = Math.atan2(p.y - cur.y, p.x - cur.x);
        c.save();
        c.rotate(angle);
        c.translate(0.01 + pulse * 0.013, 0);
        c.shadowBlur = this.unit * 0.032;
        c.shadowColor = "#005883";
        for (const i of [-0.06, 0.012])
          path(
            c,
            [
              [i, -0.067],
              [i + 0.059, 0],
              [i, 0.067]
            ],
            null,
            "#fffef4",
            0.027
          );
        c.restore();
      }
    }
    phaseIcon(k, off) {
      const c = this.c;
      c.save();
      if (off) c.globalAlpha *= 0.47;
      if (k === "!") {
        oval(c, 0, 0, 0.225, 0.139, "#11294ca3", "#c2eeff", 8e-3);
        c.translate(-0.084, 0);
        c.scale(0.78, 0.78);
      }
      if (k !== "-") {
        oval(c, 0, 0, 0.063, 0.063, "#ffef99", "#fff7b6");
        for (let i = 0; i < 8; i++) {
          c.rotate(TAU / 8);
          path(
            c,
            [
              [0, 0.088],
              [0, 0.128]
            ],
            null,
            "#fff1a3",
            0.019
          );
        }
      }
      if (k === "+") {
        c.restore();
        return;
      }
      if (k === "!") c.translate(0.222, 0);
      c.fillStyle = "#e9e6ff";
      c.beginPath();
      c.moveTo(0.026, -0.112);
      c.bezierCurveTo(-0.18, -0.117, -0.136, 0.169, 0.056, 0.094);
      c.lineTo(0.111, 0.041);
      c.bezierCurveTo(-0.012, 0.067, -0.05, -0.067, 0.026, -0.112);
      c.fill();
      c.restore();
    }
    vortex(t, type) {
      const c = this.c;
      const col = type === "p" ? "#ccacff" : "#ffafea";
      c.save();
      c.scale(1, 0.56);
      glow(c, 0, 0, 0.33, col, 0.98);
      oval(c, 0, 0, 0.201, 0.201, "#251048", "#ffefff", 0.012);
      c.rotate(t * 1.6);
      for (let k = 0; k < 3; k++) {
        c.rotate(TAU / 3);
        c.beginPath();
        c.moveTo(0.196, 0);
        c.quadraticCurveTo(0.08, -0.208, -0.025, 0.047);
        c.quadraticCurveTo(0.066, -0.12, 0.196, 0);
        c.fillStyle = col;
        c.fill();
      }
      c.restore();
    }
    star(t, id, type, blocked) {
      const c = this.c, f = t * 2.2 + id * 1.4;
      c.save();
      c.scale(1, 0.48);
      glow(c, 0, 0, 0.35, "#ffc34a", 0.92);
      oval(c, 0, 0, 0.152, 0.152, "#ffd85b3d", "#ffef88b8", 8e-3);
      oval(c, 0, 0, 0.111, 0.111, null, "#fffbe294", 5e-3);
      c.restore();
      c.save();
      c.translate(0, -0.19 + 0.017 * Math.sin(f));
      const opacity = c.globalAlpha;
      if (blocked) c.globalAlpha *= 0.44;
      glow(c, 0, 0, 0.33, "#ffbd29", 0.73);
      glow(c, 0, 0, 0.229, "#ffbf0e", 0.98);
      c.rotate(0.092 * Math.cos(f * 0.83));
      const coords = Array.from({ length: 10 }, (_, i) => {
        const a = i * TAU / 10, r = i % 2 ? 0.076 : 0.146;
        return [Math.sin(a) * r, -Math.cos(a) * r];
      });
      path(c, coords, "#ffc427", "#e58a29", 0.024);
      const faces = [
        "#fff68a",
        "#ffdb45",
        "#ffef85",
        "#ffaf21",
        "#ffd12d",
        "#ffed64",
        "#ffb31f",
        "#ffd636",
        "#ffef82",
        "#fffab4"
      ];
      coords.forEach((p, i) => path(c, [[0, -6e-3], p, coords[(i + 1) % 10]], faces[i]));
      path(c, [...coords, coords[0]], null, "#fff7b0", 0.012);
      glow(c, -0.036, -0.052, 0.089, "#fffed4", 0.84);
      glint(c, -0.065, -0.052, 0.034, "#fff");
      if (type !== "*") {
        c.save();
        c.globalAlpha = opacity;
        oval(c, 0, 0, 0.089, 0.089, blocked ? "#364a71" : "#9e4c18", "#fffbdc", 9e-3);
        c.scale(0.01, 0.01);
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = "bold 15px Arial";
        c.fillStyle = "#fff";
        c.fillText("ABC".indexOf(type) + 1, 0, 1);
        c.restore();
      }
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4 + id * 0.7 + t * 0.12, p = 0.5 + 0.5 * Math.cos(f * 1.6 + i * 2.1);
        glint(c, 0.192 * Math.cos(a), 0.158 * Math.sin(a), 6e-3 + 0.026 * p, "#fff7a4");
      }
      c.restore();
    }
    portal(t, open) {
      const c = this.c;
      c.save();
      c.scale(1, 0.32);
      glow(c, 0, 0.1, 0.37, "#002749", 0.97);
      c.restore();
      glow(c, 0, -0.226, 0.47, open ? "#43fff0" : "#95f4ff", open ? 0.84 : 0.34);
      if (pictures.portal.complete) c.drawImage(pictures.portal, -0.358, -0.59, 0.716, 0.716);
      c.save();
      c.globalCompositeOperation = "lighter";
      glow(c, 0, -0.031, 0.207, open ? "#fff9be" : "#68f6ef", open ? 0.81 : 0.37);
      if (open) glow(c, 0, -0.169, 0.244, "#50dfff", 0.72);
      c.restore();
      glint(c, 4e-3, -0.437, 0.044 + 0.032 * Math.sin(t * 2), "#fffdd5");
      for (let k = 1; k < 14; k++) {
        const p = (t * 0.28 + k * 0.381) % 1;
        const dx = 0.147 * Math.cos(k * 17.1 + t * 0.56);
        glint(
          c,
          dx,
          -0.03 - p * (open ? 0.66 : 0.27),
          (0.017 + Math.sin(k * 8) * 0.011) * Math.sin(p * Math.PI),
          "#ecfff5"
        );
      }
    }
    fox(t, jump) {
      const c = this.c;
      c.save();
      c.scale(this.face, 1);
      c.save();
      c.scale(1, 0.4);
      glow(c, 0.012, 0.07, 0.279, "#042051", 0.82 - jump);
      glow(c, 0.024, 0.09, 0.166, "#000d35", 0.58 - jump * 2.8);
      c.restore();
      glow(c, 8e-3, -0.17, 0.36, "#ffedba", 0.42);
      const size = this.w < 700 ? 0.65 : 0.595;
      if (pictures.fox.complete)
        c.drawImage(
          pictures.fox,
          -size * 0.53,
          -size * 0.849 - jump + 6e-3 * Math.sin(t * 2.65),
          size,
          size
        );
      glint(
        c,
        size * 0.19,
        -size * 0.512 - jump + 6e-3 * Math.sin(t * 2.65),
        0.012 + 0.011 * Math.sin(4 * t),
        "#fff5c4"
      );
      c.restore();
    }
    arrow(t, type) {
      const y = (type === "G" ? -0.63 : isStar(type) ? -0.39 : -0.18) + 0.022 * Math.sin(5 * t);
      const c = this.c;
      c.save();
      c.translate(0, y);
      glow(c, 0, 0, 0.205, "#ffd800");
      path(
        c,
        [
          [-0.096, -0.063],
          [0, 0.04],
          [0.096, -0.063],
          [0.058, -0.097],
          [0, -0.04],
          [-0.058, -0.097]
        ],
        "#ffe371",
        "#9d5200",
        0.01
      );
      c.restore();
    }
  };

  // src/main.js
  var view = new IsoView($("#world"));
  var modal = $("#dialog");
  var save = readSave(levels.length);
  var persist = () => store(save);
  var play = setupAudio(save, persist);
  if (!document.fullscreenEnabled) $("#fullscreen").hidden = true;
  $("#fullscreen").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify("此浏览器暂时无法进入全屏");
    }
  };
  document.addEventListener("fullscreenchange", () => {
    const on = !!document.fullscreenElement;
    iconButton($("#fullscreen"), on ? "shrink" : "expand", on ? "退出全屏" : "全屏");
  });
  var board;
  var level;
  var stage;
  var route;
  var trail;
  var solve;
  var optimal;
  var victory = false;
  var messageTimer;
  var checkpoint;
  var winscreen;
  var current = () => trail.at(-1);
  var unlocked = (i) => i === 0 || !!save.best[i - 1];
  function notify(text, ms = 2100) {
    clearTimeout(messageTimer);
    const el = $("#message");
    el.textContent = text;
    el.hidden = !text;
    if (text && ms) messageTimer = setTimeout(() => notify(""), ms);
  }
  function remember() {
    save.level = stage;
    save.path = [...route];
    persist();
  }
  function start(index, path2 = []) {
    if (!Number.isInteger(index) || !levels[index] || !unlocked(index)) index = 0;
    stage = index;
    level = levels[index];
    board = makeBoard(level.rows);
    solve = solver(board);
    optimal = solve(board.initial).distance;
    ({ trail, route } = restore(board, path2));
    victory = false;
    view.wonAt = 0;
    document.body.dataset.chapter = 1 + level.chapter;
    $("#stage").textContent = (level.chapter >= 4 ? chapters_default[level.chapter].name + " · " : "") + "第 " + pad(stage + 1) + " 关";
    const hues = [0, -17, 29, -6, 15, -24, 9, 33, -27, -12, -19, 6, 24, 39, 12, -18, -29, 26, -14, 16];
    $("#sky").style.filter = "hue-rotate(" + (hues[level.chapter] || 0) + "deg)";
    $("#levelName").textContent = level.title;
    $("#total").textContent = board.stars.length;
    $("#phase").hidden = !level.rows.join("").includes("!");
    view.load(board, current());
    notify("");
    updateHUD();
    remember();
    if (!reduced.matches)
      $("#info").animate(
        [
          { opacity: 0.1, transform: "translateY(-8px)" },
          { opacity: 1, transform: "none" }
        ],
        { duration: 320 }
      );
  }
  function guidance() {
    const moves = route.length;
    if (!moves && stage === 0) return "点击相邻石板，收集全部<b>星星</b>，抵达<b>星门</b>";
    if (current().count === board.stars.length) return "<b>星门已开启</b>，带小狐狸走进星门";
    if (board.tiles[current().pos].wind >= 0) return "在<b>风道</b>上只能顺着箭头离开";
    if (stage === 15) return "两种颜色的<b>漩涡</b>各成一对，只能用一次";
    if (level.chapter === 19 && level.slot === 1) return "选好冰面，别让<b>风道</b>打乱取钥匙的路线";
    if (level.slot < 2 && lessons[level.chapter]) return lessons[level.chapter];
    if (level.slot === 2 && level.chapter === 6) return "这次需要<b>三颗星</b>才能通过星桥";
    return "集齐<b>星星</b>，抵达<b>星门</b>  ·  最短 " + optimal + " 步";
  }
  function updateHUD() {
    $("#step").textContent = route.length;
    $("#count").textContent = current().count;
    $("#back").disabled = !route.length;
    $("#phase").classList.toggle("moon", current().moon);
    $("#phase").textContent = current().moon ? "月夜" : "白昼";
    $("#instruction span").innerHTML = victory ? "<b>星光集齐</b>，星门正在传送" : guidance();
    $("#instruction use").setAttribute("href", !route.length && stage === 0 ? "#click" : "#bulb");
    if (!victory && !view.valid.length) notify("没有可走的石板了，试试撤销或提示", 0);
  }
  function attempt(id) {
    if (victory || modal.open || id == null || id < 0) return;
    const before = current(), tile = board.tiles[id];
    if (id === before.pos) {
      if (!view.jump) {
        view.petAt = performance.now();
        play("star");
      }
      return;
    }
    if (!view.valid.includes(id)) {
      if (id === board.exit && before.count !== board.stars.length)
        notify("还差 " + (board.stars.length - before.count) + " 颗星星才能进入星门");
      else if (asleep(tile, before)) notify(blockedMessage(tile));
      else if (board.tiles[before.pos].wind >= 0) notify("只能顺着风道的箭头走");
      else if (before.broken & tile.bit) notify("石板已坠落，可以撤销上一步");
      else notify("每次只能踏上一块共边的石板");
      return;
    }
    notify("");
    const next = move(board, before, id);
    trail.push(next);
    route.push(id);
    const duration = view.animate(before, next, id);
    if (isStar(tile.type)) {
      play("star");
      if (!reduced.matches)
        $(".score").animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(1.24)", color: "#ffda72" },
            { transform: "scale(1)" }
          ],
          { duration: 370 }
        );
      if (next.count === board.stars.length) view.burst(board.exit, "#9affff", 35, 100);
    } else if (tile.type === "K") {
      play("star");
      view.burst(id, "#ffd377");
      notify("金锁已打开", 1350);
    } else if (tile.twin != null || tile.type === "!" || tile.type === "x") play("warp");
    else play("step");
    victory = next.pos === board.exit;
    updateHUD();
    if (victory) {
      checkpoint = save.best[stage];
      save.best[stage] = Math.min(checkpoint || Infinity, route.length);
      save.level = Math.min(stage + 1, levels.length - 1);
      save.path = [];
      persist();
      view.wonAt = performance.now() + duration;
      view.burst(board.exit, "#fff5a1", 75, duration);
      clearTimeout(winscreen);
      winscreen = setTimeout(
        () => {
          play("win");
          showWin();
        },
        reduced.matches ? 80 : 810
      );
    } else remember();
  }
  function undo() {
    if (victory || !route.length) return;
    notify("");
    const before = trail.pop(), id = route.pop();
    view.fx = [];
    view.animate(before, current(), id, true);
    const last = trail.at(-2);
    view.face = last ? Math.sign(board.tiles[route.at(-1)].u - board.tiles[last.pos].u) : board.tiles[board.exit].u < board.tiles[board.start].u ? -1 : 1;
    play("tap");
    updateHUD();
    remember();
  }
  function restart() {
    if (victory) return;
    play("tap");
    start(stage);
  }
  function hint() {
    if (victory) return;
    play("star");
    const tip = solve(current());
    if (tip.next !== null) {
      view.hint = tip.next;
      const dir = board.tiles[current().pos].neighbors.indexOf(tip.next);
      notify("向" + ["右上", "右下", "左下", "左上"][dir] + "走，最快还需 " + tip.distance + " 步", 2700);
    } else {
      let i = trail.length - 1;
      while (i > 0 && solve(trail[i]).next === null) i--;
      notify("这条路走不通了，撤销 " + (trail.length - 1 - i) + " 步后再试", 0);
    }
  }
  $("#back").onclick = undo;
  $("#reset").onclick = restart;
  $("#hint").onclick = hint;
  var canvas = $("#world");
  var touch;
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || victory) return;
    const id = view.pick(e.clientX, e.clientY);
    view.hover = view.valid.includes(id) ? id : -1;
    view.cursor(view.hover !== -1 || id === current().pos);
  });
  canvas.addEventListener("pointerleave", () => {
    view.hover = -1;
    view.cursor(false);
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || victory || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY, stone: view.pick(e.clientX, e.clientY) };
  });
  canvas.addEventListener("pointercancel", () => touch = null);
  canvas.addEventListener("pointerup", (e) => {
    if (!touch || touch.id !== e.pointerId) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (Math.hypot(dx, dy) > 24) {
      stepIn(dx >= 0 ? dy < 0 ? 0 : 1 : dy >= 0 ? 2 : 3);
    } else attempt(touch.stone);
    touch = null;
  });
  function stepIn(dir) {
    const id = board.tiles[current().pos].neighbors[dir];
    if (id >= 0) attempt(id);
    else notify("这个方向没有石板", 950);
  }
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (modal.open) {
      if (e.key === "Enter" && modal.dataset.type === "win" && document.activeElement !== $("#retry")) {
        e.preventDefault();
        $("#next").click();
      }
      return;
    }
    if (victory) return;
    const key = e.key.toLowerCase();
    const dir = ["arrowup", "arrowright", "arrowdown", "arrowleft", "w", "d", "s", "a"].indexOf(key);
    if (dir !== -1) {
      e.preventDefault();
      stepIn(dir % 4);
    } else if (key === "z" || key === "backspace") {
      e.preventDefault();
      undo();
    } else if (key === "h") hint();
    else if (key === "r") restart();
    else if (key === "?" || key === "f1") {
      e.preventDefault();
      showHelp();
    } else if (key === "escape" || key === "l") {
      e.preventDefault();
      showMap();
    }
  });
  new ResizeObserver(() => view.resize()).observe($("#field"));
  window.addEventListener("resize", () => view.resize());
  function popup(type, cap, title, body) {
    modal.dataset.type = type;
    const close = type === "win" || type === "ending" ? "" : '<button class="close" aria-label="返回游戏">' + icon("close") + "</button>";
    modal.innerHTML = close + '<div class="ornament">' + cap + '</div><h2 id="dialogTitle">' + title + "</h2>" + body;
    if (close) modal.querySelector(".close").onclick = () => modal.close();
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  modal.addEventListener("cancel", (e) => {
    if (victory) e.preventDefault();
  });
  modal.addEventListener("click", (e) => {
    const rect = modal.getBoundingClientRect();
    if (!victory && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) && e.target === modal)
      modal.close();
  });
  function showHelp() {
    if (victory) return;
    play("tap");
    popup(
      "help",
      "星屿手册",
      "玩法说明",
      '<div class="guide">' + icon("paw") + "<p>点击与小狐狸脚下<b>共边</b>的石板。离开后，石板就会坠落。</p>" + icon("star") + "<p>收集全部星星，走进星门。无需踩完所有石板。</p>" + guideFor(level) + '</div><div class="keys"><p>可沿斜向滑动，或使用方向键移动</p><p>W ↗　 D ↘　 S ↙　 A ↖</p><p>Z 撤销　 R 重来　 H 提示</p></div><button id="ok" class="primary full">继续冒险</button>'
    );
    $("#ok").onclick = () => modal.close();
  }
  function showMap(page = level.chapter) {
    if (victory) return;
    play("tap");
    const first = page * perChapter;
    const options = chapters_default.map(({ name }, i) => {
      const completed = save.best.slice(i * perChapter, (i + 1) * perChapter).length;
      return '<option value="' + i + '" ' + (page === i ? "selected" : "") + ">" + chapterName(i) + " · " + name + "　" + completed + "/" + perChapter + "</option>";
    }).join("");
    let html = '<div class="chapterNav"><button class="glass flip" id="prevChapter" aria-label="上一章" ' + (page ? "" : "disabled") + ">" + icon("right") + '</button><label class="picker"><span>' + chapterName(page) + " · " + chapters_default[page].name + "</span>" + icon("right") + '<select id="jumpChapter" aria-label="跳转章节">' + options + '</select></label><button class="glass" id="nextChapter" aria-label="下一章" ' + (page === chapters_default.length - 1 ? "disabled" : "") + ">" + icon("right") + '</button></div><div class="levelGrid">';
    for (let i = first; i < first + perChapter; i++) {
      const done = save.best[i], available = unlocked(i);
      const island = makeBoard(levels[i].rows);
      const medal = done && done === solver(island)(island.initial).distance;
      html += '<button data-index="' + i + '" class="levelCell ' + (stage === i ? "selected " : "") + (done ? "done" : "") + '" ' + (available ? "" : "disabled") + ">" + (done && medal ? icon("star") : "") + "<strong>" + pad(i + 1) + "</strong>" + (available ? "<small>" + levels[i].title + "</small>" : icon("lock")) + (done ? "<small>最佳 " + done + " 步</small>" : "") + "</button>";
    }
    html += '</div><p id="progress">已通关 ' + save.best.filter(Boolean).length + " / " + levels.length + "　 · 　金星代表最短路线</p>";
    if (save.best[levels.length - 1]) html += '<button class="gold" id="memory">重温星空</button>';
    popup("map", "星屿之旅", "选择关卡", html);
    $("#jumpChapter").onchange = (e) => showMap(Number(e.target.value));
    $("#prevChapter").onclick = () => showMap(page - 1);
    $("#nextChapter").onclick = () => showMap(page + 1);
    for (const el of modal.querySelectorAll("[data-index]"))
      el.onclick = () => {
        modal.close();
        const n = +el.dataset.index;
        if (n !== stage) start(n);
      };
    if ($("#memory")) $("#memory").onclick = showEnding;
  }
  $("#help").onclick = showHelp;
  $("#select").onclick = () => showMap();
  function showWin() {
    const last = stage === levels.length - 1;
    const perfect = route.length === optimal;
    const prologue = last ? "小狐狸停了下来，抬头望向星空。" : level.slot === perChapter - 1 ? "下一站 · " + chapters_default[level.chapter + 1].name : "";
    const msg = prologue || (perfect ? "一步不多，一步不少。" : checkpoint && route.length < checkpoint ? "这次，你找到了更短的路。" : "又一座星屿被点亮了。");
    popup(
      "win",
      "第 " + pad(stage + 1) + " 关  ·  " + level.title,
      perfect ? "完美通关" : "星光集齐",
      '<div class="winStars">' + board.stars.map((_, i) => '<svg style="animation-delay:' + i * 0.09 + 's"><use href="#star"/></svg>').join("") + "</div><p>" + msg + '</p><div class="record"><span>本次步数<strong>' + route.length + "</strong></span><span>个人最佳<strong>" + save.best[stage] + "</strong></span><span>最短路线<strong>" + optimal + '</strong></span></div><div class="modalButtons"><button class="glass secondary" id="retry">' + icon("restart") + '再玩一次</button><button class="primary" id="next" autofocus>' + (last ? "点亮星空" : level.slot === perChapter - 1 ? "开启新章" : "下一关") + icon("right") + "</button></div>"
    );
    $("#retry").onclick = () => {
      modal.close();
      start(stage);
    };
    $("#next").onclick = () => {
      play("tap");
      if (last) showEnding();
      else {
        modal.close();
        start(stage + 1);
      }
    };
  }
  function showEnding() {
    const points = [
      [31, 23],
      [78, 48],
      [119, 42],
      [163, 48],
      [209, 23],
      [193, 82],
      [210, 111],
      [163, 144],
      [120, 164],
      [75, 144],
      [30, 111],
      [46, 82],
      [78, 94],
      [161, 94],
      [120, 133],
      [120, 68],
      [120, 100],
      [57, 65],
      [182, 65]
    ];
    const lines = [
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0],
      [10, 12, 14, 13, 6],
      [11, 17, 1, 12],
      [5, 18, 3, 13],
      [2, 15, 16, 14, 8],
      [12, 15, 13]
    ];
    const drawing = '<svg viewBox="0 0 240 185" id="ending" aria-label="小狐狸星座"><g stroke="#ffdd94" stroke-width="1.1">' + lines.map((line) => '<path d="M' + line.map((i) => points[i].join(" ")).join("L") + '"/>').join("") + "</g>" + points.map(
      ([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + ([12, 13, 14].includes(i) ? 4 : 2.5) + '" fill="#fff6bc" stroke="none" style="animation-delay:' + i * 0.052 + 's"/>'
    ).join("") + "</svg>";
    const total = starTotal;
    popup(
      "ending",
      "终章 · 星屿",
      "原来，你是我的星座",
      drawing + "<p>穿过 " + levels.length + " 座浮岛，拾起 " + total + ' 颗星星。<br>小狐狸回到天上，替你守着这片夜空。</p><div class="modalButtons"><button class="glass secondary" id="toMap">回看关卡</button><button class="primary" id="again">再度启程</button></div>'
    );
    $("#again").onclick = () => {
      modal.close();
      start(0);
    };
    $("#toMap").onclick = () => {
      if (victory) start(stage);
      showMap();
    };
  }
  start(save.level, save.path);
})();
