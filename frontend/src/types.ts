export type Pose = "standing" | "air" | "climbing";
export type AttackMode = "melee" | "ranged";
export type EventCategory = "hit" | "miss" | "kill" | "contact" | "system";
export type ActionKey = "left" | "right" | "up" | "down" | "jump" | "attack";

export interface ScenePalette {
  sky_top: string;
  sky_bottom: string;
  haze: string;
  terrain: string;
  terrain_light: string;
  accent: string;
  ambient: string;
}

export interface Profession {
  id: string;
  name: string;
  epithet: string;
  specialty: string;
  attack_kind: AttackMode;
  color: string;
  accent: string;
  glyph: string;
  description: string;
  attack_name: string;
  might: number;
  agility: number;
  control: number;
  melee_damage: number;
  ranged_damage: number;
  melee_range: number;
  ranged_range: number;
  attack_cooldown_ms: number;
}

export interface SceneSummary {
  id: string;
  name: string;
  index: string;
  subtitle: string;
  description: string;
  difficulty: string;
  palette: ScenePalette;
}

export interface Platform {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: "ground" | "one_way";
  label: string;
}

export interface Ladder {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Wall {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CharacterState {
  profession_id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  max_hp: number;
  facing: -1 | 1;
  vy: number;
  grounded: boolean;
  climbing: boolean;
  active_ladder_id: string | null;
  pose: Pose;
  attack_mode: AttackMode;
  alive: boolean;
  in_contact: boolean;
}

export interface MonsterState {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  max_hp: number;
  alive: boolean;
  facing: -1 | 1;
  speed: number;
  spawn_x: number;
  floor_id: string;
  patrol_left: number;
  patrol_right: number;
}

export interface GameStats {
  attacks: number;
  hits: number;
  misses: number;
  kills: number;
  damage_dealt: number;
  contact_damage_events: number;
  damage_taken: number;
}

export interface GameEvent {
  id: number;
  time_ms: number;
  category: EventCategory;
  title: string;
  detail: string;
  damage: number;
  attack_mode: AttackMode | null;
  target_id: string | null;
}

export interface FloatingText {
  id: number;
  text: string;
  kind: "damage" | "contact" | "kill" | "heal";
  x: number;
  y: number;
  created_ms: number;
  expires_ms: number;
  color: string;
}

export interface AttackEffect {
  id: number;
  mode: AttackMode;
  x: number;
  y: number;
  width: number;
  height: number;
  facing: -1 | 1;
  profession_id: string;
  color: string;
  created_ms: number;
  expires_ms: number;
  hit: boolean;
}

export interface GameState {
  session_id: string;
  scene_id: string;
  scene_name: string;
  scene_index: string;
  scene_subtitle: string;
  scene_description: string;
  difficulty: string;
  palette: ScenePalette;
  world_width: number;
  world_height: number;
  tick: number;
  time_ms: number;
  character: CharacterState;
  monsters: MonsterState[];
  platforms: Platform[];
  ladders: Ladder[];
  walls: Wall[];
  stats: GameStats;
  events: GameEvent[];
  floating_texts: FloatingText[];
  attack_effects: AttackEffect[];
  held_keys: string[];
  game_over: boolean;
  contact_active: boolean;
  next_attack_at_ms: number;
}

export interface KeyGuide {
  keys: string[];
  label: string;
  action: ActionKey;
}

export interface MetaResponse {
  title: string;
  tick_ms: number;
  world_width: number;
  world_height: number;
  professions: Profession[];
  scenes: SceneSummary[];
  key_guides: KeyGuide[];
}