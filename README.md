# Voxel Arena · 多 AI 体素博弈剧场（方案 A）

基于 **Three.js (React Three Fiber) + TypeScript** 的插件化多 Agent 3D 体素博弈舞台。将「规则裁判」与「3D 渲染舞台」彻底解耦：换新游戏规则只需新增一个规则包文件，即可直接复用整套浮空岛方块视觉、小人动画、粒子特效、悄悄话光束与上帝视角导演 HUD。

## 快速开始

```bash
pnpm install
pnpm dev
```

打开浏览器访问 `http://localhost:5173`，即可直接观看内置的 3D 剧本演出，或在顶栏一键切换规则包。

## 内置规则包

1. **过河拆桥 · 第二季（`src/packs/skyblockBetrayal.ts`）**
   - 完整复刻三岛连闯（草地岛 → 雪原岛 60 分唯一按钮 → 黑石岛扶桥人吊桥 + 樱花终点岛）。
   - 内置「真实对局：11 次里的唯一回头」与「平行分支：冷酷背刺 100 分」两份精选回放。
2. **神殿孤岛 · 暗箱拍卖（`src/packs/treasureAuction.ts`）**
   - 示范一键换规则：4 名 AI 在黄金神殿岛竞拍 4 件宝物，含不对称内幕与诅咒陷阱。

## 纯文本先跑剧本 → 再进 3D 舞台演戏

```bash
# 免费策略机器人 1 秒跑完并导出 runs/*.json
pnpm simulate -- --pack skyblock-betrayal

# 接入真实大模型（OpenRouter / OpenAI 兼容 / 本地 Ollama）
$env:OPENROUTER_API_KEY="你的key"
pnpm simulate -- --pack treasure-auction --mode openai-compatible
```

导出 `runs/*.json` 后，点击网页右上角上传图标即可导入 3D 舞台回放、倍速观看、单步重问。

## 如何 3 分钟新增一套全新规则？

1. 在 `src/packs/` 下新建一个文件（参考 `treasureAuction.ts`），实现 `RulePack<TState>` 接口：
   - `createInitialState` / `getAllowedActions` / `buildPrompt` / `step`（纯函数裁判）
   - `buildScene`（调用 `voxelHelpers.ts` 拼出你的浮空岛方块与角色坐标）
2. 在 `src/packs/index.ts` 的 `RULE_PACKS` 数组中注册即可自动出现在前端顶栏。
