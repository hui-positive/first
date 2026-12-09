# 裂界行者 / RIFT RUNNER

一个可完整运行的二维平台动作游戏模拟器。后端使用 **Python 3.15 + FastAPI + Pydantic** 实现权威、确定性的 50ms 固定步长规则引擎；前端使用 **React + TypeScript + Vite + Canvas 2D** 绘制场景、角色、怪物、攻击反馈和战况数据。

## 功能

- 四种职业：裂锋者（近战）、游弦者（远程）、飞梭者（远程）、晶杖者（远程）。
- 三个预设场景：暮色遗迹、霜铸高塔、熔核工坊。
- 地面、单向平台、绳梯、墙体、出生点和带独立巡逻参数的怪物全部由场景配置生成。
- 左右移动、上下攀爬、跳跃、持续攻击、单步推进、连续运行和随时重置。
- 角色站立、空中、攀爬三种姿态，以及坐标、朝向和生命值展示。
- 近战 10 点 / 远程 7 点伤害，250ms 攻击冷却，朝向前方矩形索敌。
- 远程职业近身目标优先使用近战，否则才进行远程攻击。
- 连续近战在 1000ms 内排除最近命中的目标，过期后重新允许。
- 攻击、命中、落空、击杀和接触伤害事件全部入库展示。
- 每个怪物默认每步移动 2 单位、以出生点为中心左右巡逻 64 单位；场景可覆盖速度和半径。
- 怪物巡逻边界在生成时自动夹紧到可站立平台内，遇边界、墙体或地面边缘立即转向，不穿墙、不坠落。
- 接触伤害每秒 10 点；多怪同时重叠仍只扣一次，并产生红色飘字与事件。
- 生命归零后角色死亡、模拟冻结；重置后恢复完整初始状态。

## 快速启动

要求 Python 3.15、Node.js 20+。

### 1. 安装后端

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
```

### 2. 开发模式

终端 A：

```powershell
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

终端 B：

```powershell
cd frontend
npm install
npm run dev
```

打开 <http://127.0.0.1:5173>。Vite 会将 `/api` 代理到 `127.0.0.1:8000`。

### 3. 单服务运行

```powershell
cd frontend
npm install
npm run build
cd ..\backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

构建产物位于 `frontend/dist`，FastAPI 会自动托管它。打开 <http://127.0.0.1:8000> 即可游戏，API 文档位于 <http://127.0.0.1:8000/docs>。

也可以直接运行：

```powershell
.\start.ps1          # 使用已安装依赖与已构建前端启动单服务
.\start.ps1 -Dev     # 同时启动 API 与 Vite 开发服务器
```

## 操作

| 操作 | 按键 |
| --- | --- |
| 左 / 右移动 | `A` / `D` 或 `←` / `→` |
| 向上 / 向下攀爬 | `W` / `S` 或 `↑` / `↓` |
| 跳跃 | `Space` |
| 持续攻击 | `J`（同时支持 `F`、`X`） |

攻击按住即可按 250ms 节拍执行；松开后停止。当前按住的按键会同时显示在画布 HUD 与右侧输入矩阵中。

## 固定步长顺序

每个 `50ms` 步严格按以下顺序执行：

1. 时间推进、过期特效清理与近战排除窗口清理。
2. 跳跃意图与绳梯吸附/脱离。
3. 角色水平/垂直移动、单向平台碰撞和怪物巡逻。
4. 攻击冷却、朝向矩形索敌、伤害、击杀和事件结算。
5. 角色与存活怪物的接触检测、每秒伤害、死亡和重置状态。

关键常量：

- 水平移动：`8` 单位/步
- 跳跃初速度：`24`
- 重力：`-2`/步
- 攀爬：`4` 单位/步
- 攻击冷却：`250ms`
- 近战伤害：`10`，远程伤害：`7`
- 近战目标排除：`1000ms`
- 接触伤害：`10/秒`
- 默认怪物速度：`2` 单位/步
- 默认巡逻半径：出生点左右各 `64` 单位

平台为单向平台：只会在角色从上方下落且脚底跨过平台上表面时阻挡，水平穿过平台边缘不会被阻挡。绳梯吸附后角色横向对齐梯心，并以每步 4 单位上下移动；跳跃或水平输入会脱离。

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查 |
| `GET` | `/api/game/meta` | 职业、场景及按键元数据 |
| `GET` | `/api/game/config/rules` | 规则常量 |
| `POST` | `/api/game/sessions` | 创建对局：`{profession_id, scene_id}` |
| `GET` | `/api/game/sessions/{id}` | 读取当前完整状态 |
| `POST` | `/api/game/sessions/{id}/step` | 推进：`{keys, steps}`，`steps` 为 1–120 |
| `POST` | `/api/game/sessions/{id}/reset` | 精确恢复场景初始状态 |
| `DELETE` | `/api/game/sessions/{id}` | 删除会话 |

`step` 会返回完整状态，包括角色、怪物、平台、绳梯、统计、事件、飘字和攻击特效。对相同初始会话执行相同操作序列，返回的模拟状态完全一致；会话 ID 仅用于定位对局。

## 项目结构

```text
backend/
  app/
    engine.py      # 确定性固定步长引擎
    models.py      # Pydantic 状态与请求模型
    scenes.py      # 四种职业、三个场景、怪物种子
    main.py        # FastAPI 路由、内存会话与前端静态托管
  tests/
    test_engine.py # 规则、确定性及 API 测试
frontend/
  src/
    App.tsx        # 控制台 UI、输入管理与模拟驱动
    game/
      CanvasGame.tsx
      renderer.ts  # Canvas 2D 场景与角色/怪物绘制
    api.ts
    types.ts
    styles.css
  dist/            # 已构建的生产前端
```

## 验证

```powershell
cd backend
python -m pytest -q

cd ..\frontend
npm run build
```

后端测试覆盖：四种职业 × 三个场景初始化、8 单位横移、24/22 跳跃与重力、单向平台、4 单位攀爬、近战/远程伤害、远程近身优先、250ms 冷却、近战目标排除、击杀、反向攻击、落空、接触伤害、死亡与重置、怪物边界/墙体、巡逻夹紧、确定性以及 API 生命周期。

## 说明

- 会话保存在后端进程内存中，适合演示与单机运行；重启服务后需重新创建对局。
- 前端不依赖外部图片或字体资源，所有场景和角色均使用 Canvas 矢量绘制。
- `frontend/dist` 是当前已验证的构建产物；修改前端后请重新运行 `npm run build`。