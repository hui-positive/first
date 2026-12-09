from __future__ import annotations

from .models import (
    Ladder,
    MonsterSpawn,
    MonsterState,
    Palette,
    PlayerClass,
    SceneDefinition,
    Surface,
)


PLAYER_CLASSES: list[PlayerClass] = [
    PlayerClass(
        id="riftblade",
        name="裂锋者",
        romanized="RIFTBADE",
        epithet="断界重刃",
        description="以巨刃撕开近身防线。宽幅横扫、伤害最高，适合贴脸压制。",
        archetype="melee",
        attack_style="blade",
        accent="#ffb15c",
        glow="#ff7b3d",
        melee_reach=78,
        ranged_reach=0,
        melee_height=76,
        attack_cooldown_ms=250,
        signature="裂界横扫 · 近战 10",
    ),
    PlayerClass(
        id="stringwalker",
        name="游弦者",
        romanized="STRINGWALKER",
        epithet="逐风弓弦",
        description="近身时以弓弦割击，目标拉开距离后射出贯穿箭矢。",
        archetype="ranged",
        attack_style="bow",
        accent="#76e1d1",
        glow="#32b9c8",
        melee_reach=46,
        ranged_reach=390,
        melee_height=70,
        ranged_height=78,
        signature="逐风箭 · 远程 7",
    ),
    PlayerClass(
        id="shuttler",
        name="飞梭者",
        romanized="SHUTTLER",
        epithet="折光双梭",
        description="双梭近斩与回旋飞刃交替，中距离火力持续而轻快。",
        archetype="ranged",
        attack_style="shuriken",
        accent="#ffd36b",
        glow="#f09a45",
        melee_reach=52,
        ranged_reach=255,
        melee_height=70,
        ranged_height=84,
        signature="折光回旋 · 远程 7",
    ),
    PlayerClass(
        id="crystalist",
        name="晶杖者",
        romanized="CRYSTALIST",
        epithet="棱光术士",
        description="晶杖近端爆闪，或在更远处凝成棱光贯穿敌人。",
        archetype="ranged",
        attack_style="crystal",
        accent="#c7a8ff",
        glow="#8b6df2",
        melee_reach=58,
        ranged_reach=320,
        melee_height=74,
        ranged_height=86,
        signature="棱光迸射 · 远程 7",
    ),
]

CLASSES_BY_ID = {item.id: item for item in PLAYER_CLASSES}


EMBER_PALETTE = Palette(
    sky_top="#120f18",
    sky_bottom="#71352c",
    horizon="#d57b47",
    haze="#9d4d37",
    ground="#1b171e",
    ground_edge="#ef9b5e",
    platform="#29212c",
    platform_edge="#f5b16f",
    accent="#f5aa5d",
    accent_soft="#754233",
    ink="#f8ead7",
    far="#2c2130",
    mid="#412a31",
    particle="#ffc27c",
)

MIRROR_PALETTE = Palette(
    sky_top="#06151c",
    sky_bottom="#174450",
    horizon="#55aca8",
    haze="#2d777c",
    ground="#0c2027",
    ground_edge="#80dfcc",
    platform="#183039",
    platform_edge="#a0efdb",
    accent="#6bdace",
    accent_soft="#245d61",
    ink="#e2fbf4",
    far="#102b36",
    mid="#173d49",
    particle="#9af6e6",
)

FROST_PALETTE = Palette(
    sky_top="#101522",
    sky_bottom="#384c6e",
    horizon="#9cb6d3",
    haze="#687e9d",
    ground="#141a27",
    ground_edge="#b7d9ef",
    platform="#243044",
    platform_edge="#dfefff",
    accent="#a6d8ff",
    accent_soft="#405a77",
    ink="#edf7ff",
    far="#202c40",
    mid="#2b3c56",
    particle="#d6ecff",
)


