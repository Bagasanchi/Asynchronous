// Playgama build: practice mode only, through the Playgama Bridge SDK.
// Order (Bridge required steps): initialize Bridge, load saves and sounds while reporting
// progress, render the arena, then send game_ready. Friend duels and accounts stay on the website.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { Arena } from './Arena'
import './playgama.css'

const bridge = window.bridge
const KEYS = ['practice', 'settings']
const SOUNDS = {
  move: 'move',
  buy: 'buy',
  rank: 'rank',
  sell: 'sell',
  refresh: 'refresh',
  start: 'start',
  hit: 'hit',
  roundWon: 'round-won',
  roundLost: 'round-lost',
  defeat: 'round-lost',
  victory: 'victory',
  reward: 'reward',
}
const VOLUME = { hit: 0.35, refresh: 0.6, move: 0.7 }

function parse(value) {
  if (typeof value !== 'string') return value ?? null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

// Recorded mp3 files only: music streams through <audio>, effects are decoded into Web Audio.
function createAudio(userMuted) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)()
  const master = ctx.createGain()
  master.connect(ctx.destination)
  const buffers = {}
  const music = {
    prep: Object.assign(new Audio('audio/music-prep.mp3'), { loop: true, volume: 0.32 }),
    combat: Object.assign(new Audio('audio/music-combat.mp3'), { loop: true, volume: 0.3 }),
  }
  const state = {
    user: userMuted,
    platform: !bridge.platform.isAudioEnabled,
    paused: false,
    ad: false,
    hidden: document.hidden,
    gesture: false,
    scene: 'prep',
  }
  const silent = () =>
    state.user || state.platform || state.paused || state.ad || state.hidden
  function update() {
    const quiet = silent() || !state.gesture
    for (const [name, track] of Object.entries(music)) {
      if (!quiet && name === state.scene) track.play().catch(() => {})
      else track.pause()
    }
    if (quiet) ctx.suspend().catch(() => {})
    else ctx.resume().catch(() => {})
  }
  async function load(progress) {
    const names = [...new Set(Object.values(SOUNDS))]
    let done = 0
    await Promise.all(
      names.map(async (name) => {
        try {
          const data = await (await fetch('audio/' + name + '.mp3')).arrayBuffer()
          buffers[name] = await ctx.decodeAudioData(data)
        } catch {
          // A sound that fails to load stays silent; the game goes on.
        }
        progress(++done / names.length)
      }),
    )
  }
  function play(event) {
    const name = SOUNDS[event]
    if (!name || !buffers[name] || silent() || ctx.state !== 'running') return
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    gain.gain.value = VOLUME[event] ?? 0.85
    source.buffer = buffers[name]
    source.connect(gain).connect(master)
    source.start()
  }
  const first = () => {
    state.gesture = true
    update()
  }
  window.addEventListener('pointerdown', first, { once: true, capture: true })
  window.addEventListener('keydown', first, { once: true, capture: true })
  document.addEventListener('visibilitychange', () => {
    state.hidden = document.hidden
    update()
  })
  return { state, update, load, play }
}

async function start() {
  // 1. The Bridge first: nothing of the game is loaded or drawn yet.
  await bridge.initialize()
  bridge.setGameLoadingProgress(5)

  // Localization: English is the only language, and the default and fallback.
  const supported = ['en']
  const language = supported.includes(bridge.platform.language)
    ? bridge.platform.language
    : 'en'
  document.documentElement.lang = language

  // 2. Saves, read in one call, then sounds.
  let saved = [null, null]
  try {
    saved = await bridge.storage.get(KEYS)
  } catch {}
  const practice = parse(saved?.[0])
  const settings = parse(saved?.[1]) || {}
  bridge.setGameLoadingProgress(20)

  const audio = createAudio(!!settings.muted)
  await audio.load((share) => bridge.setGameLoadingProgress(20 + Math.round(share * 70)))

  const EVENT = bridge.EVENT_NAME
  const ad = bridge.advertisement
  bridge.platform.on(EVENT.AUDIO_STATE_CHANGED, (enabled) => {
    audio.state.platform = !enabled
    audio.update()
  })
  bridge.platform.on(EVENT.PAUSE_STATE_CHANGED, (paused) => {
    audio.state.paused = !!paused
    audio.update()
  })
  ad.on(EVENT.INTERSTITIAL_STATE_CHANGED, (s) => {
    audio.state.ad = s === 'opened'
    audio.update()
  })
  let rewardDone = null
  ad.on(EVENT.REWARDED_STATE_CHANGED, (s) => {
    audio.state.ad = s === 'opened'
    audio.update()
    // The reward is granted only in the `rewarded` state; closed or failed grant nothing.
    if (s === 'rewarded') rewardDone?.(true)
    else if (s === 'closed' || s === 'failed') rewardDone?.(false)
  })
  if (ad.interstitialState === 'opened' || ad.rewardedState === 'opened') audio.state.ad = true
  audio.update()

  // Bridge storage writes only on meaningful changes; other edits are flushed when the page hides.
  let pending = null
  function write(state) {
    pending = null
    bridge.storage.set(['practice'], [JSON.stringify(state)]).catch(() => {})
  }
  const flush = () => pending && write(pending)
  document.addEventListener('visibilitychange', () => document.hidden && flush())
  window.addEventListener('pagehide', flush)

  let readySent = false
  const pg = {
    rewarded: ad.isRewardedSupported,
    isPaused: () => audio.state.paused || audio.state.ad,
    isMuted: () => audio.state.user,
    toggleMute() {
      audio.state.user = !audio.state.user
      audio.state.gesture = true
      audio.update()
      bridge.storage
        .set(['settings'], [JSON.stringify({ muted: audio.state.user })])
        .catch(() => {})
      return audio.state.user
    },
    sound: audio.play,
    scene(name) {
      audio.state.scene = name
      audio.update()
    },
    showRewarded() {
      if (!ad.isRewardedSupported) return Promise.resolve(false)
      return new Promise((resolve) => {
        rewardDone = (granted) => {
          rewardDone = null
          resolve(granted)
        }
        ad.showRewarded('extra_gold')
      })
    },
    matchEnded(won) {
      bridge.platform.sendMessage(won ? 'level_completed' : 'level_failed')
      // The Bridge decides how often interstitials may show; no timer of our own.
      if (ad.isInterstitialSupported) ad.showInterstitial('match_finished')
    },
    ready() {
      if (readySent) return
      readySent = true
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          bridge.setGameLoadingProgress(100)
          // 3. First playable frame is on screen.
          bridge.platform.sendMessage('game_ready')
        }),
      )
    },
  }
  const store = {
    initial: practice,
    save(state, important) {
      if (important) write(state)
      else pending = state
    },
  }
  createRoot(document.getElementById('root')).render(
    <Arena route="" store={store} pg={pg} />,
  )
}

if (!bridge) {
  document.getElementById('root').textContent =
    'Rift Tactics could not reach the Playgama platform. Reload the page to try again.'
} else start()
