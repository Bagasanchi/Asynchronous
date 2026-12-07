// Low-poly meshes in world space. Faces retain their vertices for lighting and projection.
const TAU = Math.PI * 2
const palette = {
  bastion: ['#5485ad', '#aecce1', '#253e63', '#ddae65'],
  briar: ['#377d5e', '#93bd6f', '#213e32', '#dbb481'],
  vesper: ['#7654ab', '#bb9be9', '#392951', '#e4c376'],
  cinder: ['#a34637', '#ef9161', '#492631', '#f7c477'],
  orion: ['#307f88', '#92ddd3', '#193e52', '#e9bd79'],
  flint: ['#987044', '#e2b773', '#473c43', '#f3d594'],
}
export function mesh() {
  const faces = []
  const face = (v, color) => faces.push({ v, color })
  function rings(x, y, z, levels, color, n = 8, phase = Math.PI / 8) {
    const rows = levels.map(([dy, rx, rz, ox = 0, oz = 0]) =>
      Array.from({ length: n }, (_, i) => {
        const a = phase + (i * TAU) / n
        return [x + ox + rx * Math.cos(a), y + dy, z + oz + rz * Math.sin(a)]
      }),
    )
    for (let j = 1; j < rows.length; j++)
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n
        face([rows[j - 1][i], rows[j][i], rows[j][k], rows[j - 1][k]], color)
      }
    face([...rows.at(-1)].reverse(), color)
    return faces
  }
  function gem(x, y, z, rx, ry, rz, c, n = 7) {
    rings(
      x,
      y,
      z,
      [
        [-ry, rx * 0.15, rz * 0.15],
        [-ry * 0.35, rx * 0.93, rz * 0.93],
        [ry * 0.45, rx, rz],
        [ry * 0.83, rx * 0.7, rz * 0.7],
        [ry, rx * 0.19, rz * 0.19],
      ],
      c,
      n,
    )
  }
  function rod(a, b, r, c, r2 = r, n = 6) {
    const d = b.map((v, i) => v - a[i]),
      len = Math.hypot(...d)
    const axis = d.map((v) => v / len)
    const cross = (u, v) => [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ]
    let e = cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])
    const l = Math.hypot(...e)
    e = e.map((v) => v / l)
    const f = cross(axis, e)
    const ring = (o, rad) =>
      Array.from({ length: n }, (_, i) =>
        o.map(
          (v, j) =>
            v +
            rad *
              (e[j] * Math.cos((i * TAU) / n) + f[j] * Math.sin((i * TAU) / n)),
        ),
      )
    const bottom = ring(a, r),
      top = ring(b, r2)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      face([bottom[i], bottom[j], top[j], top[i]], c)
    }
    face(top, c)
  }
  return { faces, face, rings, gem, rod }
}
function heroMesh(type) {
  const m = mesh(),
    { gem, rings, rod, face } = m
  const [coat, light, dark, trim] = palette[type]
  const knight = type === 'bastion' || type === 'flint',
    hood = type === 'briar' || type === 'vesper'
  const skin =
    type === 'orion' ? '#b98263' : type === 'cinder' ? '#b77f60' : '#e3aa80'
  for (const sign of [-1, 1]) {
    const x = 0.17 * sign
    rod([x, 0.14, 0.02], [x * 1.1, 0.65, 0], 0.115, dark, 0.14)
    gem(x, 0.145, 0.065, 0.15, 0.14, 0.21, knight ? light : '#514749')
    rings(
      x,
      0.28,
      0,
      [
        [0, 0.116, 0.125],
        [0.14, 0.128, 0.13],
      ],
      coat,
    )
  }
  rings(
    0,
    0.5,
    0,
    [
      [0, 0.36, 0.22],
      [0.18, 0.29, 0.19],
      [0.48, 0.34, 0.205],
      [0.59, 0.23, 0.16],
    ],
    coat,
  )
  rings(
    0,
    0.7,
    0,
    [
      [0, 0.298, 0.202],
      [0.085, 0.3, 0.2],
    ],
    dark,
  )
  gem(0, 0.748, 0.198, 0.077, 0.075, 0.036, trim, 4)
  // The cloak flares away from the shoulders, exposing the front of the tunic.
  face(
    [
      [-0.28, 1.07, -0.09],
      [0.28, 1.07, -0.09],
      [0.43, 0.23, -0.29],
      [0.1, 0.3, -0.36],
      [-0.42, 0.22, -0.29],
    ],
    dark,
  )
  for (const s of [-1, 1]) {
    rod([s * 0.275, 1.02, 0], [s * 0.405, 0.77, 0.07], 0.12, coat, 0.1)
    rod([s * 0.405, 0.77, 0.07], [s * 0.445, 0.73, 0.2], 0.105, dark, 0.09)
    gem(s * 0.45, 0.74, 0.2, 0.103, 0.1, 0.1, knight ? light : skin)
    gem(
      s * 0.29,
      1.02,
      0.01,
      knight ? 0.235 : 0.16,
      knight ? 0.19 : 0.13,
      0.2,
      knight ? light : coat,
    )
    if (knight)
      rings(
        s * 0.3,
        1.0,
        0,
        [
          [0, 0.23, 0.205],
          [0.043, 0.224, 0.2],
        ],
        trim,
      )
  }
  if (knight) gem(0, 0.94, 0.137, 0.257, 0.17, 0.09, light, 5)
  else rod([-0.2, 1.07, 0.16], [0.2, 0.76, 0.17], 0.047, trim, 0.047, 4)
  gem(0, 1.37, 0, 0.277, 0.3, 0.245, hood ? dark : skin, 8)
  gem(0, 1.35, 0.126, 0.238, 0.238, 0.176, knight ? dark : skin, 8)
  gem(0, 1.31, 0.299, 0.043, 0.055, 0.048, knight ? light : skin, 5)
  for (const s of [-1, 1]) {
    rod(
      [s * 0.04, 1.385, 0.293],
      [s * 0.168, 1.415, 0.248],
      0.024,
      knight ? '#94edf0' : '#463638',
      0.02,
      4,
    )
    if (!knight) gem(s * 0.108, 1.377, 0.287, 0.031, 0.02, 0.012, '#e4f5d8', 4)
  }
  if (knight) {
    rings(
      0,
      1.41,
      -0.009,
      [
        [0, 0.284, 0.26],
        [0.16, 0.258, 0.24],
        [0.25, 0.135, 0.15],
      ],
      coat,
    )
    rings(
      0,
      1.42,
      0,
      [
        [0, 0.29, 0.268],
        [0.047, 0.284, 0.267],
      ],
      trim,
    )
    for (const s of [-1, 1]) {
      gem(s * 0.223, 1.34, 0.08, 0.09, 0.19, 0.155, light, 5)
      rod([s * 0.228, 1.48, 0], [s * 0.39, 1.67, -0.045], 0.08, trim, 0.012, 4)
    }
    rod([0, 1.45, 0.263], [0, 1.25, 0.293], 0.048, light, 0.024, 4)
    if (type === 'bastion') {
      gem(0, 1.68, -0.03, 0.083, 0.174, 0.23, '#78b5d2', 6)
      const shield = [
        [-0.54, 1.1, 0.32],
        [-0.26, 0.98, 0.33],
        [-0.3, 0.7, 0.36],
        [-0.55, 0.46, 0.39],
        [-0.77, 0.73, 0.34],
        [-0.78, 0.98, 0.32],
      ]
      shield.forEach((v, i) =>
        face(
          [v, shield[(i + 1) % 6], [-0.53, 0.85, 0.445]],
          i % 2 ? light : coat,
        ),
      )
      shield.forEach((v, i) => rod(v, shield[(i + 1) % 6], 0.022, trim))
      gem(-0.53, 0.85, 0.45, 0.09, 0.123, 0.025, trim, 4)
    } else {
      rod([-0.44, 0.53, 0.18], [-0.5, 1.24, 0.22], 0.048, trim)
      gem(-0.5, 1.2, 0.22, 0.223, 0.16, 0.15, light, 6)
    }
  } else if (hood) {
    rings(
      0,
      1.47,
      -0.025,
      [
        [0, 0.31, 0.272],
        [0.13, 0.296, 0.27],
        [0.27, 0.14, 0.15, 0, -0.04],
        [0.32, 0.02, 0.025, 0.055, -0.12],
      ],
      coat,
      7,
    )
    for (const s of [-1, 1]) {
      gem(s * 0.235, 1.38, -0.015, 0.087, 0.2, 0.19, coat)
      rod([s * 0.24, 1.42, 0.16], [s * 0.17, 1.53, 0.22], 0.044, light, 0.032)
    }
    if (type === 'vesper') {
      rings(
        0,
        1.5,
        -0.02,
        [
          [0, 0.4, 0.32],
          [0.055, 0.33, 0.28],
          [0.23, 0.16, 0.14, 0.03],
          [0.39, 0.022, 0.02, 0.137, -0.07],
        ],
        coat,
        7,
      )
      rings(
        0,
        1.57,
        -0.02,
        [
          [0, 0.283, 0.238],
          [0.051, 0.248, 0.22],
        ],
        trim,
        7,
      )
    }
  } else {
    gem(0, 1.5, -0.04, 0.292, 0.178, 0.25, dark)
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.091
      rod(
        [x, 1.54, 0.13 - Math.abs(x) * 0.35],
        [x + 0.095, 1.72 + 0.1 * Math.cos(i), -0.045],
        0.12,
        type === 'cinder' ? '#c25b43' : light,
        0.008,
        4,
      )
    }
    for (const s of [-1, 1])
      gem(s * 0.21, 1.39, -0.03, 0.09, 0.19, 0.16, dark, 5)
  }
  if (type === 'briar') {
    const bow = [
      [0.39, 0.31, 0.2],
      [0.59, 0.56, 0.23],
      [0.63, 0.83, 0.24],
      [0.6, 1.09, 0.22],
      [0.44, 1.37, 0.17],
    ]
    bow.slice(1).forEach((v, i) => rod(bow[i], v, 0.034, trim))
    rod(bow[0], bow.at(-1), 0.008, '#e1e4c4')
    for (let i = 0; i < 3; i++)
      rod(
        [-0.22, 0.8, -0.13],
        [-0.39 + i * 0.085, 1.55 + i * 0.035, -0.17],
        0.023,
        trim,
      )
  } else if (type === 'vesper' || type === 'orion') {
    rod([0.47, 0.11, 0.19], [0.48, 1.62, 0.19], 0.038, trim)
    const y = type === 'vesper' ? 1.7 : 1.76
    gem(
      0.48,
      y,
      0.19,
      type === 'vesper' ? 0.126 : 0.078,
      0.214,
      0.09,
      type === 'vesper' ? '#dfb4ff' : '#b3f8e4',
      5,
    )
    for (const s of [-1, 1])
      rod(
        [0.48, 1.49, 0.19],
        [0.48 + s * 0.145, 1.74, 0.19],
        0.035,
        trim,
        0.008,
      )
  } else {
    const sword = (s, h) => {
      rod([s * 0.45, 0.63, 0.22], [s * 0.49, 0.89, 0.22], 0.045, dark)
      rod([s * 0.34, 0.88, 0.22], [s * 0.64, 0.85, 0.22], 0.043, trim, 0.04)
      rod(
        [s * 0.49, 0.89, 0.22],
        [s * 0.62, h - 0.14, 0.22],
        0.08,
        '#d2e5df',
        0.061,
        4,
      )
      rod(
        [s * 0.62, h - 0.14, 0.22],
        [s * 0.65, h, 0.22],
        0.061,
        '#d2e5df',
        0.002,
        4,
      )
    }
    sword(1, type === 'flint' ? 1.29 : 1.57)
    if (type === 'cinder') sword(-1, 1.41)
  }
  return m.faces
}
export const models = Object.fromEntries(
  Object.keys(palette).map((k) => [k, heroMesh(k)]),
)
const shadeCache = new Map()
export function shade(hex, k) {
  const key = hex + Math.round(k * 28)
  if (shadeCache.has(key)) return shadeCache.get(key)
  const n = parseInt(hex.slice(1), 16)
  const rgb = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(v * k))),
  )
  const c = 'rgb(' + rgb.join(',') + ')'
  shadeCache.set(key, c)
  return c
}
export function projectMesh(faces, project, x, y, z, scale = 1, angle = 0) {
  const cs = Math.cos(angle),
    sn = Math.sin(angle)
  return faces.map(({ v, color }) => {
    const world = v.map(([a, b, c]) => [
      x + (a * cs + c * sn) * scale,
      y + b * scale,
      z + (c * cs - a * sn) * scale,
    ])
    const p = world.map(project)
    const [a, b, c] = world,
      u = b.map((e, i) => e - a[i]),
      w = c.map((e, i) => e - a[i])
    const n = [
      u[1] * w[2] - u[2] * w[1],
      u[2] * w[0] - u[0] * w[2],
      u[0] * w[1] - u[1] * w[0],
    ]
    const l = Math.hypot(...n) || 1
    const light = 0.85 + (0.29 * (-n[0] * 0.65 + n[1] * 0.68 + n[2] * 0.35)) / l
    return {
      p,
      depth: p.reduce((sum, v) => sum + v[2], 0) / p.length,
      color: shade(color, light),
    }
  })
}
export function paint(ctx, faces) {
  faces.sort((a, b) => a.depth - b.depth)
  for (const { p, color } of faces) {
    ctx.beginPath()
    ctx.moveTo(p[0][0], p[0][1])
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1])
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = 0.45
    ctx.strokeStyle = color
    ctx.stroke()
  }
}
