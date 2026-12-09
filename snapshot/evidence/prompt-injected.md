You are an independent implementation worker in round 1.

Complete the user's task from start to finish in the current workspace. Work
autonomously, inspect existing files before changing them, implement the
required deliverables, and verify your own work before finishing. Do not ask
the user questions. Keep all deliverables inside the current workspace.

The text inside the requirements block is the authoritative user requirement.

<USER_REQUIREMENTS_19fbcdb7ca33ab9c8a0d>
二维平台动作游戏模拟器
技术栈： Python 3.15 + FastAPI + Pydantic；React + TypeScript + Vite + Canvas 2D。

总述： 请实现一个二维平台动作游戏，包含游戏逻辑和可视化界面，支持场景切换、角色操作、移动、碰撞和战斗。

功能需求：
- 提供裂锋者、游弦者、飞梭者和晶杖者四种职业，每种职业具有不同的近战或远程攻击方式。
- 提供多个预设场景，包含地面、单向平台、绳梯、角色出生点和怪物，并支持随时重置。
- 支持左右、上下、跳跃和攻击操作，并显示当前按住的按键。
- 按 50ms 固定步长推进游戏，每一步依次处理时间、跳跃、移动碰撞、攻击判定和接触伤害结算。
- 角色每步水平移动 8 个单位；跳跃初速度为 24，重力为每步 -2。
- 平台只阻挡角色从上方下降；角色与绳梯距离足够近时允许吸附，并以每步 4 个单位攀爬。
- 显示角色站立、空中和攀爬三种姿态，并正确展示角色位置、朝向和生命值。
- 按住攻击键时按 250ms 冷却执行攻击，近战伤害为 10，远程伤害为 7。
- 远程职业优先攻击近身目标，近战目标不存在时才进行远程攻击。
- 角色只攻击朝向前方矩形区域内的怪物，多个目标优先选择距离最近者。
- 连续近战时排除最近命中的怪物，并在 1000ms 后重新允许攻击该目标。
- 显示怪物位置、生命值和血量条，怪物死亡后退出后续索敌。
- 展示攻击次数、命中次数、击杀次数和攻击事件，并区分命中、落空和击杀。
- 使用画布展示场景，提供职业与场景切换、重置、单步推进和连续运行控制。
- 相同初始状态和操作序列必须得到完全一致的游戏结果。
- 在移动与攻击结算后检测角色和存活怪物的碰撞矩形，若发生重叠且怪物未被击杀，则角色每秒扣除 10 点生命值，多个怪物同时重叠时只扣除一次；生命值归零后角色死亡，重置场景后恢复，并记录接触伤害事件和显示红色伤害飘字。
- 每个怪物默认以每步 2 个单位左右移动，巡逻范围以出生点为中心左右各 64 个单位；场景配置可为不同怪物单独覆盖移动速度和巡逻范围。生成场景时自动将巡逻区域限制在可站立的地面或平台内，怪物到达巡逻边界或前方受阻时立即转向，不能穿墙或坠落，死亡后停止移动。

</USER_REQUIREMENTS_19fbcdb7ca33ab9c8a0d>

Final response requirements:
- State what you changed and where the deliverables are.
- Report verification commands or checks you ran and their outcomes.
- Call out any remaining limitation truthfully.
