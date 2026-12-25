import { build } from 'esbuild'
import fs from 'node:fs'
const read = (f) => fs.readFileSync(f, 'utf8')
const enc = (f) => fs.readFileSync('assets/' + f).toString('base64')
const js = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  legalComments: 'inline',
  target: 'es2021',
  charset: 'utf8',
})
const sounds = Object.fromEntries(
  fs
    .readdirSync('assets')
    .filter((f) => f.endsWith('.mp3'))
    .map((f) => [f.slice(0, -4), 'data:audio/mpeg;base64,' + enc(f)]),
)
const html = read('src/template.html')
  .replace('/*STYLE*/', () => read('src/styles.css'))
  .replaceAll(/@asset\((.*?)\)/g, (_, s) => enc(s))
  .replace(
    '/*GAME*/',
    () =>
      'window.soundFiles=' +
      JSON.stringify(sounds) +
      ';window.raster="' +
      enc('render.wasm') +
      '";' +
      js.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script'),
  )
fs.mkdirSync('dist', { recursive: true })
console.log('Single file build', html.length)
const notices = read('NOTICES.txt').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
fs.writeFileSync(
  'dist/index.html',
  html.replace('</body>', () => '<template id="licenses"><pre>' + notices + '</pre></template></body>'),
)
