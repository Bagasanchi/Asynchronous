import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, readdir, stat } from 'node:fs/promises'

const out = 'release/playgama'

test('Playgama archive follows the Bridge required layout', async () => {
  const html = await readFile(out + '/index.html', 'utf8')
  const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'))
  // The Bridge SDK is the first script in <head>, loaded normally.
  const first = /<script[^>]*>/.exec(head)[0]
  assert.match(first, /playgama-bridge\.js/)
  assert.doesNotMatch(first, /async|defer|type="module"/)
  assert.match(html, /<title>Rift Tactics<\/title>/)

  const config = JSON.parse(await readFile(out + '/playgama-bridge-config.json', 'utf8'))
  assert.deepEqual(
    config.advertisement.interstitial.placements.map((p) => p.id),
    ['match_finished'],
  )
  assert.deepEqual(
    config.advertisement.rewarded.placements.map((p) => p.id),
    ['extra_gold'],
  )

  // Every local file the page names ships in the archive, with Latin-only names.
  for (const [, file] of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g))
    assert.ok((await stat(out + '/' + file)).size > 0, file)
  const js = (await readdir(out + '/assets')).find((f) => f.endsWith('.js'))
  const bundle = await readFile(out + '/assets/' + js, 'utf8')
  const audio = await readdir(out + '/audio')
  for (const file of [
    'music-prep', 'music-combat', 'move', 'buy', 'rank', 'sell', 'refresh',
    'start', 'hit', 'round-won', 'round-lost', 'victory', 'reward',
  ])
    assert.ok(audio.includes(file + '.mp3'), file)
  for (const file of [...audio, ...(await readdir(out + '/assets'))])
    assert.match(file, /^[A-Za-z0-9._-]+$/)

  // Saves only through Bridge storage; no external services; online play left out.
  assert.doesNotMatch(bundle, /localStorage|sessionStorage|indexedDB|document\.cookie/)
  assert.doesNotMatch(bundle, /google-analytics|googletagmanager|gtag\(/)
  assert.doesNotMatch(bundle, /\/api\//)
  assert.match(bundle, /game_ready/)
  assert.match(bundle, /showInterstitial/)
  assert.match(bundle, /showRewarded/)
  assert.match(bundle, /isAudioEnabled/)
  assert.match(bundle, /Watch ad: \+/)
})

test('Playgama zip has index.html at its root', () => {
  const tar = process.platform === 'win32' ? process.env.SystemRoot + '\\System32\\tar.exe' : 'unzip'
  const args = process.platform === 'win32' ? ['-tf', 'release/rift-tactics-playgama.zip'] : ['-Z1', 'release/rift-tactics-playgama.zip']
  const entries = execFileSync(tar, args, { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)
  assert.ok(entries.includes('index.html'))
  assert.ok(entries.includes('playgama-bridge-config.json'))
  assert.ok(entries.some((e) => /^audio\/music-prep\.mp3$/.test(e)))
})
