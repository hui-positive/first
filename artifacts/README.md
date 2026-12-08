# 裂境协议 / Rift Protocol

一个可回放的二维平台动作游戏模拟器。后端是由 FastAPI 与 Pydantic 驱动的确定性 50ms 固定步长游戏引擎，前端使用 React、TypeScript、Vite 和 Canvas 2D 实时绘制场景与战斗反馈。

## 快速启动

要求：Python 3.15（3.11+ 可运行）、Node.js 20+。

```powershell
# 1. 安装后端依赖
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt

# 2. 启动 API（终端一）
uvicorn backend.app.main:app --reload --port 8000

# 3. 安装并启动前端（终端二）
cd frontend
npm install
npm run dev
```

打开 <http://localhost:5173>。Vite 会把 `/api` 代理到 `http://127.0.0.1:8000`。

生产构建：

```powershell
cd frontend
npm run build
```

当 `frontend/dist` 存在时，FastAPI 会自动托管构建产物，直接访问 `http://127.0.0.1:8000` 即可。

## 操作

| 操作 | 按键 |
| --- | --- |
| 左右移动 | `A` / `D` 或方向键 |
| 上下攀爬 | `W` / `S` 或方向键 |
| 跳跃 | `Space` |
| 攻击 | `J` 或 `K` |

界面会持续显示当前按住的输入。侧栏可以切换职业、场景、重置、单步推进以及连续运行/暂停。

## 游戏规则

- 固定步长 50ms，每步严格按「时钟 → 跳跃/攀爬 → 移动碰撞 → 攻击」执行。
- 水平移动速度 8 单位/步；跳跃初速 24；重力 -2/步。
- 所有平台均为单向平台，只阻挡从上方下落；上升时可直接穿过。
- 距离绳梯 24 单位内，按住上/下会吸附，攀爬速度为 4 单位/步。
- 攻击按住时按 250ms 冷却触发。近战伤害 10，远程伤害 7。
- 游弦者、飞梭者、晶杖者是混合职业：前方近战区存在目标时优先近战；否则才使用各自射程不同的远程攻击。
- 攻击判定严格限制在朝向前方的矩形内，多目标按中心距离最近优先，距离相同时按怪物 ID 稳定排序。
- 连续近战对每个刚命中的目标施加 1000ms 排除期；期间会转向其他目标，全部目标都在排除期时记录落空。
- 怪物死亡后立即退出索敌。攻击事件会区分命中、落空与击杀。

## 职业与场景

- 职业：裂锋者（纯近战）、游弦者、飞梭者、晶杖者。
- 场景：遗忘回廊、晶脉深井、熔火铸厅。每个场景包含独立的地面、单向平台、绳梯、出生点和怪物编队。
- 重置会恢复初始位置、全部怪物生命、统计和事件记录，不保留上一局状态。

## 确定性

游戏状态推进只依赖当前状态、职业、场景和有序输入序列。怪物选择使用稳定的 ID 作为距离并列时的决胜键，没有随机数或帧率依赖。`POST /api/simulate` 可在不创建会话的情况下重放一组输入并返回最终状态。

示例请求：

```json
{
  "profession_id": "stringrunner",
  "scene_id": "forgotten-gallery",
  "inputs": [
    { "held": ["right"] },
    { "held": ["right", "jump"] },
    { "held": ["attack"] }
  ]
}
```

## API

- `GET /api/health` - 健康检查
- `GET /api/bootstrap` - 职业、场景和规则常量
- `POST /api/sessions` - 创建游戏会话
- `GET /api/sessions/{id}` - 读取会话状态
- `POST /api/sessions/{id}/step` - 推进一个固定步
- `POST /api/sessions/{id}/run` - 批量推进
- `POST /api/sessions/{id}/reset` - 重置，可同时切换职业和场景
- `DELETE /api/sessions/{id}` - 删除会话
- `POST /api/simulate` - 无状态输入序列重放

交互式 API 文档位于 `http://127.0.0.1:8000/docs`。

## 测试

```powershell
python -m pytest -q
```

测试覆盖固定步长、跳跃物理、单向平台、绳梯吸附、近战冷却、近战目标轮换、1000ms 锁定、远程伤害、近战优先、最近目标、前方判定、死亡目标排除和确定性重放。

## 项目结构

```text
backend/
  app/
    engine.py      # 固定步长、碰撞、索敌、战斗
    models.py      # Pydantic API 与状态模型
    scenes.py      # 四职业、三场景数据
    main.py        # FastAPI 路由和会话管理
  tests/
frontend/
  src/
    game/renderer.ts  # Canvas 场景、角色、怪物和特效
    components/       # Canvas 宿主组件
    App.tsx           # 控制台、HUD、键盘与 API 循环
```

## 当前边界

- 怪物是固定位置的战斗目标，不包含自主移动或反击 AI；玩家生命值 HUD 已完整保留。
- 会话保存在单个 API 进程内存中，进程重启后失效；未加入数据库或多人联网。
- 场景不包含摄像机滚动，1280×720 世界会自适应缩放到画布。