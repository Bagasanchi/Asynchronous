import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CATCH_UP,
  HEROES,
  RULES,
  battleUnits,
  newArena,
  orderArena,
  simulate,
  synergies,
} from '../packages/shared/src/arena.mjs'

const squad = (...types) =>
  types.map((type, i) => ({ type, cell: i, rank: 1 }))
const ids = (s) => synergies(s).map((x) => x.id)

test('synergies activate from faction counts', () => {
  assert.deepEqual(ids(squad('bastion', 'briar')), [])
  assert.deepEqual(ids(squad('bastion', 'flint')), ['ironbound'])
  assert.deepEqual(ids(squad('vesper', 'orion')), ['astral'])
  assert.deepEqual(ids(squad('bastion', 'briar', 'vesper', 'cinder')), [
    'rift',
  ])
  assert.deepEqual(ids(squad('bastion', 'flint', 'briar', 'vesper', 'orion')), [
    'ironbound',
    'astral',
  ])
  assert.deepEqual(ids(squad('bastion', 'flint', 'briar', 'cinder', 'vesper')), [
    'ironbound',
    'rift',
  ])
})

test('synergy bonuses apply only under rules 2', () => {
  const s = [squad('bastion', 'flint'), squad('cinder')]
  assert.equal(battleUnits(s)[0].maxHp, HEROES.bastion.hp)
  assert.equal(
    battleUnits(s, 2)[0].maxHp,
    Math.round(HEROES.bastion.hp * 1.25),
  )
  const astral = battleUnits([squad('vesper', 'orion'), squad('cinder')], 2)
  assert.equal(astral[0].damage, Math.round(HEROES.vesper.attack * 1.2))
  const rift = battleUnits(
    [squad('bastion', 'briar', 'vesper', 'cinder'), squad('flint')],
    2,
  )
  assert.equal(rift[1].maxHp, Math.round(HEROES.briar.hp * 1.1))
  assert.equal(rift[1].damage, Math.round(HEROES.briar.attack * 1.1))
  assert.equal(rift[4].maxHp, HEROES.flint.hp)
})

test('matches saved before rules 2 replay unchanged', () => {
  const s = [
    squad('bastion', 'flint', 'briar'),
    squad('vesper', 'orion', 'cinder'),
  ]
  assert.deepEqual(simulate(s, 42, undefined), simulate(s, 42))
  assert.deepEqual(simulate(s, 42, 1), simulate(s, 42))
})

test('new matches use rules 2 and the round loser gets catch-up gold', () => {
  for (let seed = 1; seed < 40; seed++) {
    const state = newArena(seed)
    assert.equal(state.rules, RULES)
    for (const seat of [0, 1])
      orderArena(state, seat, { action: 'ready', round: 1, version: 0 })
    const { winner, rules } = state.last
    assert.equal(rules, 2)
    if (winner === null) continue
    const gold = state.players.map((p) => p.gold)
    assert.equal(gold[winner], 13)
    assert.equal(gold[1 - winner], 13 + CATCH_UP)
    return
  }
  assert.fail('no decisive opening round found')
})

test('matches saved before rules 2 keep the old gold', () => {
  const state = newArena(7)
  delete state.rules
  for (const seat of [0, 1])
    orderArena(state, seat, { action: 'ready', round: 1, version: 0 })
  assert.equal(state.last.rules, 1)
  assert.deepEqual(
    state.players.map((p) => p.gold),
    [13, 13],
  )
})
