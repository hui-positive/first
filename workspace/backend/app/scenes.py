from __future__ import annotations

from .models import (
    LadderDefinition,
    MonsterDefinition,
    PlatformDefinition,
    ProfessionDefinition,
    SceneDefinition,
    SceneTheme,
    SpawnPoint,
)


PROFESSIONS: list[ProfessionDefinition] = [
    ProfessionDefinition(
        id="riftblade",
        name="裂锋者",
        code="RIFT / 01",
        role="近战突击",
        description="以高频斩击撕开近身空间，刀锋之内无人可近。",
        attack_style="melee",
        melee_name="裂空斩",
        accent="#ff7a45",
        secondary="#ffd166",
        melee_reach=100,
        ranged_reach=0,
        portrait_mark="刃",
    ),
    ProfessionDefinition(
        id="stringrunner",
        name="游弦者",
        code="STRING / 02",
        role="近远兼备",
        description="以弦刃处理贴身目标，拉开距离后转用穿透长矢。",
        attack_style="hybrid",
        melee_name="弦刃回旋",
        ranged_name="逐风矢",
        accent="#4dd7d1",
        secondary="#9af4e9",
        melee_reach=68,
        ranged_reach=360,
        portrait_mark="弦",
    ),
    ProfessionDefinition(
        id="shuttle",
        name="飞梭者",
        code="SHUTTLE / 03",
        role="中距压制",
        description="贴身时以双梭切割，脱身后射出高速回旋飞梭。",
        attack_style="hybrid",
        melee_name="双梭切",
        ranged_name="回旋梭",
        accent="#7ea8ff",
        secondary="#b8cbff",
        melee_reach=76,
        ranged_reach=280,
        portrait_mark="梭",
    ),
    ProfessionDefinition(
        id="crystal",
        name="晶杖者",
        code="CRYSTAL / 04",
        role="远程术式",
        description="晶杖近身时迸发碎晶，远处则以聚焦射线贯穿目标。",
        attack_style="hybrid",
        melee_name="碎晶迸发",
        ranged_name="聚焦晶束",
        accent="#c38bff",
        secondary="#ead4ff",
        melee_reach=62,
        ranged_reach=410,
        portrait_mark="晶",
    ),
]


