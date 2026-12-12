// Builds the Playgama archive (practice mode only) into release/playgama and
// release/rift-tactics-playgama.zip. The Vercel build (scripts/build.mjs) does not include it.
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'

const src = 'packages/client/playgama'
const out = 'release/playgama'
const zip = 'release/rift-tactics-playgama.zip'
await rm(out, { recursive: true, force: true })
await rm(zip, { force: true })
await mkdir(out + '/audio', { recursive: true })
const client = await build({
  entryPoints: ['packages/client/src/playgama.jsx'],
  outdir: out,
  entryNames: 'assets/[name]-[hash]',
  bundle: true,
  minify: true,
  metafile: true,
  target: 'es2020',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const outputs = Object.keys(client.metafile.outputs)
// Relative paths: the archive may be served from any folder.
const asset = (ext) =>
  outputs.find((path) => path.endsWith(ext)).slice(out.length + 1)
const html = (await readFile(src + '/index.html', 'utf8'))
  .replace('/src/playgama.jsx', asset('.js'))
  .replace('</head>', '<link rel="stylesheet" href="' + asset('.css') + '"></head>')
await writeFile(out + '/index.html', html)
await cp(src + '/playgama-bridge-config.json', out + '/playgama-bridge-config.json')
for (const file of await readdir(src + '/audio'))
  if (file.endsWith('.mp3')) await cp(src + '/audio/' + file, out + '/audio/' + file)

// A zip with index.html at its root. bsdtar writes zip on Windows and macOS; elsewhere use zip.
const files = await readdir(out)
if (process.platform === 'win32')
  execFileSync(process.env.SystemRoot + '\\System32\\tar.exe', ['-a', '-cf', '../rift-tactics-playgama.zip', ...files], { cwd: out })
else execFileSync('zip', ['-qr', '../rift-tactics-playgama.zip', ...files], { cwd: out })
console.log('Playgama archive: ' + zip)
