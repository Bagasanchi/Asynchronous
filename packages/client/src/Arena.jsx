import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Swords,
  Shield,
  Coins,
  Users,
  BookOpen,
  HelpCircle,
  X,
  Diamond,
  ChevronRight,
  Check,
  Flag,
  Crosshair,
  Wand2,
  Flame,
  Axe,
  RefreshCw,
  MousePointer2,
  Crown,
  Plus,
  Copy,
  Leaf,
  Mountain,
  Sparkles,
  ArrowLeft,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react'
import {
  HEROES,
  CATCH_UP,
  LIMIT,
  SYNERGIES,
  TARGET,
  arenaView,
  battleUnits,
  newArena,
  orderArena,
  prepareBot,
  simulate,
  synergies,
} from '../../shared/src/arena.mjs'
import { ArenaScene, Portrait } from './ArenaScene'
import './arena.css'

const SAVE = 'rift-tactics.practice.1'
const icons = {
  bastion: Shield,
  briar: Crosshair,
  vesper: Wand2,
  cinder: Flame,
  orion: Sparkles,
  flint: Axe,
}
const factions = {
  Ironbound: Shield,
  Wildwood: Leaf,
  Astral: Sparkles,
  Ember: Flame,
}
function readPractice() {
  try {
    const state = JSON.parse(localStorage.getItem(SAVE))
    if (
      state?.players?.length === 2 &&
      Number.isInteger(state.round) &&
      state.players.every(
        (p) => p.squad?.length && p.squad.every((u) => HEROES[u.type]),
      )
    )
      return state
  } catch {}
  return newArena()
}
function HeroIcon({ type, size = 16 }) {
  const Icon = icons[type]
  return <Icon size={size} />
}
function Modal({ title, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="rift-modal"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal-body">
        <div className="modal-title">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon-button" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function ShopCard({ type, onClick, rank, disabled }) {
  if (!type)
    return (
      <div className="sold-card">
        <Check size={28} />
        Recruited
      </div>
    )
  const h = HEROES[type],
    Faction = factions[h.faction]
  return (
    <button
      className={'shop-card tone-' + type}
      disabled={disabled}
      onClick={onClick}
      aria-label={
        (rank ? 'Upgrade ' : 'Recruit ') + h.name + ' for ' + h.cost + ' gold'
      }
      title={
        rank
          ? 'Upgrade ' + h.name + ' to rank ' + Math.min(3, rank + 1)
          : 'Recruit ' + h.name
      }
    >
      <div className="portrait-field">
        <span className="card-emblem">
          <Faction size={14} />
        </span>
        <span className="card-price">
          <Coins size={13} />
          {h.cost}
        </span>
        <Portrait type={type} />
      </div>
      <div className="card-meta">
        <div>
          <h3>{h.name}</h3>
          <span>
            <HeroIcon type={type} size={12} />
            {h.role}
          </span>
        </div>
        {rank ? (
          <span className="rank-action" aria-hidden="true">
            ↑
          </span>
        ) : (
          <Plus size={14} />
        )}
      </div>
    </button>
  )
}
export function Arena({ route, api }) {
  const id = /^#duel\/([a-f0-9-]{36})$/.exec(route)?.[1]
  const [practice, setPractice] = useState(readPractice),
    [match, setMatch] = useState(null)
  const [panel, setPanel] = useState(null),
    [session, setSession] = useState(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const [selected, setSelected] = useState(null),
    [busy, setBusy] = useState(false),
    [frame, setFrame] = useState(0)
  const [played, setPlayed] = useState(0),
    [retry, setRetry] = useState(0)
  const createId = useRef(null),
    orderLock = useRef(false)
  const seat = match?.seat ?? 0
  const b = useMemo(
    () => (id ? match?.board : arenaView(practice, 0)),
    [id, match, practice],
  )
  const last = b?.last
  const replay = useMemo(
    () => (last ? simulate(last.squads, last.seed, last.rules) : null),
    [last?.round, last?.seed, last?.rules],
  )
  const fighting = !!(last && replay && last.round > played)
  const waiting = !!id && match?.status === 'waiting'
  const locked =
    !b || waiting || b.me.ready || fighting || b.winner !== null || busy
  function accept(next) {
    setMatch((old) => (old && old.revision > next.revision ? old : next))
  }
  useEffect(() => {
    if (!id) return
    let active = true,
      pending = false,
      initialized = false
    async function poll() {
      if (pending) return
      pending = true
      try {
        if (!initialized) {
          await api('session')
          initialized = true
        }
        const next = await api('matches/' + id)
        if (active) {
          accept(next)
          setError('')
        }
      } catch (e) {
        if (active) setError(e.message)
      } finally {
        pending = false
      }
    }
    poll()
    const timer = setInterval(() => {
      if (!document.hidden) poll()
    }, 2000)
    window.addEventListener('focus', poll)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', poll)
    }
  }, [id, retry])
  useEffect(() => {
    if (!fighting) return
    setFrame(0)
    setSelected(null)
    let i = 0
    const timer = setInterval(() => {
      if (++i >= replay.frames.length) {
        setPlayed(last.round)
        clearInterval(timer)
      } else setFrame(i)
    }, 340)
    return () => clearInterval(timer)
  }, [fighting, last?.round, replay])
  const still = useMemo(() => {
    if (!b) return []
    return battleUnits(
      seat === 0 ? [b.me.squad, b.rival.squad] : [b.rival.squad, b.me.squad],
      b.rules,
    )
  }, [b, seat])
  const bonds = useMemo(
    () => (b?.rules >= 2 ? synergies(b.me.squad).map((s) => s.id) : null),
    [b],
  )
  function save(next) {
    setPractice(next)
    try {
      localStorage.setItem(SAVE, JSON.stringify(next))
    } catch {
      setNotice(
        'Browser storage is unavailable. Keep this tab open to finish the match.',
      )
    }
  }
  async function act(order) {
    if (locked || orderLock.current) return
    orderLock.current = true
    setBusy(true)
    setError('')
    setNotice('')
    const command = { ...order, round: b.round, version: b.me.version }
    try {
      if (id) accept(await api('matches/' + id + '/move', command))
      else {
        const next = structuredClone(practice)
        if (order.action === 'ready' && !next.players[1].ready)
          orderArena(next, 1, {
            action: 'ready',
            version: next.players[1].version,
            round: next.round,
          })
        orderArena(next, 0, command)
        if (order.action === 'ready' && next.winner === null) prepareBot(next)
        save(next)
      }
      if (order.action === 'sell' || order.action === 'move') setSelected(null)
    } catch (e) {
      setError(e.message)
      if (id) setRetry((n) => n + 1)
    } finally {
      orderLock.current = false
      setBusy(false)
    }
  }
  function choose(cell) {
    const hero = b.me.squad.find((u) => u.cell === cell)
    if (selected && hero?.type !== selected)
      act({ action: 'move', type: selected, cell })
    else setSelected(hero?.type === selected ? null : (hero?.type ?? null))
  }
  async function friends() {
    setPanel('friends')
    setError('')
    setNotice('')
    try {
      setSession(await api('session'))
    } catch (e) {
      setError(e.message)
    }
  }
  async function createDuel() {
    if (orderLock.current) return
    orderLock.current = true
    setBusy(true)
    setError('')
    try {
      await api('session')
      createId.current ??= crypto.randomUUID()
      const next = await api('matches', {
        mode: 'duel',
        requestId: createId.current,
      })
      location.hash = 'duel/' + next.id
    } catch (e) {
      setError(e.message)
    } finally {
      orderLock.current = false
      setBusy(false)
    }
  }
  const link = location.origin + location.pathname + '#challenge/' + id
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setNotice('Invitation copied.')
    } catch {
      setNotice('Select the invitation link and copy it.')
    }
  }
  function reset() {
    setPlayed(0)
    setFrame(0)
    setSelected(null)
    setError('')
    setNotice('')
    save(newArena())
    setPanel(null)
  }
  const activeFrame = fighting
    ? replay.frames[Math.min(frame, replay.frames.length - 1)]
    : null
  const round = fighting ? last.round : b?.round || 1
  const phase = fighting
    ? 'In combat'
    : waiting
      ? 'Awaiting opponent'
      : b?.winner != null
        ? 'Match complete'
        : b?.me.ready
          ? 'Formation locked'
          : 'Preparation'
  const outcome =
    last &&
    (last.winner === null
      ? 'Round drawn'
      : last.winner === seat
        ? 'Round won'
        : 'Round lost')
  const chosen = b?.me.squad.find((u) => u.type === selected)
  const alert = error || notice
  const inviteBox = (
    <div className="invite-box">
      <label htmlFor="duel-link">Private invitation link</label>
      <div>
        <input
          id="duel-link"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
        <button
          className="icon-button"
          onClick={copy}
          aria-label="Copy invitation"
        >
          <Copy size={16} />
        </button>
      </div>
    </div>
  )
  return (
    <div className="rift">
      <div className="rift-top">
        <nav aria-label="Main navigation" className="rift-nav">
          <a className="brand" href="#" aria-label="Rift Tactics home">
            <span className="brand-mark">
              <Swords size={24} />
            </span>
            RIFT <b>TACTICS</b>
          </a>
          <div className="nav-pages">
            <button
              className={!panel ? 'nav-active' : ''}
              onClick={() => setPanel(null)}
            >
              <Swords size={16} />
              Battlefield
            </button>
            <button
              className={panel === 'codex' ? 'nav-active' : ''}
              onClick={() => setPanel('codex')}
            >
              <BookOpen size={16} />
              Hero codex
            </button>
          </div>
          <div className="nav-extra">
            <button
              className="friend-btn"
              aria-label="Play a friend"
              onClick={friends}
            >
              <Users size={16} />
              <span>Play a friend</span>
            </button>
            <button
              className="icon-button"
              aria-label="How to play"
              onClick={() => setPanel('help')}
            >
              <HelpCircle size={19} />
            </button>
          </div>
        </nav>
      </div>
      <main className="rift-main">
        <div className="arena-heading">
          <div>
            <div className="eyebrow">
              <span className="dash" /> TACTICAL ARENA
            </div>
            <h1>Verdant Crossing</h1>
          </div>
          <div className="mode-chip">
            <span className="status-dot" />
            {id ? 'Private duel' : 'Practice match'}
          </div>
        </div>
        {alert && !panel && (
          <div className="rift-message" role={error ? 'alert' : 'status'}>
            {alert}
            <button
              aria-label="Dismiss message"
              onClick={() => {
                setError('')
                setNotice('')
              }}
            >
              <X size={14} />
            </button>
          </div>
        )}
        {!b ? (
          <div className="loading-box">
            Opening the arena… <a href="#">Return to practice</a>
          </div>
        ) : (
          <>
            <div className="battle-layout">
              <section className="field-panel" aria-label="Battlefield">
                <div className="field-top">
                  <span className="field-map">
                    <Mountain size={17} /> Battle board
                  </span>
                  <span>
                    <span className="round-mark" /> ROUND{' '}
                    {String(round).padStart(2, '0')}
                  </span>
                </div>
                <div className="scene-wrap">
                  <ArenaScene
                    units={activeFrame?.units || still}
                    previous={
                      activeFrame && frame > 0
                        ? replay.frames[frame - 1]?.units
                        : null
                    }
                    attacks={activeFrame?.attacks}
                    seat={seat}
                    selected={selected}
                    locked={locked}
                    frameKey={frame}
                    onCell={choose}
                  />
                  <div className="scene-phase">
                    <i />
                    {phase}
                  </div>
                </div>
                <div className="field-foot">
                  <span className="instruction">
                    <MousePointer2 size={16} />
                    {fighting
                      ? 'Squads are fighting automatically.'
                      : waiting
                        ? 'Share your link to bring in a rival.'
                        : b.winner !== null
                          ? b.winner === seat
                            ? 'Victory! You claimed the rift.'
                            : 'Defeat. Your rival claimed the rift.'
                          : b.me.ready
                            ? 'Waiting for your rival to lock in.'
                            : chosen
                              ? 'Choose a tile to move ' +
                                HEROES[selected].name +
                                '.'
                              : last
                                ? outcome + ' · Prepare your next formation.'
                                : 'Select a hero, then a tile to reposition.'}
                  </span>
                  {waiting ? (
                    <button
                      className="gold-btn"
                      onClick={() => setPanel('invite')}
                    >
                      <Users size={16} />
                      Invite rival
                    </button>
                  ) : fighting ? (
                    <button
                      className="subtle-btn"
                      onClick={() => setPlayed(last.round)}
                    >
                      Skip combat <ChevronRight size={14} />
                    </button>
                  ) : b.winner !== null ? (
                    <button className="gold-btn" onClick={id ? friends : reset}>
                      <RotateCcw size={15} />
                      New match
                    </button>
                  ) : (
                    <button
                      className="gold-btn"
                      disabled={locked}
                      onClick={() => act({ action: 'ready' })}
                    >
                      <Swords size={16} />
                      {b.me.ready ? 'Ready' : 'Start battle'}
                      <ChevronRight size={14} />
                    </button>
                  )}
                </div>
              </section>
              <aside className="battle-side">
                <section className="side-block">
                  <div className="section-label">
                    <Flag size={15} /> COMMANDERS
                  </div>
                  {[true, false].map((own) => {
                    const wins =
                      (own ? b.me : b.rival).wins -
                      (fighting && last.winner === (own ? seat : 1 - seat)
                        ? 1
                        : 0)
                    return (
                      <div
                        className={'commander ' + (own ? 'ally' : 'enemy')}
                        key={String(own)}
                      >
                        <div className="sigil">
                          {own ? <Shield size={22} /> : <Flame size={22} />}
                        </div>
                        <div className="commander-info">
                          <b>
                            {own
                              ? 'You'
                              : id
                                ? 'Rival commander'
                                : 'Ashen Warden'}
                          </b>
                          <span>
                            {own
                              ? 'Your squad'
                              : id
                                ? 'Player opponent'
                                : 'Practice opponent'}
                          </span>
                        </div>
                        <div className="score" title={wins + ' rounds won'}>
                          {wins}
                        </div>
                      </div>
                    )
                  })}
                  <p className="win-target">
                    <Crown size={13} /> First to {TARGET} round wins
                  </p>
                </section>
                <section className="side-block squad">
                  <div className="section-label">
                    <Users size={15} /> YOUR SQUAD{' '}
                    <b>
                      {b.me.squad.length} / {LIMIT}
                    </b>
                  </div>
                  <div className="squad-list">
                    {b.me.squad.map((u) => (
                      <button
                        key={u.type}
                        className={
                          'squad-hero tone-' +
                          u.type +
                          (selected === u.type ? ' chosen' : '')
                        }
                        disabled={locked}
                        onClick={() =>
                          setSelected(selected === u.type ? null : u.type)
                        }
                      >
                        <span className="squad-icon">
                          <HeroIcon type={u.type} />
                        </span>
                        <span>{HEROES[u.type].name}</span>
                        <span className="stars">{'★'.repeat(u.rank)}</span>
                      </button>
                    ))}
                  </div>
                  {chosen && !locked ? (
                    <div className="formation-edit">
                      <label>
                        Position
                        <select
                          value={chosen.cell}
                          onChange={(e) =>
                            act({
                              action: 'move',
                              type: selected,
                              cell: Number(e.target.value),
                            })
                          }
                        >
                          {Array.from({ length: 21 }, (_, i) => (
                            <option key={i} value={i}>
                              {'ABCDEFG'[i % 7]}
                              {1 + Math.floor(i / 7)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        className="text-btn"
                        disabled={b.me.squad.length < 2}
                        onClick={() => act({ action: 'sell', type: selected })}
                      >
                        Sell · {chosen.rank} gold
                      </button>
                    </div>
                  ) : (
                    <div className="squad-hint">
                      <Diamond size={11} /> Select a hero to manage
                    </div>
                  )}
                  {bonds && (
                    <ul className="synergy-list" aria-label="Faction synergies">
                      {SYNERGIES.map((s) => {
                        const on = bonds.includes(s.id)
                        return (
                          <li
                            key={s.id}
                            className={'synergy' + (on ? ' active' : '')}
                            title={s.need + '. ' + s.effect}
                          >
                            {on ? <Check size={12} /> : <Diamond size={10} />}
                            <span>
                              <b>{s.name}</b>
                              <small>{on ? s.effect : s.need}</small>
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              </aside>
            </div>
            {waiting && inviteBox}
            <section className="shop-section">
              <div className="shop-heading">
                <div className="shop-name">
                  <ShoppingBag size={20} />
                  <h2>Recruitment</h2>
                </div>
                <div className="shop-wallet">
                  <span className="gold-count">
                    <Coins size={17} />
                    {b.me.gold} <small>GOLD</small>
                  </span>
                  <button
                    className="refresh"
                    disabled={locked || b.me.gold < 2}
                    onClick={() => act({ action: 'refresh' })}
                  >
                    <RefreshCw size={14} />
                    Refresh{' '}
                    <span>
                      <Coins size={12} />2
                    </span>
                  </button>
                </div>
              </div>
              <div className="shop-grid">
                {b.me.shop.map((type, i) => {
                  const rank = b.me.squad.find((u) => u.type === type)?.rank
                  return (
                    <ShopCard
                      key={i}
                      type={type}
                      rank={rank}
                      disabled={
                        locked ||
                        rank === 3 ||
                        (type && b.me.gold < HEROES[type].cost) ||
                        (!rank && b.me.squad.length === LIMIT)
                      }
                      onClick={() => act({ action: 'buy', slot: i })}
                    />
                  )
                })}
              </div>
              <div className="shop-note">
                <Diamond size={11} /> Recruit a new hero or buy a duplicate to
                increase its rank.
              </div>
            </section>
          </>
        )}
      </main>
      {panel && (
        <Modal
          title={
            {
              help: 'How to play',
              codex: 'Hero codex',
              friends: 'Play a friend',
              invite: 'Invite your rival',
            }[panel]
          }
          close={() => {
            setPanel(null)
            setNotice('')
          }}
        >
          {panel === 'help' && (
            <>
              <ol className="guide">
                <li>
                  <b>Recruit your squad.</b> Spend gold in Recruitment.
                  Duplicates raise a hero’s rank, up to three stars.
                </li>
                <li>
                  <b>Set your formation.</b> Select a hero and a tile on your
                  half. Occupied tiles swap heroes. Guardians can protect your
                  ranged fighters.
                </li>
                <li>
                  <b>Start battle.</b> Heroes move and attack automatically.
                  Both commanders lock in before a private duel begins.
                </li>
                <li>
                  <b>Win three rounds.</b> Each new round brings five gold and
                  fresh recruits. The commander who lost the round gets{' '}
                  {CATCH_UP} extra gold. Remaining health breaks a combat
                  timeout.
                </li>
                <li>
                  <b>Build faction synergies.</b> Two Ironbound heroes gain
                  health, two Astral heroes hit harder, and one hero from every
                  faction strengthens the whole squad.
                </li>
              </ol>
              <a className="legacy-link" href="#cards">
                <ArrowLeft size={14} /> Open classic card tables and accounts
              </a>
            </>
          )}
          {panel === 'codex' && (
            <div className="codex-grid">
              {Object.entries(HEROES).map(([type, h]) => (
                <div key={type} className={'codex-entry tone-' + type}>
                  <div className="portrait-field">
                    <Portrait type={type} />
                  </div>
                  <div>
                    <h3>{h.name}</h3>
                    <p>
                      {h.faction} · {h.role}
                    </p>
                    <small>
                      {h.hp} HP · {h.attack} attack · {h.range} range
                    </small>
                  </div>
                </div>
              ))}
              <div className="codex-synergies">
                <h3>Faction synergies</h3>
                {SYNERGIES.map((s) => (
                  <p key={s.id}>
                    <b>{s.name}</b> · {s.need}. {s.effect}
                  </p>
                ))}
              </div>
            </div>
          )}
          {panel === 'friends' && (
            <>
              <p>
                Invite another commander to field their own squad. You can lock
                in at different times and return to the same match.
              </p>
              <button className="gold-btn" onClick={createDuel} disabled={busy}>
                <Plus size={16} />
                Create private duel
              </button>
              {session?.matches.some((m) => m.mode === 'duel') && (
                <div className="duel-list">
                  <h3>Your duels</h3>
                  {session.matches
                    .filter((m) => m.mode === 'duel')
                    .map((m) => (
                      <a
                        href={'#duel/' + m.id}
                        onClick={() => setPanel(null)}
                        key={m.id}
                      >
                        {m.status === 'waiting'
                          ? 'Open invitation'
                          : m.status === 'active'
                            ? 'Resume duel'
                            : 'Completed duel'}{' '}
                        <small>
                          {new Date(m.updated).toLocaleDateString()}
                        </small>
                        <ChevronRight size={14} />
                      </a>
                    ))}
                </div>
              )}
              {id && (
                <a href="#" className="legacy-link">
                  <ArrowLeft size={14} />
                  Return to practice
                </a>
              )}
            </>
          )}
          {panel === 'invite' && inviteBox}
          {alert && <p role={error ? 'alert' : 'status'}>{alert}</p>}
        </Modal>
      )}
    </div>
  )
}
export function Challenge({ id, api }) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  async function join() {
    setBusy(true)
    setError('')
    try {
      await api('session')
      const m = await api('matches/' + id + '/join', {})
      location.hash = (m.mode === 'duel' ? 'duel/' : 'match/') + id
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <div className="rift join-screen">
      <div className="join-card">
        <Swords size={34} />
        <div className="eyebrow">PRIVATE DUEL</div>
        <h1>Enter the rift</h1>
        <p>
          A commander has challenged you at Verdant Crossing. Build a squad and
          win three rounds to take the match.
        </p>
        <button className="gold-btn" disabled={busy} onClick={join}>
          <Swords size={16} />
          Join duel
        </button>
        {error && <p role="alert">{error}</p>}
        <a className="legacy-link" href="#">
          Return to practice
        </a>
      </div>
    </div>
  )
}
