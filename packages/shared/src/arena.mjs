export const COLS = 7
export const ROWS = 6
export const LIMIT = 5
export const TARGET = 3
// Rules 2 adds faction synergies and catch-up gold. Older saves keep rules 1.
export const RULES = 2
export const CATCH_UP = 2
export const SYNERGIES = [
  {
    id: 'ironbound',
    name: 'Ironbound Wall',
    need: 'Two Ironbound heroes',
    effect: 'Ironbound heroes gain 25% health.',
    active: (counts) => counts.Ironbound >= 2,
    hp: (h) => (h.faction === 'Ironbound' ? 0.25 : 0),
  },
  {
    id: 'astral',
    name: 'Astral Focus',
    need: 'Two Astral heroes',
    effect: 'Astral heroes deal 20% more damage.',
    active: (counts) => counts.Astral >= 2,
    damage: (h) => (h.faction === 'Astral' ? 0.2 : 0),
  },
  {
    id: 'rift',
    name: 'Rift Alliance',
    need: 'One hero from each of the four factions',
    effect: 'Every hero gains 10% health and damage.',
    active: (counts) =>
      ['Ironbound', 'Wildwood', 'Astral', 'Ember'].every((f) => counts[f]),
    hp: () => 0.1,
    damage: () => 0.1,
  },
]
export function synergies(squad) {
  const counts = {}
  for (const u of squad) {
    const f = HEROES[u.type]?.faction
    if (f) counts[f] = (counts[f] || 0) + 1
  }
  return SYNERGIES.filter((s) => s.active(counts))
}
export const HEROES = {
  bastion: {
    name: 'Bastion',
    role: 'Guardian',
    faction: 'Ironbound',
    cost: 2,
    hp: 185,
    attack: 19,
    range: 1,
    pace: 3,
    color: '#87b9e3',
  },
  briar: {
    name: 'Briar',
    role: 'Ranger',
    faction: 'Wildwood',
    cost: 2,
    hp: 94,
    attack: 19,
    range: 4,
    pace: 3,
    color: '#83d39a',
  },
  vesper: {
    name: 'Vesper',
    role: 'Arcanist',
    faction: 'Astral',
    cost: 3,
    hp: 89,
    attack: 35,
    range: 3,
    pace: 4,
    color: '#bb95ed',
  },
  cinder: {
    name: 'Cinder',
    role: 'Duelist',
    faction: 'Ember',
    cost: 2,
    hp: 121,
    attack: 17,
    range: 1,
    pace: 2,
    color: '#f79c73',
  },
  orion: {
    name: 'Orion',
    role: 'Lancer',
    faction: 'Astral',
    cost: 3,
    hp: 135,
    attack: 26,
    range: 2,
    pace: 3,
    color: '#77d9d2',
  },
  flint: {
    name: 'Flint',
    role: 'Sentinel',
    faction: 'Ironbound',
    cost: 3,
    hp: 164,
    attack: 23,
    range: 2,
    pace: 3,
    color: '#e6bd76',
  },
}
const types = Object.keys(HEROES)
const unit = (type, cell) => ({ type, cell, rank: 1 })
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function offers(seed) {
  const rng = random(seed)
  const pool = [...types]
  return Array.from(
    { length: 4 },
    () => pool.splice(Math.floor(rng() * pool.length), 1)[0],
  )
}
function commander(squad) {
  return {
    squad,
    gold: 8,
    wins: 0,
    shop: ['briar', 'cinder', 'vesper', 'bastion'],
    rolls: 0,
    ready: false,
    version: 0,
  }
}
export function newArena(seed = Math.floor(Math.random() * 0xffffffff)) {
  return {
    seed,
    rules: RULES,
    round: 1,
    winner: null,
    last: null,
    players: [
      commander([unit('bastion', 10), unit('briar', 15), unit('vesper', 19)]),
      commander([unit('flint', 10), unit('cinder', 8), unit('orion', 18)]),
    ],
  }
}
export function arenaView(state, seat) {
  const { players, seed, ...publicState } = state
  const { squad, wins, ready } = players[1 - seat]
  return { ...publicState, me: players[seat], rival: { squad, wins, ready } }
}
export function battleUnits(squads, rules = 1) {
  return squads.flatMap((squad, side) => {
    const active = rules >= 2 ? synergies(squad) : []
    return squad.map((u) => {
      const stats = HEROES[u.type]
      const cell = side === 0 ? u.cell + COLS * 3 : COLS * 3 - 1 - u.cell
      const scale = 1 + (u.rank - 1) * 0.42
      const bonus = (key) =>
        1 + active.reduce((sum, s) => sum + (s[key]?.(stats) || 0), 0)
      const hp = Math.round(stats.hp * scale * bonus('hp'))
      return {
        ...u,
        id: side + '-' + u.type,
        x: cell % COLS,
        z: Math.floor(cell / COLS),
        side,
        hp,
        maxHp: hp,
        damage: Math.round(stats.attack * scale * bonus('damage')),
        cooldown: 0,
      }
    })
  })
}
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z)
function stepToward(unit, target, units, range) {
  const occupied = new Set(
    units.filter((u) => u.hp > 0).map((u) => u.z * COLS + u.x),
  )
  const queue = [{ x: unit.x, z: unit.z, first: null }]
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i]
    if (cur.first && distance(cur, target) <= range) return cur.first
    for (const [dx, dz] of [
      [0, -1],
      [1, 0],
      [-1, 0],
      [0, 1],
    ]) {
      const x = cur.x + dx,
        z = cur.z + dz,
        key = z * COLS + x
      if (x < 0 || x >= COLS || z < 0 || z >= ROWS || occupied.has(key))
        continue
      occupied.add(key)
      queue.push({ x, z, first: cur.first || { x, z } })
    }
  }
  return null
}
export function simulate(squads, seed, rules = 1) {
  const units = battleUnits(squads, rules),
    rng = random(seed)
  const frames = []
  const record = (attacks) =>
    frames.push({ units: units.map((u) => ({ ...u })), attacks })
  record([])
  for (let tick = 1; tick <= 110; tick++) {
    const hits = [],
      order = units
        .filter((u) => u.hp > 0)
        .map((u) => ({ u, priority: rng() }))
        .sort((a, b) => a.priority - b.priority)
    for (const { u } of order) {
      const targets = units
        .filter((e) => e.side !== u.side && e.hp > 0)
        .sort((a, b) => distance(u, a) - distance(u, b))
      if (!targets.length) continue
      const stats = HEROES[u.type],
        target = targets[0]
      if (distance(u, target) > stats.range) {
        for (const enemy of targets) {
          const next = stepToward(u, enemy, units, stats.range)
          if (next) {
            Object.assign(u, next)
            break
          }
        }
      } else if (u.cooldown <= tick) {
        hits.push({
          from: u.id,
          to: target.id,
          damage: Math.round(u.damage * (0.9 + rng() * 0.2)),
        })
        u.cooldown = tick + stats.pace
      }
    }
    for (const hit of hits) {
      const victim = units.find((u) => u.id === hit.to)
      victim.hp = Math.max(0, victim.hp - hit.damage)
    }
    record(hits)
    if ([0, 1].some((s) => !units.some((u) => u.side === s && u.hp > 0))) break
  }
  const health = [0, 1].map((side) =>
    units.filter((u) => u.side === side).reduce((sum, u) => sum + u.hp, 0),
  )
  return {
    frames,
    winner: health[0] === health[1] ? null : Number(health[1] > health[0]),
  }
}
function reject(message) {
  throw Object.assign(new Error(message), { code: 400 })
}
function restock(state, seat) {
  const p = state.players[seat]
  p.shop = offers(
    state.seed +
      Math.imul(state.round, 124213) +
      Math.imul(++p.rolls, 713617) +
      seat,
  )
}
// Mutate only after an order has passed validation. Callers own the match transaction.
export function orderArena(state, seat, order) {
  const p = state.players[seat]
  if (p.ready || state.winner !== null) reject('This formation is locked.')
  if (order.round !== state.round || order.version !== p.version)
    throw Object.assign(new Error('Your formation changed. Try again.'), {
      code: 409,
    })
  if (order.action === 'buy') {
    const type = p.shop[order.slot],
      hero = HEROES[type]
    if (!Number.isInteger(order.slot) || !hero)
      reject('Choose an available recruit.')
    const existing = p.squad.find((u) => u.type === type)
    if (existing?.rank >= 3) reject('This hero is at maximum rank.')
    if (!existing && p.squad.length >= LIMIT) reject('Your formation is full.')
    if (p.gold < hero.cost) reject('You need more gold.')
    if (existing) existing.rank++
    else {
      const cell = [
        9,
        11,
        16,
        18,
        ...Array.from({ length: 21 }, (_, i) => i),
      ].find((c) => !p.squad.some((u) => u.cell === c))
      p.squad.push(unit(type, cell))
    }
    p.gold -= hero.cost
    p.shop[order.slot] = null
  } else if (order.action === 'move') {
    const hero = p.squad.find((u) => u.type === order.type)
    if (
      !hero ||
      !Number.isInteger(order.cell) ||
      order.cell < 0 ||
      order.cell >= COLS * 3
    )
      reject('Choose a tile on your half.')
    const other = p.squad.find((u) => u.cell === order.cell)
    if (other) other.cell = hero.cell
    hero.cell = order.cell
  } else if (order.action === 'refresh') {
    if (p.gold < 2) reject('Refreshing costs 2 gold.')
    p.gold -= 2
    restock(state, seat)
  } else if (order.action === 'sell') {
    const hero = p.squad.find((u) => u.type === order.type)
    if (!hero || p.squad.length === 1)
      reject('Keep at least one hero deployed.')
    p.gold += hero.rank
    p.squad = p.squad.filter((u) => u !== hero)
  } else if (order.action === 'ready') {
    p.ready = true
    if (state.players.every((c) => c.ready)) {
      const squads = state.players.map((c) => c.squad.map((u) => ({ ...u })))
      const seed = (state.seed + Math.imul(state.round, 19079)) >>> 0
      const rules = state.rules || 1
      const { winner } = simulate(squads, seed, rules)
      state.last = { round: state.round, squads, seed, winner, rules }
      if (winner !== null && ++state.players[winner].wins >= TARGET)
        state.winner = winner
      if (state.winner === null) {
        state.round++
        state.players.forEach((c, i) => {
          c.ready = false
          c.gold += 5
          if (rules >= 2 && winner === 1 - i) c.gold += CATCH_UP
          restock(state, i)
        })
      }
    }
  } else reject('Unknown arena order.')
  p.version++
}
export function prepareBot(state) {
  const p = state.players[1]
  const act = (order) =>
    orderArena(state, 1, { ...order, round: state.round, version: p.version })
  const budget = Math.min(p.gold, 2 + state.round)
  const startGold = p.gold
  for (const [slot, type] of p.shop.entries()) {
    if (!type || HEROES[type].cost > budget - (startGold - p.gold)) continue
    const rank = p.squad.find((u) => u.type === type)?.rank
    if (rank === 3 || (!rank && p.squad.length >= LIMIT)) continue
    act({ action: 'buy', slot })
  }
  act({ action: 'ready' })
}