SCENES: list[SceneDefinition] = [
    SceneDefinition(
        id="ember-frontier",
        chapter="章一 · 余烬边境",
        name="余烬边境",
        subtitle="EMBER FRONTIER",
        description="旧铸炉仍在地底呼吸。踏过悬台与绳梯，净化失控的炉卫。",
        spawn_x=120,
        spawn_surface_id="ash-ground",
        palette=EMBER_PALETTE,
        surfaces=[
            Surface(id="ash-ground", name="熔灰地面", x=0, y=92, width=1200, height=82, kind="ground"),
            Surface(id="ash-p1", name="冷却悬台", x=190, y=250, width=300, height=24, kind="platform"),
            Surface(id="ash-p2", name="风箱平台", x=640, y=215, width=320, height=24, kind="platform"),
            Surface(id="ash-p3", name="高炉边缘", x=1000, y=330, width=160, height=22, kind="platform"),
            Surface(id="ash-p4", name="断梁", x=505, y=390, width=145, height=20, kind="platform"),
        ],
        ladders=[
            Ladder(id="ash-l1", name="西侧绳梯", x=330, top=250, bottom=92, width=42),
            Ladder(id="ash-l2", name="风箱绳梯", x=790, top=215, bottom=92, width=42),
            Ladder(id="ash-l3", name="高炉吊索", x=1070, top=330, bottom=92, width=40),
        ],
        monsters=[
            MonsterSpawn(id="cinder-hound", name="烬牙", archetype="hound", x=470, surface_id="ash-ground", max_hp=30, speed=2.4, patrol_radius=125, facing=-1, tint="#e17d58"),
            MonsterSpawn(id="ash-sentinel", name="灰烬哨兵", archetype="sentinel", x=285, surface_id="ash-p1", max_hp=40, speed=1.45, patrol_radius=82, facing=1, tint="#d8a05b"),
            MonsterSpawn(id="ember-wisp", name="炉心游魂", archetype="wisp", x=760, surface_id="ash-p2", max_hp=22, speed=2.0, patrol_radius=64, facing=-1, tint="#ffb169"),
            MonsterSpawn(id="iron-brute", name="铁砧巨像", archetype="brute", x=1035, surface_id="ash-ground", max_hp=50, speed=1.65, patrol_radius=145, facing=-1, tint="#b96845"),
            MonsterSpawn(id="spark-wisp", name="飞溅星火", archetype="wisp", x=560, surface_id="ash-p4", max_hp=18, speed=1.8, patrol_radius=52, facing=1, tint="#f6cc73"),
        ],
        lore=["炉火未熄", "绳梯可吸附", "单向平台可从下方穿过"],
    ),
    SceneDefinition(
        id="mirror-tide",
        chapter="章二 · 镜潮遗迹",
        name="镜潮遗迹",
        subtitle="MIRROR TIDE",
        description="潮水退去后，镜面般的遗迹浮出水面。断桥之间只余一线踏脚处。",
        spawn_x=96,
        spawn_surface_id="tide-west",
        palette=MIRROR_PALETTE,
        surfaces=[
            Surface(id="tide-west", name="西岸残台", x=0, y=100, width=670, height=76, kind="ground"),
            Surface(id="tide-east", name="东岸镜台", x=790, y=100, width=410, height=76, kind="ground"),
            Surface(id="tide-p1", name="回声平台", x=125, y=248, width=270, height=22, kind="platform"),
            Surface(id="tide-p2", name="折镜高台", x=450, y=330, width=230, height=22, kind="platform"),
            Surface(id="tide-p3", name="潮纹悬台", x=855, y=238, width=250, height=22, kind="platform"),
            Surface(id="tide-p4", name="断镜", x=710, y=390, width=160, height=20, kind="platform"),
        ],
        ladders=[
            Ladder(id="tide-l1", name="回声绳梯", x=252, top=248, bottom=100, width=42),
            Ladder(id="tide-l2", name="镜台垂索", x=995, top=238, bottom=100, width=42),
        ],
        monsters=[
            MonsterSpawn(id="tide-hound", name="潮蚀猎犬", archetype="hound", x=520, surface_id="tide-west", max_hp=32, speed=2.15, patrol_radius=96, facing=-1, tint="#6ec7c2"),
            MonsterSpawn(id="echo-sentinel", name="回声守卫", archetype="sentinel", x=205, surface_id="tide-p1", max_hp=38, speed=1.4, patrol_radius=78, facing=1, tint="#8fded1"),
            MonsterSpawn(id="mirror-wisp", name="镜潮游魂", archetype="wisp", x=548, surface_id="tide-p2", max_hp=24, speed=2.05, patrol_radius=62, facing=-1, tint="#6ff4e2"),
            MonsterSpawn(id="deep-brute", name="渊镜巨像", archetype="brute", x=1020, surface_id="tide-east", max_hp=54, speed=1.5, patrol_radius=128, facing=-1, tint="#3e8f96"),
        ],
        lore=["断岸可跳跃", "高台优先", "镜潮会记住每一次出手"],
    ),
    SceneDefinition(
        id="frost-spire",
        chapter="章三 · 霜庭钟塔",
        name="霜庭钟塔",
        subtitle="FROSTSPIRE",
        description="钟声冻结在半空。沿冰索攀上钟塔，在最高处终结巡夜的霜卫。",
        spawn_x=94,
        spawn_surface_id="frost-ground",
        palette=FROST_PALETTE,
        surfaces=[
            Surface(id="frost-ground", name="霜庭地面", x=0, y=82, width=1200, height=86, kind="ground"),
            Surface(id="frost-p1", name="西钟台", x=85, y=215, width=310, height=22, kind="platform"),
            Surface(id="frost-p2", name="中庭高台", x=470, y=310, width=260, height=22, kind="platform"),
            Surface(id="frost-p3", name="东钟台", x=810, y=215, width=310, height=22, kind="platform"),
            Surface(id="frost-p4", name="钟顶残台", x=500, y=430, width=200, height=20, kind="platform"),
        ],
        ladders=[
            Ladder(id="frost-l1", name="西侧冰索", x=205, top=215, bottom=82, width=40),
            Ladder(id="frost-l2", name="钟心冰索", x=600, top=310, bottom=82, width=42),
            Ladder(id="frost-l3", name="东侧冰索", x=995, top=215, bottom=82, width=40),
        ],
        monsters=[
            MonsterSpawn(id="frost-hound", name="霜牙", archetype="hound", x=440, surface_id="frost-ground", max_hp=30, speed=2.3, patrol_radius=105, facing=1, tint="#8bbdda"),
            MonsterSpawn(id="bell-sentinel", name="钟庭霜卫", archetype="sentinel", x=180, surface_id="frost-p1", max_hp=42, speed=1.35, patrol_radius=78, facing=1, tint="#a9cbe3"),
            MonsterSpawn(id="rime-wisp", name="霜环游魂", archetype="wisp", x=560, surface_id="frost-p2", max_hp=26, speed=2.0, patrol_radius=70, facing=-1, tint="#d4edff"),
            MonsterSpawn(id="hoarfrost-brute", name="凝霜巨像", archetype="brute", x=1030, surface_id="frost-ground", max_hp=58, speed=1.45, patrol_radius=140, facing=-1, tint="#6f9fbe"),
            MonsterSpawn(id="spire-wisp", name="塔顶寒星", archetype="wisp", x=590, surface_id="frost-p4", max_hp=20, speed=1.85, patrol_radius=58, facing=1, tint="#dff3ff"),
        ],
        lore=["冰索可攀爬", "钟顶没有退路", "守住朝向，攻击只覆盖前方"],
    ),
]

