export type Pose = "standing" | "air" | "climbing";
export type AttackStyle = "blade" | "bow" | "shuriken" | "crystal";
export type AttackMode = "melee" | "ranged";
export type EventTone = "hit" | "miss" | "kill" | "danger" | "system";
export type EventType =
  | "attack_hit"
  | "attack_miss"
  | "attack_kill"
  | "contact_damage"
  | "player_down"
  | "scene_reset"
  | "class_switch";

export interface KeyState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  attack: boolean;
}

export interface Palette {
  sky_top: string;
  sky_bottom: string;
  horizon: string;
  haze: string;
  ground: string;
  ground_edge: string;
  platform: string;
  platform_edge: string;
  accent: string;
  accent_soft: string;
  ink: string;
  far: string;
  mid: string;
  particle: string;
}

export interface Surface {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: "ground" | "platform";
}

export interface Ladder {
  id: string;
  name: string;
  x: number;
  top: number;
  bottom: number;
  width: number;
}

export interface MonsterSpawn {
  id: string;
  name: string;
  archetype: "hound" | "brute" | "wisp" | "sentinel";
  x: number;
  surface_id: string;
  max_hp: number;
  speed: number;
  patrol_radius: number;
  facing: -1 | 1;
  tint: string;
}

export interface PlayerClass {
  id: string;
  name: string;
  romanized: string;
  epithet: string;
  description: string;
  archetype: "melee" | "ranged";
  attack_style: AttackStyle;
  accent: string;
  glow: string;
  melee_reach: number;
  ranged_reach: number;
  melee_height: number;
  ranged_height: number;
  max_hp: number;
  move_speed: number;
  jump_velocity: number;
  gravity: number;
  climb_speed: number;
  melee_damage: number;
  ranged_damage: number;
  attack_cooldown_ms: number;
  body_width: number;
  body_height: number;
  signature: string;
}

export interface SceneDefinition {
  id: string;
  chapter: string;
  name: string;
  subtitle: string;
  description: string;
  width: number;
  height: number;
  spawn_x: number;
  spawn_surface_id: string;
  palette: Palette;
  surfaces: Surface[];
  ladders: Ladder[];
  monsters: MonsterSpawn[];
  lore: string[];
}

export interface MonsterState {
  id: string;
  name: string;
  archetype: "hound" | "brute" | "wisp" | "sentinel";
  x: number;
  y: number;
  facing: -1 | 1;
  dir: -1 | 1;
  hp: number;
  max_hp: number;
  alive: boolean;
  speed: number;
  patrol_radius: number;
  patrol_left: number;
  patrol_right: number;
  surface_id: string;
  home_x: number;
  width: number;
  height: number;
  tint: string;
  last_hit_at_ms: number | null;
}

export interface PlayerState {
  x: number;
  y: number;
  vy: number;
  facing: -1 | 1;
  hp: number;
  max_hp: number;
  alive: boolean;
  grounded: boolean;
  climbing: boolean;
  ladder_id: string | null;
  pose: Pose;
  surface_id: string | null;
  attack_flash: number;
  hurt_flash: number;
  attack_cooldown_remaining_ms: number;
}

export interface GameStats {
  attacks: number;
  hits: number;
  misses: number;
  kills: number;
  contact_ticks: number;
  damage_dealt: number;
  damage_taken: number;
}

export interface GameEvent {
  id: number;
  time_ms: number;
  type: EventType;
  message: string;
  damage: number | null;
  target_id: string | null;
  target_name: string | null;
  mode: AttackMode | null;
  x: number | null;
  y: number | null;
  tone: EventTone;
}

export interface WorldRules {
  fixed_step_ms: number;
  contact_damage_per_second: number;
  gravity_per_step: number;
  move_per_step: number;
  jump_velocity: number;
  climb_per_step: number;
  melee_damage: number;
  ranged_damage: number;
  melee_lockout_ms: number;
}

export interface GameSnapshot {
  game_id: string;
  scene: SceneDefinition;
  player_class: PlayerClass;
  player: PlayerState;
  monsters: MonsterState[];
  stats: GameStats;
  events: GameEvent[];
  step_index: number;
  time_ms: number;
  keys: KeyState;
  pressed_labels: string[];
  world: WorldRules;
  attack_ready: boolean;
  contact_active: boolean;
  deterministic_seed: number;
}

export interface CatalogResponse {
  classes: PlayerClass[];
  scenes: SceneDefinition[];
}

export const EMPTY_KEYS: KeyState = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  attack: false,
};