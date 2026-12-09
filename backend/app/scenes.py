from __future__ import annotations

from .models import (
    KeyGuide,
    Ladder,
    MonsterSpawnConfig,
    Platform,
    Profession,
    SceneConfig,
    ScenePalette,
    SceneSummary,
    Wall,
)


PROFESSIONS: dict[str, Profession] = {
    "riftblade": Profession(
        id="riftblade",
        name="裂锋者",
        epithet="RIFTBLADE",
        specialty="重刃近战",
        attack_kind="melee",
        color="#ffb15c",
        accent="#ff6b4a",
        glyph="刃",
        description="以宽幅裂刃撕开近身防线，擅长在平台间贴身压制。",
        attack_name="裂空斩",
        might=9,
        agility=5,
        control=6,
    ),
    "stringwalker": Profession(
        id="stringwalker",
        name="游弦者",
        epithet="STRINGWALKER",
        specialty="长弓游射",
        attack_kind="ranged",
        color="#79e6c5",
        accent="#55b7ff",
        glyph="弦",
        description="以灵弦贯穿远距目标，近身时切换短刃反击。",
        attack_name="流光箭",
        might=6,
        agility=9,
        control=7,
    ),
    "flyshuttle": Profession(
        id="flyshuttle",
        name="飞梭者",
        epithet="FLYSHUTTLE",
        specialty="机括连射",
        attack_kind="ranged",
        color="#f5d86c",
        accent="#ff9f43",
        glyph="梭",
        description="携带轻量机梭进行高速点射，擅长追逐与横移。",
        attack_name="追星梭",
        might=7,
        agility=10,
        control=5,
    ),
    "crystalwarden": Profession(
        id="crystalwarden",
        name="晶杖者",
        epithet="CRYSTAL WARDEN",
        specialty="晶术轰击",
        attack_kind="ranged",
        color="#b8a1ff",
        accent="#69d6ff",
        glyph="晶",
        description="凝聚晶脉能量远程轰击，近身则释放晶簇突刺。",
        attack_name="棱光爆",
        might=8,
        agility=5,
        control=10,
    ),
}


DUSK_PALETTE = ScenePalette(
    sky_top="#080d20",
    sky_bottom="#26354f",
    haze="#d98f5a",
    terrain="#151b2a",
    terrain_light="#53617a",
    accent="#ffad6b",
    ambient="embers",
)
FROST_PALETTE = ScenePalette(
    sky_top="#06141f",
    sky_bottom="#15364a",
    haze="#8ed8e8",
    terrain="#112533",
    terrain_light="#7fa9b8",
    accent="#7ee4ff",
    ambient="snow",
)
EMBER_PALETTE = ScenePalette(
    sky_top="#180b12",
    sky_bottom="#432027",
    haze="#ff8559",
    terrain="#21151a",
    terrain_light="#875044",
    accent="#ffb05c",
    ambient="ash",
)