SCENES_BY_ID = {item.id: item for item in SCENES}
DEFAULT_CLASS_ID = "riftblade"
DEFAULT_SCENE_ID = "ember-frontier"


MONSTER_BODIES = {
    "hound": (48.0, 34.0),
    "brute": (54.0, 50.0),
    "wisp": (36.0, 38.0),
    "sentinel": (44.0, 54.0),
}


def scene_surface(scene: SceneDefinition, surface_id: str) -> Surface:
    for surface in scene.surfaces:
        if surface.id == surface_id:
            return surface
    raise ValueError(f"Unknown surface {surface_id!r} in scene {scene.id!r}")


def build_monster_states(scene: SceneDefinition) -> list[MonsterState]:
    monsters: list[MonsterState] = []
    for spawn in scene.monsters:
        surface = scene_surface(scene, spawn.surface_id)
        width, height = MONSTER_BODIES[spawn.archetype]
        margin = width / 2 + 3
        stand_left = surface.x + margin
        stand_right = surface.x + surface.width - margin
        requested_left = max(spawn.x - spawn.patrol_radius, stand_left)
        requested_right = min(spawn.x + spawn.patrol_radius, stand_right)
        if requested_left > requested_right:
            requested_left = requested_right = min(max(spawn.x, stand_left), stand_right)
        clamped_x = min(max(spawn.x, requested_left), requested_right)
        monsters.append(
            MonsterState(
                id=spawn.id,
                name=spawn.name,
                archetype=spawn.archetype,
                x=clamped_x,
                y=surface.y,
                facing=spawn.facing,
                dir=spawn.facing,
                hp=spawn.max_hp,
                max_hp=spawn.max_hp,
                speed=spawn.speed,
                patrol_radius=spawn.patrol_radius,
                patrol_left=requested_left,
                patrol_right=requested_right,
                surface_id=surface.id,
                home_x=clamped_x,
                width=width,
                height=height,
                tint=spawn.tint,
            )
        )
    return monsters


def validate_catalog() -> None:
    if len(SCENES_BY_ID) != len(SCENES):
        raise ValueError("Scene ids must be unique")
    if len(CLASSES_BY_ID) != len(PLAYER_CLASSES):
        raise ValueError("Class ids must be unique")
    for scene in SCENES:
        scene_surface(scene, scene.spawn_surface_id)
        ids = {surface.id for surface in scene.surfaces}
        if len(ids) != len(scene.surfaces):
            raise ValueError(f"Duplicate surface id in {scene.id}")
        for spawn in scene.monsters:
            if spawn.surface_id not in ids:
                raise ValueError(f"Monster {spawn.id} references unknown surface")
        for ladder in scene.ladders:
            if ladder.top <= ladder.bottom:
                raise ValueError(f"Ladder {ladder.id} must rise upward")


validate_catalog()
