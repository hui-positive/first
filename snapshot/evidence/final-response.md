**已实现**
- 后端确定性游戏引擎、固定 50ms 步进、四职业、三场景、平台/绳梯碰撞、攻击冷却与目标排除、巡逻限制、接触伤害和死亡重置：`backend/app/engine.py:1`、`backend/app/scenes.py:10`。
- FastAPI 会话、重置/切换/模拟重放 API 与生产静态托管：`backend/app/main.py:1`。
- React + TypeScript + Canvas 2D 界面，包括场景/职业切换、键盘控制、按住按键显示、角色姿态、怪物血条、攻击统计、事件流和红色伤害飘字：`frontend/src/App.tsx:1`、`frontend/src/GameCanvas.tsx:1`、`frontend/src/renderer.ts:1`。
- 已生成生产前端：`frontend/dist/index.html:1`。运行和 API 文档见 `README.md:1`。

**验证**
- `python -m pytest -q`：Python 3.15.2 下 23 项测试全部通过，覆盖移动、跳跃、单向平台、绳梯、攻击优先级、1000ms 目标排除、接触伤害、巡逻限制、死亡重置、确定性和 API 重置/删除。
- `npm run typecheck`：通过。
- `npm run build`：通过，Vite 成功生成 `frontend/dist`。
- FastAPI 实测：健康检查正常；4 个职业、3 个场景；单步后 `step_index=1`、`time_ms=50`；相同重放脚本两次 SHA-256 摘要一致；根页面和生产 JS/CSS 均返回 HTTP 200。

**限制**
游戏会话保存在进程内存中，未实现持久化存档、联机或音频。自动化浏览器像素级截图检查因当前环境未授权浏览器控制而未执行；构建、静态资源、API 和 canvas 源码均已验证。