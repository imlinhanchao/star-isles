import { readFileSync as read, writeFileSync as write, readdirSync } from 'node:fs';
import * as esbuild from 'esbuild';
import subset from 'subset-font';
import { levels } from '../src/catalog.js';
import { makeBoard, solver } from '../src/engine.js';

const serve = process.argv.includes('--serve');
const utf = (file) => read(file, 'utf8');
const html = utf('index.html'),
  css = utf('style.css');
const files = readdirSync('assets').filter(
  (f) => /\.(webp|mp3)$/.test(f) && !['sky.webp', 'vertical.webp'].includes(f),
);
const mime = { mp3: 'audio/mpeg', webp: 'image/webp', woff2: 'font/woff2' };
const encode = (f) =>
  'data:' + mime[f.split('.').pop()] + ';base64,' + read('assets/' + f).toString('base64');
const options = (offline) => ({
  entryPoints: ['src/main.js'],
  format: 'iife',
  bundle: true,
  charset: 'utf8',
  target: 'es2022',
  define: {
    MEDIA: JSON.stringify(
      Object.fromEntries(files.map((f) => [f, offline ? encode(f) : 'assets/' + f])),
    ),
  },
  outfile: 'dist/game.js',
  write: !offline,
  minify: offline,
});
async function fonts() {
  const text =
    html +
    readdirSync('src', { recursive: true })
      .filter((x) => x.endsWith('.js'))
      .map((x) => utf('src/' + x))
      .join('') +
    '0123456789';
  for (const [name, face, weight] of [
    ['song', 'serif', 700],
    ['hei', 'sans', 500],
  ]) {
    const dir = 'node_modules/@fontsource/noto-' + face + '-sc/';
    const font = read(dir + 'files/noto-' + face + '-sc-chinese-simplified-' + weight + '-normal.woff2');
    write('assets/' + name + '.woff2', await subset(font, text, { targetFormat: 'woff2' }));
    write('assets/LICENSE-' + face + '.txt', read(dir + 'LICENSE'));
  }
}
await fonts();
if (serve) {
  const context = await esbuild.context(options(false));
  await context.watch();
  const { port } = await context.serve({ host: '127.0.0.1', port: 4173, servedir: '.' });
  console.log('http://127.0.0.1:' + port);
} else {
  for (const l of levels) {
    const b = makeBoard(l.rows);
    if (!Number.isFinite(solver(b)(b.initial).distance)) throw Error('无解关卡 ' + l.title);
  }
  await esbuild.build(options(false));
  const {
    outputFiles: [js],
  } = await esbuild.build(options(true));
  const licenses = ['serif', 'sans'].map((f) => utf('assets/LICENSE-' + f + '.txt')).join('\n');
  const packed = html
    .replace(/<script src="dist\/game.js"><\/script>/, () => '<script>' + js.text + '</script>')
    .replace(/<link rel="stylesheet" href="style.css"\s*\/?>/, () => '<style>' + css + '</style>')
    .replace(/assets\/([\w.-]+)/g, (_, file) => encode(file))
    .replace('</head>', () => '<!--\n' + licenses + '\n-->\n</head>');
  if (/dist\/game.js|href="style.css"/.test(packed)) throw Error('外部资源未内联');
  write('星屿.html', packed);
  console.log('Built ' + levels.length + ' levels, ' + Buffer.byteLength(packed) + ' bytes');
}
