**交付内容**

- 后端引擎：`backend/app/engine.py`，确定性 50ms 固定步长模拟，顺序为时间清理 → 跳跃/绳梯 → 移动碰撞/怪物巡逻 → 攻击结算 → 接触伤害。
- 数据模型与场景：`backend/app/models.py`、`backend/app/scenes.py`，包含 4 种职业、3 个预设场景、单向平台、绳梯、出生点、可覆盖速度/巡逻半径的怪物配置。
- API 与静态托管：`backend/app/main.py`，提供会话创建、读取、单步/多步推进、重置、删除、元数据与规则接口，并托管 `frontend/dist`。
- 前端界面：`frontend/src/App.tsx`、`frontend/src/game/CanvasGame.tsx`、`frontend/src/game/renderer.ts`，包含 Canvas 场景、职业/场景切换、按住按键显示、单步、连续运行、重置、统计与事件流。
- 构建产物：`frontend/dist/index.html` 及带哈希的 JS/CSS 资源。
- 文档与启动：`README.md`、`start.ps1`；`backend/pyproject.toml` 已对齐为 `requires-python = ">=3.15"`。

**验证结果**

- 后端测试：`python -m pytest -q -p no:cacheprovider` → `19 passed, 11 warnings in 0.24s`，覆盖职业/场景初始化、8 单位横移、跳跃/重力、单向平台、4 单位攀爬、近战/远程伤害、远程近身优先、250ms 冷却、1000ms 目标排除、接触伤害、死亡重置、怪物巡逻/墙体、确定性与 API 生命周期。
- 前端构建：`tsc --noEmit` 退出码 0；Vite 构建 33 个模块成功，产物为 `index-CkMfBpHD.js`、`index-DS26HIEL.css`。
- API 实测：健康检查 `tick_ms=50`；`/api/game/meta` 返回 4 职业/3 场景；40 步 `right+attack` 得到 8 次攻击、2 次命中、生命值 90；重置后 tick=0、HP=100、攻击数=0；相同初始状态与操作序列的两个会话状态完全一致。
- 静态托管实测：`GET /` 返回包含“裂界行者”的页面，`GET /api/health` 正常。
- 此前已通过真实 Edge 交互验证按住按键、单步/重置、远程职业近身优先使用近战等行为；临时截图、浏览器配置和测试服务已清理。

**剩余限制**

- 对局保存在后端进程内存中，重启服务后失效；最多保留 80 个会话。
- 当前环境网络受限，无法重新执行 `npm install`，因此未生成 `package-lock.json`；`frontend/node_modules` 为离线依赖缓存，`frontend/dist` 已预先构建。
- `start.ps1` 未在本机端到端执行，因为 `python` 未加入 PATH；后端已使用 Python 3.15.2 直接启动验证，安装 Python 3.15 并加入 PATH 后即可按 README 运行。