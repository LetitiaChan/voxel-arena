import { VoxelBlock } from '../engine/types'

export interface IslandTheme {
  top: string
  mid: string
  deep: string
  ore?: string
  treeLog?: string
  treeLeaf?: string
}

export const THEMES: Record<'grass' | 'snow' | 'blackstone' | 'cherry' | 'temple', IslandTheme> = {
  grass: {
    top: '#5ea832',
    mid: '#7c5334',
    deep: '#6b7280',
    ore: '#374151',
    treeLog: '#6d4c2f',
    treeLeaf: '#3b8228',
  },
  snow: {
    top: '#e2f1ff',
    mid: '#8bc3e8',
    deep: '#5b7083',
    ore: '#93c5fd',
    treeLog: '#4a3525',
    treeLeaf: '#265c4b',
  },
  blackstone: {
    top: '#2e2b36',
    mid: '#1f1d26',
    deep: '#131118',
    ore: '#eab308',
  },
  cherry: {
    top: '#64ad3a',
    mid: '#7c5334',
    deep: '#64748b',
    treeLog: '#4c2c35',
    treeLeaf: '#f9a8d4',
  },
  temple: {
    top: '#d6c298',
    mid: '#b09668',
    deep: '#7d6947',
    ore: '#f59e0b',
  },
}

function hash2d(x: number, z: number): number {
  let h = (x * 374761393 + z * 668265263) ^ 0x5bd1e995
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function buildFloatingIsland(
  ox: number,
  oz: number,
  rx: number,
  rz: number,
  theme: IslandTheme,
  yTop = 0,
): VoxelBlock[] {
  const blocks: VoxelBlock[] = []
  for (let dx = -rx; dx <= rx; dx++) {
    for (let dz = -rz; dz <= rz; dz++) {
      const nx = dx / (rx + 0.4)
      const nz = dz / (rz + 0.4)
      const r4 = nx ** 4 + nz ** 4
      if (r4 > 1.0) continue
      const r2 = nx * nx + nz * nz
      const depth = Math.max(
        2,
        2 + Math.round(4 * Math.max(0, 1 - r2 / 1.05)) + (hash2d(dx + ox, dz + oz) > 0.65 ? 1 : 0),
      )
      const x = ox + dx
      const z = oz + dz
      blocks.push({ x, y: yTop, z, color: theme.top, kind: 'solid' })
      for (let d = 1; d < depth; d++) {
        const isMid = d <= 2
        const isOre = !isMid && theme.ore && hash2d(x * 3, z * 7 + d) > 0.86
        blocks.push({
          x,
          y: yTop - d,
          z,
          color: isOre ? theme.ore! : isMid ? theme.mid : theme.deep,
          kind: 'solid',
        })
      }
    }
  }
  return blocks
}

export function buildVoxelTree(
  x: number,
  yBase: number,
  z: number,
  logColor: string,
  leafColor: string,
  tall = false,
): VoxelBlock[] {
  const blocks: VoxelBlock[] = []
  const h = tall ? 5 : 4
  for (let i = 1; i <= h; i++) {
    blocks.push({ x, y: yBase + i, z, color: logColor, kind: 'solid' })
  }
  const crownY = yBase + h - 1
  for (let dy = 0; dy <= 2; dy++) {
    const r = dy === 2 ? 1 : 2
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === r && Math.abs(dz) === r && dy > 0) continue
        if (dx === 0 && dz === 0 && dy < 2) continue
        blocks.push({ x: x + dx, y: crownY + dy, z: z + dz, color: leafColor, kind: 'leaf' })
      }
    }
  }
  return blocks
}

export function buildCobbleGenerator(ox: number, oz: number, yTop = 0): VoxelBlock[] {
  const gx = ox - 4
  const blocks: VoxelBlock[] = []
  for (let dz = -2; dz <= 2; dz++) {
    blocks.push({ x: gx - 1, y: yTop + 1, z: oz + dz, color: '#64748b', kind: 'solid' })
  }
  blocks.push({ x: gx, y: yTop + 1, z: oz - 2, color: '#38bdf8', kind: 'water' })
  blocks.push({ x: gx, y: yTop + 1, z: oz - 1, color: '#94a3b8', kind: 'solid' })
  blocks.push({ x: gx, y: yTop + 1, z: oz, color: '#f97316', kind: 'lava' })
  blocks.push({ x: gx, y: yTop + 1, z: oz + 1, color: '#94a3b8', kind: 'solid' })
  blocks.push({ x: gx, y: yTop + 1, z: oz + 2, color: '#38bdf8', kind: 'water' })
  blocks.push({ x: gx + 1, y: yTop + 1, z: oz, color: '#bae6fd', kind: 'glass' })
  return blocks
}

export function buildLanternPost(x: number, yBase: number, z: number, glow = '#fde047'): VoxelBlock[] {
  return [
    { x, y: yBase + 1, z, color: '#57534e', kind: 'solid' },
    { x, y: yBase + 2, z, color: glow, kind: 'emissive' },
  ]
}
