import React, { useEffect, useMemo, useRef, useState } from 'react'
import { HEROES, COLS, ROWS } from '../../shared/src/arena.mjs'
import { mesh, models, paint, projectMesh } from './arena-models'

const W = 1000,
  H = 475
function project([x, y, z]) {
  const side = x * 0.992 + z * 0.126,
    depth = z * 0.992 - x * 0.126,
    scale = 89 / (1 - depth * 0.028)
  return [
    500 + side * scale,
    236 + (depth * 0.505 - y * 0.862) * scale,
    depth * 0.862 + y * 0.505,
  ]
}
const point = (x, y, z) => project([x, y, z])
function polygon(ctx, points, color, stroke) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
}
function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function landscape(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, '#182e42')
  grad.addColorStop(0.46, '#59817e')
  grad.addColorStop(0.78, '#27535b')
  grad.addColorStop(1, '#152b37')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)
  glow(ctx, 680, 57, 275, '#9ebc995c')
  let seed = 2519
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 90; i++) {
    const x = rand() * W,
      y = rand() * 158,
      r = rand() * 1.4
    ctx.fillStyle = 'rgba(218,241,218,' + (0.2 + rand() * 0.45) + ')'
    ctx.fillRect(x, y, r, r)
  }
  // Faceted ridges and distant treelines give the floating island a horizon.
  for (let layer = 0; layer < 4; layer++) {
    const colors = ['#526c79', '#456672', '#355764', '#264853']
    const base = 96 + layer * 39
    const peaks = []
    for (let x = -120; x < 1180; x += 48 + rand() * 70)
      peaks.push([x, base + rand() * 42 - 40 * Math.cos(x * 0.007 + layer)])
    polygon(ctx, [...peaks, [1180, H], [-120, H]], colors[layer])
    for (let k = 1; k < peaks.length - 1; k++) {
      const [x, y] = peaks[k]
      if (y < peaks[k + 1][1])
        polygon(
          ctx,
          [[x, y], peaks[k + 1], [x + 44, y + 77]],
          ['#5a7580', '#4b6f78', '#3b6169', '#2c4f5b'][layer],
        )
    }
    if (layer >= 2)
      for (let i = 1; i < peaks.length; i++) {
        const a = peaks[i - 1],
          b = peaks[i]
        for (let j = 0; j < 18; j++) {
          const t = j / 18,
            x = a[0] + (b[0] - a[0]) * t,
            y = a[1] + (b[1] - a[1]) * t,
            h = 4 + rand() * 15
          polygon(
            ctx,
            [
              [x - 4, y + 3],
              [x, y - h],
              [x + 4, y + 3],
            ],
            colors[layer],
          )
        }
      }
  }
  const fog = ctx.createLinearGradient(0, 210, 0, H)
  fog.addColorStop(0, '#47797700')
  fog.addColorStop(0.5, '#538a804f')
  fog.addColorStop(1, '#102c37')
  ctx.fillStyle = fog
  ctx.fillRect(0, 195, W, H)
  const scene = mesh()
  // Stone strata follow the irregular shoreline of the board.
  const rim = [
    [-4.32, -2.92],
    [-3.68, -3.64],
    [-1.8, -3.7],
    [0.6, -3.64],
    [3.68, -3.57],
    [4.24, -2.98],
    [4.18, -0.7],
    [4.3, 1.45],
    [4.13, 2.91],
    [3.54, 3.44],
    [1.61, 3.56],
    [-0.45, 3.49],
    [-2.62, 3.56],
    [-4.17, 3.09],
    [-4.32, 1.56],
    [-4.19, -0.42],
  ]
  const top = rim.map(([x, z]) => [x, -0.095, z])
  const mid = rim.map(([x, z]) => [
    x * (0.98 + rand() * 0.05),
    -0.35 - rand() * 0.24,
    z * (0.98 + rand() * 0.05),
  ])
  const base = rim.map(([x, z]) => [x * 0.91, -0.87 - rand() * 0.5, z * 0.91])
  const bottom = rim.map(([x, z]) => [
    x * 0.76,
    -1.42 - rand() * 0.46,
    z * 0.76,
  ])
  const grey = ['#344c51', '#536966', '#435860', '#657b70', '#475b5c']
  const stone = () => grey[Math.floor(rand() * grey.length)]
  rim.forEach((_, i) => {
    const j = (i + 1) % rim.length
    scene.face([top[i], top[j], mid[j], mid[i]], '#657859')
    scene.face([mid[i], mid[j], base[i]], stone())
    scene.face([mid[j], base[j], base[i]], stone())
    scene.face([base[i], base[j], bottom[j]], stone())
    scene.face([base[i], bottom[j], bottom[i]], stone())
    scene.face([top[i], top[j], [0, -0.094, 0]], i % 2 ? '#72866a' : '#657e65')
  })
  paint(ctx, projectMesh(scene.faces, project, 0, 0, 0))
  // Thin waterfalls break into spray as they fall away from the island.
  for (const [x, z, width] of [
    [-2.82, 3.5, 0.17],
    [-2.6, 3.53, 0.063],
    [3.96, 2.85, 0.1],
  ]) {
    const lip = point(x, -0.13, z),
      edge = point(x + width, -0.13, z),
      end = point(x, -2.1, z + 0.13)
    const fall = ctx.createLinearGradient(0, lip[1], 0, end[1])
    fall.addColorStop(0, '#b0ddcda8')
    fall.addColorStop(0.48, '#8dbfb9a3')
    fall.addColorStop(1, '#81b7b500')
    polygon(ctx, [lip, edge, [edge[0] + 3, end[1]], [lip[0] - 3, end[1]]], fall)
  }
  const tiles = []
  function slab(x1, z1, x2, z2, y, fill, line) {
    const pts = [
      [x1, y, z1],
      [x2, y, z1],
      [x2, y, z2],
      [x1, y, z2],
    ].map(project)
    polygon(ctx, pts, fill, line)
    return pts
  }
  slab(-3.65, -3.14, 3.65, 3.14, 0.005, '#354948')
  slab(-3.6, -3.1, 3.6, 3.1, 0.011, '#a2aa81')
  slab(-3.55, -3.055, 3.55, 3.055, 0.013, '#364d4e')
  const tileColors = [
    '#789587',
    '#8fa695',
    '#86a08e',
    '#98ac97',
    '#7d9b8b',
    '#8da795',
  ]
  for (let z = 0; z < ROWS; z++)
    for (let x = 0; x < COLS; x++) {
      const l = x - 3.5,
        t = z - 3,
        c =
          tileColors[
            (x + z) % 2 === 0 ? ((x + z) % 3) * 2 : ((x * z) % 3) * 2 + 1
          ]
      tiles.push(
        slab(l + 0.022, t + 0.024, l + 0.978, t + 0.976, 0.02, c, '#b3bf9f'),
      )
      const corner = (dx, dz) => point(l + dx, 0.026, t + dz)
      polygon(
        ctx,
        [
          corner(0.04, 0.04),
          corner(0.96, 0.04),
          corner(0.96, 0.24 + rand() * 0.42),
          corner(0.42, 0.22 + rand() * 0.19),
        ],
        '#e2edca12',
      )
      for (let i = 0; i < 19; i++) {
        const px = 0.05 + rand() * 0.9,
          pz = 0.05 + rand() * 0.9
        polygon(
          ctx,
          [
            corner(px, pz),
            corner(px + 0.005 + rand() * 0.03, pz),
            corner(px + 0.012, pz + 0.008),
          ],
          i % 3 ? '#435e602c' : '#edf4c947',
        )
      }
      const a = point(l + 0.08, 0.03, t + 0.08),
        b = point(l + 0.28, 0.03, t + 0.08)
      ctx.strokeStyle = '#dae3c355'
      ctx.beginPath()
      ctx.moveTo(a[0], a[1])
      ctx.lineTo(b[0], b[1])
      ctx.stroke()
      if (rand() > 0.6) {
        const p = point(l + 0.3, 0.03, t + 0.65)
        ctx.strokeStyle = '#526d6333'
        ctx.beginPath()
        ctx.moveTo(p[0], p[1])
        ctx.lineTo(p[0] + 8, p[1] - 2)
        ctx.lineTo(p[0] + 13, p[1] + 0.5)
        ctx.stroke()
      }
    }
  // Brass markers divide the two deployment zones.
  for (let x = -3.5; x <= 3.5; x++) {
    const d = 0.061
    polygon(
      ctx,
      [
        point(x - d, 0.035, 0),
        point(x, 0.035, -d),
        point(x + d, 0.035, 0),
        point(x, 0.035, d),
      ],
      '#d5c897',
    )
  }
  function pine(m, x, z, h) {
    m.rod([x, -0.15, z], [x, h * 0.63, z], 0.045, '#6b6554')
    for (let j = 0; j < 3; j++) {
      const r = h * (0.26 - j * 0.047)
      m.rings(
        x,
        h * (0.16 + j * 0.21),
        z,
        [
          [0, r * 0.72, r * 0.72],
          [0.045, r, r],
          [h * (0.47 - j * 0.045), 0.006, 0.006],
        ],
        ['#255b4e', '#37705b', '#528067'][j],
        7,
        j * 0.37,
      )
    }
  }
  const props = mesh()
  for (const [x, z, h] of [
    [-4, -2.37, 1.68],
    [-3.67, -3.1, 2.03],
    [-2.91, -3.46, 1.0],
    [3.26, -3.37, 1.25],
    [3.79, -2.98, 1.72],
    [4.0, -2.43, 1.22],
    [-4.02, 0.13, 0.83],
    [4.04, 1.46, 0.77],
    [-3.88, 2.66, 0.72],
  ])
    pine(props, x, z, h)
  for (let i = 0; i < 58; i++) {
    const x = (rand() > 0.5 ? 1 : -1) * (3.68 + rand() * 0.44),
      z = -3.08 + rand() * 6.13
    const r = 0.06 + rand() * 0.18
    props.gem(x, -0.01, z, r, r * (0.6 + rand()), r * 0.75, stone(), 5)
  }
  for (let i = 0; i < 66; i++) {
    const x = (rand() > 0.5 ? 1 : -1) * (3.62 + rand() * 0.44),
      z = -3 + rand() * 6.1,
      h = 0.07 + rand() * 0.14
    for (let j = 0; j < 3; j++)
      props.face(
        [
          [x - 0.024, -0.07, z],
          [x + 0.023, -0.07, z],
          [x + rand() * 0.11 - 0.06, h, z + rand() * 0.11],
        ],
        j % 2 ? '#a6b778' : '#70966c',
      )
    if (i % 5 === 0)
      props.gem(
        x,
        h * 0.66,
        z,
        0.038,
        0.034,
        0.036,
        i % 2 ? '#e8c982' : '#afa7c9',
        5,
      )
  }
  function crystal(x, z, h) {
    props.rings(
      x,
      -0.1,
      z,
      [
        [0, 0.28, 0.25],
        [0.14, 0.3, 0.27],
        [0.2, 0.22, 0.21],
      ],
      '#677776',
      6,
    )
    for (const [a, b, sz] of [
      [0, 0, 1],
      [-0.16, 0.06, 0.48],
      [0.14, 0.06, 0.62],
    ]) {
      props.rings(
        x + a,
        0.075,
        z + b,
        [
          [0, 0.055, 0.055],
          [0.16 * sz, 0.13 * sz, 0.12 * sz],
          [h * 0.76 * sz, 0.105 * sz, 0.1 * sz],
          [h * sz, 0.008, 0.008, 0.025],
        ],
        '#72e5d2',
        5,
      )
    }
  }
  crystal(-3.92, 1.74, 0.96)
  crystal(3.91, -1.2, 1.12)
  crystal(2.63, -3.35, 0.66)
  paint(ctx, projectMesh(props.faces, project, 0, 0, 0))
  for (const [x, z] of [
    [-3.92, 1.74],
    [3.91, -1.2],
  ]) {
    const p = point(x, 0.57, z)
    glow(ctx, p[0], p[1], 36, '#52f9d431')
  }
  return tiles
}
let scenery
function getScenery() {
  if (!scenery) {
    const canvas = document.createElement('canvas')
    canvas.width = W * 1.5
    canvas.height = H * 1.5
    const ctx = canvas.getContext('2d')
    ctx.scale(1.5, 1.5)
    scenery = { canvas, tiles: landscape(ctx) }
  }
  return scenery
}
function contains(points, x, y) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i],
      b = points[j]
    if (
      a[1] > y !== b[1] > y &&
      x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
    )
      inside = !inside
  }
  return inside
}
export function Portrait({ type }) {
  const ref = useRef(null)
  useEffect(() => {
    const ctx = ref.current.getContext('2d')
    ctx.clearRect(0, 0, 420, 210)
    const project = ([x, y, z]) => [
      218 + x * 150,
      222 - y * 122 + z * 18,
      z + 0.16 * y,
    ]
    paint(ctx, projectMesh(models[type], project, 0, -0.18, 0, 1, -0.42))
  }, [type])
  return (
    <canvas
      aria-hidden="true"
      className="hero-portrait"
      width="420"
      height="210"
      ref={ref}
    />
  )
}
export function ArenaScene({
  units,
  previous,
  attacks,
  seat,
  selected,
  onCell,
  locked,
  frameKey,
}) {
  const ref = useRef(null),
    hits = useRef([]),
    [hover, setHover] = useState(null)
  const reduced = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext('2d'),
      bg = getScenery(),
      start = performance.now()
    const pos = (u) =>
      seat === 1 ? [COLS - 1 - u.x, ROWS - 1 - u.z] : [u.x, u.z]
    function draw(now) {
      const t = reduced ? 1 : Math.min(1, (now - start) / 280)
      ctx.setTransform(1.5, 0, 0, 1.5, 0, 0)
      ctx.drawImage(bg.canvas, 0, 0, W, H)
      const sel = units.find((u) => u.side === seat && u.type === selected)
      if (!locked && sel) {
        const [x, z] = pos(sel)
        polygon(ctx, bg.tiles[z * COLS + x], '#49e5c850', '#a7ffde')
      }
      if (!locked && hover !== null && hover >= 21)
        polygon(ctx, bg.tiles[hover], '#99ffcc36', '#d0efd1')
      const living = units.filter(
        (u) =>
          u.hp > 0 ||
          ((previous?.find((v) => v.id === u.id)?.hp || 0) > 0 && t < 0.85),
      )
      const places = living
        .map((u) => {
          const old = previous?.find((v) => v.id === u.id) || u
          const [x, z] = pos(u),
            [ox, oz] = pos(old)
          const wx = ox + (x - ox) * t - 3,
            wz = oz + (z - oz) * t - 2.5
          const hit = attacks?.find((a) => a.from === u.id),
            target = hit && units.find((v) => v.id === hit.to)
          const [tx, tz] = target ? pos(target) : [x, z]
          const surge = Math.sin(t * Math.PI) * 0.17
          return {
            u,
            x: wx + Math.sign(tx - x) * surge,
            z: wz + Math.sign(tz - z) * surge,
          }
        })
        .sort((a, b) => point(a.x, 0, a.z)[2] - point(b.x, 0, b.z)[2])
      hits.current = []
      for (const { u, x, z } of places) {
        const ally = u.side === seat,
          foot = point(x, 0.045, z),
          head = point(x, 1.53, z)
        const sz = (head[1] - foot[1]) / -1.53
        ctx.fillStyle = '#21353258'
        ctx.beginPath()
        ctx.ellipse(
          foot[0] - 4,
          foot[1] + 1,
          sz * 0.43,
          sz * 0.15,
          -0.11,
          0,
          Math.PI * 2,
        )
        ctx.fill()
        ctx.strokeStyle = ally ? '#a6e3bd' : '#eca99c'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(
          foot[0],
          foot[1] - 2,
          sz * 0.34,
          sz * 0.13,
          -0.09,
          0,
          Math.PI * 2,
        )
        ctx.stroke()
        let facing = ally ? -0.55 : 0.54
        if (previous) {
          const enemies = places.filter(
            (p) => p.u.side !== u.side && p.u.hp > 0,
          )
          const target = enemies.sort(
            (a, b) =>
              Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z),
          )[0]
          if (target) facing = Math.atan2(target.x - x, target.z - z)
        }
        paint(
          ctx,
          projectMesh(models[u.type], project, x, 0.045, z, 0.72, facing),
        )
        const bar = point(x, 1.44, z),
          bw = 32
        ctx.fillStyle = '#0c252be8'
        ctx.fillRect(bar[0] - bw / 2 - 2, bar[1] - 2, bw + 4, 6)
        ctx.fillStyle = ally ? '#86e3b3' : '#f29184'
        ctx.fillRect(bar[0] - bw / 2, bar[1], (bw * u.hp) / u.maxHp, 2)
        if (u.rank > 1) {
          ctx.fillStyle = '#ffdc7e'
          ctx.font = 'bold 10px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('★'.repeat(u.rank), bar[0], bar[1] - 4)
        }
        if (ally)
          hits.current.push({
            x: foot[0],
            y: foot[1],
            w: sz * 0.48,
            h: foot[1] - bar[1],
            cell: Math.round(pos(u)[1]) * COLS + Math.round(pos(u)[0]),
          })
      }
      if (t < 1)
        for (const attack of attacks || []) {
          const a = places.find((p) => p.u.id === attack.from),
            b = places.find((p) => p.u.id === attack.to)
          if (!a || !b) continue
          const from = point(a.x, 0.75, a.z),
            to = point(b.x, 0.68, b.z),
            q = Math.min(1, t * 1.35)
          const fx = from[0] + (to[0] - from[0]) * q,
            fy = from[1] + (to[1] - from[1]) * q
          ctx.strokeStyle = HEROES[a.u.type].color
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.moveTo(
            fx - (to[0] - from[0]) * 0.12,
            fy - (to[1] - from[1]) * 0.12,
          )
          ctx.lineTo(fx, fy)
          ctx.stroke()
          glow(ctx, fx, fy, 12, '#fff0aeaa')
        }
      if (previous && t < 1) raf = requestAnimationFrame(draw)
    }
    let raf = 0
    draw(start)
    return () => cancelAnimationFrame(raf)
  }, [
    units,
    previous,
    attacks,
    seat,
    selected,
    hover,
    locked,
    frameKey,
    reduced,
  ])
  function pick(e) {
    const r = e.currentTarget.getBoundingClientRect(),
      x = ((e.clientX - r.left) * W) / r.width,
      y = ((e.clientY - r.top) * H) / r.height
    const figure = [...hits.current]
      .reverse()
      .find((h) => Math.abs(x - h.x) < h.w && y < h.y && y > h.y - h.h)
    if (figure) return figure.cell
    const tile = getScenery().tiles.findIndex((p) => contains(p, x, y))
    return tile < 0 ? null : tile
  }
  return (
    <canvas
      className="arena-canvas"
      width={W * 1.5}
      height={H * 1.5}
      ref={ref}
      aria-label="Three-dimensional arena. Use the formation controls below to position heroes with a keyboard."
      onPointerMove={(e) => {
        if (!locked) setHover(pick(e))
      }}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => {
        const cell = pick(e)
        if (!locked && cell !== null && cell >= 21) onCell(cell - 21)
      }}
    />
  )
}
