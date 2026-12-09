# 裂境演武 · RIFTSTEP ARENA

二维平台动作游戏模拟器，采用**固定 50ms 步长**的服务端权威模拟。后端使用 Python 3.15 + FastAPI + Pydantic，前端使用 React + TypeScript + Vite + Canvas 2D。前后端共享同一套确定性规则，支持逐帧复现与攻击事件追踪。

## 功能

- 四种职业：裂锋者（近战）、游弦者（远程）、飞梭者（远程）、晶杖者（远程）。
- 三个预设场景：余烬边境、镜潮遗迹、霜庭钟塔，均包含地面、单向平台、绳梯、出生点与巡逻怪物。
- 左右移动、上下攀爬、跳跃、按住攻击；HUD 实时显示当前按住的按键。
- 角色站立 / 空中 / 攀爬三种姿态，显示坐标、朝向、生命值与攻击冷却。
- 怪物显示名称、数值生命值与血条；死亡后退出索敌并停止移动。
- 攻击统计（次数 / 命中 / 击杀 / 命中率）和事件流（命中、落空、击杀、接触伤害、重置）。
- 职业与场景切换、重置、单步推进、连续运行。
- 接触伤害为每秒 10 点（每步 0.5 点），同一步内多怪重叠只结算一次，并显示红色伤害飘字。
- 相同初始状态与操作序列产生完全一致的结果；`POST /api/simulate` 返回 SHA-256 摘要。

## 快速运行

要求 Python 3.15、Node.js 20+。

### 生产模式（推荐）

先构建前端，再由 FastAPI 同源托管静态文件：

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt

cd ..\frontend
npm install
npm run build

cd ..\backend
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

打开 <http://127.0.0.1:8000/>。API 文档位于 <http://127.0.0.1:8000/docs>。

> FastAPI 在启动时检查 `frontend/dist` 是否存在。若在服务启动后才构建前端，请重启后端。

### 开发模式

终端一：

```powershell
cd backend
uvicorn app.main:app --reload --port 8000
```

终端二：

```powershell
cd frontend
npm install
npm run dev
```

Vite 开发服务器运行在 <http://127.0.0.1:5173/>，并将 `/api` 代理到 `127.0.0.1:8000`。

## 操作

| 操作 | 按键 |
| --- | --- |
| 左 / 右移动 | `A` / `D` 或方向键 |
| 上 / 下攀爬 | `W` / `S` 或方向键 |
| 跳跃 | `Space` / `C` |
| 攻击（按住） | `J` / `X` |
| 重置场景 | `R` |
| 单步推进 | `N` |
| 开始 / 暂停连续运行 | `P` |

界面中的按钮提供同样的重置、单步和连续运行控制，并可随时切换职业或场景。

## 模拟规则

- 每一步顺序：时间推进 → 跳跃 → 玩家移动与碰撞 → 怪物巡逻 → 攻击判定 → 接触伤害 → 姿态更新。
- 水平移动每步 8 单位；跳跃初速度 24；每步重力 -2；绳梯每步 4 单位。
- 平台为单向：仅当角色从上方下降并跨过平台顶面时落地，从下方上升可穿过。
- 靠近绳梯时按上/下吸附。顶端或底端的可站立表面会结束攀爬。
- 按住攻击时以 250ms 冷却出手；近战伤害 10，远程伤害 7。
- 攻击只覆盖朝向前方的矩形区域，多目标选择距离最近者。远程职业优先尝试近战，近战无可攻击目标时才进行远程攻击。
- 连续近战会排除最近一次命中的怪物；1000ms 后重新允许攻击该目标。
- 怪物默认每步移动 2 单位，巡逻半径默认出生点左右各 64 单位；场景可逐怪覆盖速度与半径。
- 生成场景时巡逻区间会被限制在对应地面/平台的完整可站立范围内；到达边界或失去支撑立即转向，不会坠落。死亡怪物停止移动且不再参与索敌和接触伤害。
- 每步移动与攻击结算后检查角色与存活怪物的碰撞矩形。重叠时每步扣除 0.5 生命值，多个怪物重叠仍只扣一次；生命值归零后角色死亡，重置场景恢复全部初始状态。

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查与 Python 版本 |
| `GET` | `/api/catalog` | 职业与场景目录 |
| `POST` | `/api/games` | 创建会话 `{class_id, scene_id}` |
| `GET` | `/api/games/{id}` | 获取当前快照 |
| `POST` | `/api/games/{id}/step` | 推进一个 50ms 步长 `{keys}` |
| `POST` | `/api/games/{id}/reset` | 重置场景/职业 |
| `POST` | `/api/games/{id}/switch` | 切换职业/场景 |
| `DELETE` | `/api/games/{id}` | 删除会话 |
| `POST` | `/api/simulate` | 无状态脚本重放并返回摘要 |

确定性重放示例：

```json
{
  "class_id": "crystalist",
  "scene_id": "mirror-tide",
  "script": [
    { "steps": 12, "keys": { "right": true, "jump": true } },
    { "steps": 24, "keys": { "right": true, "attack": true } },
    { "steps": 30, "keys": { "up": true } }
  ]
}
```

## 验证

```powershell
python -m pytest -q

cd frontend
npm run typecheck
npm run build
```

本工作区已使用 Python 3.15.2 验证后端 **23 项测试全部通过**；前端 TypeScript 严格模式类型检查与 Vite 生产构建均通过。

## 目录

```text
backend/
  app/models.py       Pydantic 数据模型
  app/scenes.py       四职业与三场景配置
  app/engine.py       确定性固定步长引擎
  app/main.py         FastAPI 接口与静态托管
  tests/test_game.py                核心规则与 API 测试
  tests/test_extended_rules.py      扩展边界与回归测试
frontend/
  src/App.tsx         主界面、键盘与运行控制
  src/GameCanvas.tsx  Canvas 生命周期与 HUD
  src/renderer.ts     场景、角色、怪物与特效绘制
  src/styles.css      工业风响应式界面
  dist/               预构建生产文件
```

## 已知限制

- 游戏会话保存在进程内存中，未实现账号、多人联机或持久化存档。
- 画面与特效均由 Canvas 程序化绘制，不依赖外部美术资源，也没有音频。
- 后端会话读写未加跨线程锁；同一会话的并发写请求不属于当前使用场景。