SCENES: list[SceneDefinition] = [
    SceneDefinition(
        id="forgotten-gallery",
        name="遗忘回廊",
        subtitle="THE FORGOTTEN GALLERY",
        description="断裂的礼台悬在深海遗址上方，适合熟悉移动与近身节奏。",
        difficulty=1,
        spawn=SpawnPoint(x=92, y=90, facing=1),
        platforms=[
            PlatformDefinition(id="floor", x=0, y=90, width=1280, height=30, kind="ground", label="旧港地台"),
            PlatformDefinition(id="west-ledge", x=126, y=258, width=304, height=22, label="西侧残台"),
            PlatformDefinition(id="east-ledge", x=850, y=258, width=306, height=22, label="东侧残台"),
            PlatformDefinition(id="sky-bridge", x=478, y=430, width=326, height=22, label="观星桥"),
        ],
        ladders=[
            LadderDefinition(id="ladder-west", x=230, bottom=92, top=258),
            LadderDefinition(id="ladder-east", x=1016, bottom=92, top=258),
            LadderDefinition(id="ladder-sky", x=646, bottom=92, top=430),
        ],
        monsters=[
            MonsterDefinition(id="gallery-1", name="潮蚀守卫", kind="guard", x=178, y=90, max_health=20),
            MonsterDefinition(id="gallery-2", name="巡礼残影", kind="shade", x=420, y=90, max_health=30),
            MonsterDefinition(id="gallery-3", name="礁甲兽", kind="brute", x=792, y=90, width=54, height=56, max_health=40),
            MonsterDefinition(id="gallery-4", name="悬台哨兵", kind="sentinel", x=312, y=258, max_health=24),
            MonsterDefinition(id="gallery-5", name="高塔幽灵", kind="wisp", x=935, y=258, max_health=28),
            MonsterDefinition(id="gallery-6", name="回廊之主", kind="boss", x=606, y=430, width=58, height=68, max_health=50),
        ],
        theme=SceneTheme(
            sky_top="#07141c",
            sky_bottom="#102c34",
            horizon="#24515b",
            accent="#77d9d0",
            particle="#9ce9e1",
        ),
    ),
    SceneDefinition(
        id="crystal-vein",
        name="晶脉深井",
        subtitle="THE CRYSTAL VEIN",
        description="晶体沿着垂直井壁生长，绳梯是穿越高低差的关键路径。",
        difficulty=2,
        spawn=SpawnPoint(x=94, y=80, facing=1),
        platforms=[
            PlatformDefinition(id="floor", x=0, y=80, width=1280, height=30, kind="ground", label="晶屑地面"),
            PlatformDefinition(id="crystal-west", x=128, y=238, width=330, height=22, label="蓝晶台"),
            PlatformDefinition(id="crystal-mid", x=496, y=238, width=286, height=22, label="断层台"),
            PlatformDefinition(id="crystal-east", x=806, y=238, width=342, height=22, label="紫晶台"),
            PlatformDefinition(id="crystal-crown", x=474, y=396, width=332, height=22, label="冠顶"),
            PlatformDefinition(id="crystal-needle", x=960, y=506, width=214, height=18, label="悬晶针"),
        ],
        ladders=[
            LadderDefinition(id="vein-west", x=290, bottom=82, top=238),
            LadderDefinition(id="vein-mid", x=638, bottom=82, top=238),
            LadderDefinition(id="vein-east", x=1014, bottom=82, top=238),
            LadderDefinition(id="vein-crown", x=638, bottom=238, top=396),
            LadderDefinition(id="vein-needle", x=1072, bottom=238, top=506),
        ],
        monsters=[
            MonsterDefinition(id="crystal-1", name="棱镜爬兽", kind="crawler", x=194, y=80, max_health=24),
            MonsterDefinition(id="crystal-2", name="折光傀儡", kind="golem", x=416, y=80, width=50, height=58, max_health=40),
            MonsterDefinition(id="crystal-3", name="井底织影", kind="shade", x=750, y=80, max_health=28),
            MonsterDefinition(id="crystal-4", name="蓝晶守卫", kind="guard", x=364, y=238, max_health=30),
            MonsterDefinition(id="crystal-5", name="断层猎手", kind="hunter", x=540, y=238, max_health=26),
            MonsterDefinition(id="crystal-6", name="晶冠宿主", kind="boss", x=636, y=396, width=60, height=72, max_health=60),
            MonsterDefinition(id="crystal-7", name="针塔守望", kind="sentinel", x=1006, y=506, max_health=34),
        ],
        theme=SceneTheme(
            sky_top="#090b24",
            sky_bottom="#1c1642",
            horizon="#3a2e78",
            accent="#a98cff",
            particle="#d8c8ff",
        ),
    ),
    SceneDefinition(
        id="ember-foundry",
        name="熔火铸厅",
        subtitle="THE EMBER FOUNDRY",
        description="旧时代熔炉仍在运转，狭窄平台让近战与远程切换更加频繁。",
        difficulty=3,
        spawn=SpawnPoint(x=84, y=104, facing=1),
        platforms=[
            PlatformDefinition(id="floor", x=0, y=104, width=1280, height=32, kind="ground", label="铸厅地台"),
            PlatformDefinition(id="forge-west", x=88, y=270, width=322, height=22, label="熔渣台"),
            PlatformDefinition(id="forge-east", x=830, y=270, width=358, height=22, label="风箱台"),
            PlatformDefinition(id="forge-mid", x=462, y=424, width=350, height=22, label="吊梁"),
            PlatformDefinition(id="forge-high", x=236, y=550, width=288, height=18, label="熔炉顶"),
        ],
        ladders=[
            LadderDefinition(id="forge-west-ladder", x=226, bottom=106, top=270),
            LadderDefinition(id="forge-east-ladder", x=1042, bottom=106, top=270),
            LadderDefinition(id="forge-mid-ladder", x=620, bottom=106, top=424),
            LadderDefinition(id="forge-high-ladder", x=344, bottom=270, top=550),
        ],
        monsters=[
            MonsterDefinition(id="ember-1", name="炉心巡犬", kind="hunter", x=184, y=104, max_health=22),
            MonsterDefinition(id="ember-2", name="焦铁卫兵", kind="guard", x=370, y=104, width=50, height=58, max_health=38),
            MonsterDefinition(id="ember-3", name="熔渣巨兽", kind="brute", x=770, y=104, width=58, height=62, max_health=46),
            MonsterDefinition(id="ember-4", name="风箱幽灵", kind="wisp", x=310, y=270, max_health=26),
            MonsterDefinition(id="ember-5", name="梁上刺客", kind="shade", x=508, y=424, max_health=30),
            MonsterDefinition(id="ember-6", name="锻造执事", kind="boss", x=342, y=550, width=58, height=68, max_health=60),
            MonsterDefinition(id="ember-7", name="余烬哨兵", kind="sentinel", x=912, y=270, max_health=32),
        ],
        theme=SceneTheme(
            sky_top="#1a0d0a",
            sky_bottom="#35140f",
            horizon="#69301f",
            accent="#ff9b5c",
            particle="#ffd09b",
        ),
    ),
]


PROFESSION_BY_ID = {profession.id: profession for profession in PROFESSIONS}
SCENE_BY_ID = {scene.id: scene for scene in SCENES}


def get_profession(profession_id: str) -> ProfessionDefinition:
    try:
        return PROFESSION_BY_ID[profession_id]
    except KeyError as exc:
        raise ValueError(f"Unknown profession: {profession_id}") from exc


def get_scene(scene_id: str) -> SceneDefinition:
    try:
        return SCENE_BY_ID[scene_id]
    except KeyError as exc:
        raise ValueError(f"Unknown scene: {scene_id}") from exc