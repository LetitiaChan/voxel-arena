import { RulePack } from '../engine/types'
import { skyblockBetrayalPack } from './skyblockBetrayal'
import { treasureAuctionPack } from './treasureAuction'

// 要新增任何新游戏规则，只需在 src/packs/ 下新建文件并注册到这个数组！
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const RULE_PACKS: RulePack<any>[] = [skyblockBetrayalPack, treasureAuctionPack]

export function getRulePack(id: string) {
  return RULE_PACKS.find((p) => p.id === id) ?? RULE_PACKS[0]
}