SCENES: dict[str, SceneConfig] = {
    "dusk_ruins": SceneConfig(
        id="dusk_ruins",
        name="暮色遗迹",
        index="I",
        subtitle="DUSK RUINS / 黄昏断层",
        description="坠日余烬覆盖的旧城断面，断墙与绳梯构成高低交错的追击路线。",
        difficulty="探索",
        palette=DUSK_PALETTE,
        platforms=[
            Platform(id="ground", x=0, y=624, width=1280, height=96, kind="ground", label="遗迹地基"),
            Platform(id="dusk_p1", x=140, y=515, width=230, height=22, label="断墙"),
            Platform(id="dusk_p2", x=460, y=425, width=230, height=22, label="哨台"),
            Platform(id="dusk_p3", x=790, y=520, width=250, height=22, label="残桥"),
            Platform(id="dusk_p4", x=1085, y=395, width=150, height=22, label="钟台"),
        ],
        ladders=[
            Ladder(id="dusk_l1", x=560, y=425, width=32, height=199),
            Ladder(id="dusk_l2", x=900, y=520, width=32, height=104),
        ],
        walls=[
            Wall(id="dusk_w1", x=735, y=524, width=32, height=100),
            Wall(id="dusk_w2", x=1034, y=474, width=28, height=150),
        ],
        monsters=[
            MonsterSpawnConfig(id="dusk_m1", name="荒原蚀犬", kind="hound", floor_id="ground", center_x=340, hp=32, patrol_radius=74),
            MonsterSpawnConfig(id="dusk_m2", name="檐上猎手", kind="stalker", floor_id="dusk_p1", center_x=248, hp=28, patrol_radius=58),
            MonsterSpawnConfig(id="dusk_m3", name="残桥哨兵", kind="sentinel", floor_id="dusk_p3", center_x=912, hp=38, patrol_radius=68),
            MonsterSpawnConfig(id="dusk_m4", name="铁脊重卫", kind="brute", floor_id="ground", center_x=1150, hp=48, speed=1.4, patrol_radius=70),
        ],
    ),
    "frost_spire": SceneConfig(
        id="frost_spire",
        name="霜铸高塔",
        index="II",
        subtitle="FROST SPIRE / 极昼回廊",
        description="悬于永冻层的垂直塔廊，层层单向平台由冰纹绳梯串联。",
        difficulty="进阶",
        palette=FROST_PALETTE,
        platforms=[
            Platform(id="ground", x=0, y=624, width=1280, height=96, kind="ground", label="冰铸基座"),
            Platform(id="frost_p1", x=120, y=515, width=220, height=22, label="霜阶"),
            Platform(id="frost_p2", x=400, y=420, width=210, height=22, label="风廊"),
            Platform(id="frost_p3", x=680, y=325, width=210, height=22, label="塔冠"),
            Platform(id="frost_p4", x=960, y=455, width=220, height=22, label="观星台"),
        ],
        ladders=[
            Ladder(id="frost_l1", x=195, y=515, width=32, height=109),
            Ladder(id="frost_l2", x=475, y=420, width=32, height=95),
            Ladder(id="frost_l3", x=755, y=325, width=32, height=95),
            Ladder(id="frost_l4", x=1040, y=455, width=32, height=169),
        ],
        walls=[
            Wall(id="frost_w1", x=1112, y=544, width=30, height=80),
            Wall(id="frost_w2", x=600, y=330, width=24, height=120),
        ],
        monsters=[
            MonsterSpawnConfig(id="frost_m1", name="霜脊巡兽", kind="hound", floor_id="ground", center_x=320, hp=34, patrol_radius=80),
            MonsterSpawnConfig(id="frost_m2", name="冰阶游魂", kind="stalker", floor_id="frost_p1", center_x=224, hp=30, patrol_radius=62),
            MonsterSpawnConfig(id="frost_m3", name="风廊典卫", kind="sentinel", floor_id="frost_p2", center_x=508, hp=40, patrol_radius=56),
            MonsterSpawnConfig(id="frost_m4", name="塔冠守望", kind="warden", floor_id="frost_p3", center_x=760, hp=46, speed=1.7, patrol_radius=64),
            MonsterSpawnConfig(id="frost_m5", name="观星台哨兵", kind="brute", floor_id="frost_p4", center_x=1068, hp=42, speed=1.8, patrol_radius=62),
        ],
    ),
    "ember_works": SceneConfig(
        id="ember_works",
        name="熔核工坊",
        index="III",
        subtitle="EMBER WORKS / 熔炉下层",
        description="废弃动力炉的横向战场，狭窄落脚点与巡逻守卫带来最密集的接触风险。",
        difficulty="高压",
        palette=EMBER_PALETTE,
        platforms=[
            Platform(id="ground", x=0, y=624, width=1280, height=96, kind="ground", label="炉底钢梁"),
            Platform(id="ember_p1", x=100, y=520, width=240, height=22, label="输送带"),
            Platform(id="ember_p2", x=390, y=420, width=210, height=22, label="控制台"),
            Platform(id="ember_p3", x=650, y=320, width=210, height=22, label="炉心"),
            Platform(id="ember_p4", x=915, y=440, width=220, height=22, label="冷却架"),
            Platform(id="ember_p5", x=1160, y=300, width=104, height=22, label="排气口"),
        ],
        ladders=[
            Ladder(id="ember_l1", x=170, y=520, width=32, height=104),
            Ladder(id="ember_l2", x=450, y=420, width=32, height=100),
            Ladder(id="ember_l3", x=710, y=320, width=32, height=100),
            Ladder(id="ember_l4", x=980, y=440, width=32, height=184),
        ],
        walls=[
            Wall(id="ember_w1", x=355, y=544, width=28, height=80),
            Wall(id="ember_w2", x=870, y=544, width=30, height=80),
            Wall(id="ember_w3", x=1095, y=324, width=26, height=300),
        ],
        monsters=[
            MonsterSpawnConfig(id="ember_m1", name="炉渣猎犬", kind="hound", floor_id="ground", center_x=280, hp=34, speed=2.2, patrol_radius=90),
            MonsterSpawnConfig(id="ember_m2", name="机械监工", kind="brute", floor_id="ember_p1", center_x=218, hp=42, speed=1.6, patrol_radius=72),
            MonsterSpawnConfig(id="ember_m3", name="热流游魂", kind="stalker", floor_id="ember_p2", center_x=486, hp=32, patrol_radius=52),
            MonsterSpawnConfig(id="ember_m4", name="炉心典卫", kind="sentinel", floor_id="ember_p3", center_x=728, hp=44, speed=1.8, patrol_radius=56),
            MonsterSpawnConfig(id="ember_m5", name="冷却架守望", kind="warden", floor_id="ember_p4", center_x=1010, hp=46, patrol_radius=64),
        ],
    ),
}


KEY_GUIDES: list[KeyGuide] = [
    KeyGuide(keys=["A", "←"], label="向左移动", action="left"),
    KeyGuide(keys=["D", "→"], label="向右移动", action="right"),
    KeyGuide(keys=["W", "↑"], label="向上攀爬", action="up"),
    KeyGuide(keys=["S", "↓"], label="向下攀爬", action="down"),
    KeyGuide(keys=["SPACE"], label="跳跃", action="jump"),
    KeyGuide(keys=["J"], label="持续攻击", action="attack"),
]


def scene_summary(scene: SceneConfig) -> SceneSummary:
    return SceneSummary(
        id=scene.id,
        name=scene.name,
        index=scene.index,
        subtitle=scene.subtitle,
        description=scene.description,
        difficulty=scene.difficulty,
        palette=scene.palette,
    )


def get_profession(profession_id: str) -> Profession:
    if profession_id not in PROFESSIONS:
        raise KeyError(f"Unknown profession: {profession_id}")
    return PROFESSIONS[profession_id]


def get_scene(scene_id: str) -> SceneConfig:
    if scene_id not in SCENES:
        raise KeyError(f"Unknown scene: {scene_id}")
    return SCENES[scene_id]