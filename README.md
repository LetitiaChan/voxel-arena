# Voxel Arena · 多 AI 体素博弈剧场

基于 **Three.js (React Three Fiber) + TypeScript** 的插件化多 Agent 3D 体素博弈舞台。将「规则裁判」与「3D 渲染舞台」彻底解耦：换新游戏规则只需新增一个规则包文件，即可直接复用整套浮空岛方块视觉、沿桥纵深镜头、漫画描边 HUD、视觉小说对话框、神经语音配音与上帝视角导演面板。

![Voxel Arena 实机画面](docs/preview.png)

## 亮点特性

- **沿桥纵深镜头与暖雾云海**：默认顺桥纵深跟拍，前景角色背影、中景石桥与远景浮空岛层次分明；支持在右上角镜头菜单切换桥道机位、侧景双岛与四岛全景。
- **漫画硬描边 HUD 与视觉小说对话框**：顶部展示幕数、阶段徽章、回合、搭桥进度条与名额圆点；底部居中大对话框配备 Claude / GPT / Gemini / DeepSeek 专属矢量头像、打字机逐字台词、同幕切人与悄悄话切换（支持 `Space` 播放/暂停、`←/→` 切幕）。
- **可折叠上帝视角导演面板**：默认收起保持画面纯净，点击右上角面板按钮可查看实时记分牌、AI 内心盘算 vs 公开台词、悄悄话、原始 Prompt 与同一步「重问 5 次」。
- **内置免费语音朗读**：通过本地 Vite 插件接入微软 Edge-TTS 神经语音（断网自动回退本机语音），为四位 AI 分配不同音色。

## 快速开始

```bash
pnpm install
pnpm dev
```

打开浏览器访问 `http://localhost:5173`，点击左上角阶段胶囊可切换规则包、剧本回放、导入导出或配置真实大模型 API。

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
