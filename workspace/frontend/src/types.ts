export type InputKey = "left" | "right" | "up" | "down" | "jump" | "attack";

export interface PlatformDefinition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: "ground" | "one_way";
  label?: string | null;
}

export interface LadderDefinition {
  id: string;
  x: number;
  bottom: number;
  top: number;
  width: number;
}

export interface SpawnPoint {
  x: number;
  y: number;
  facing: -1 | 1;
}

export interface MonsterDefinition {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  width: number;
  height: number;
  max_health: number;
}

export interface SceneTheme {
  sky_top: string;
  sky_bottom: string;
  horizon: string;
  accent: string;
  particle: string;
}

export interface SceneDefinition {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  difficulty: number;
  world_width: number;
  world_height: number;
  spawn: SpawnPoint;
  platforms: PlatformDefinition[];
  ladders: LadderDefinition[];
  monsters: MonsterDefinition[];
  theme: SceneTheme;
}

export interface ProfessionDefinition {
  id: string;
  name: string;
  code: string;
  role: string;
  description: string;
  attack_style: "melee" | "hybrid";
  melee_name: string;
  ranged_name: string | null;
  accent: string;
  secondary: string;
  melee_reach: number;
  ranged_reach: number;
  portrait_mark: string;
}

export interface MonsterState {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  width: number;
  height: number;
  health: number;
  max_health: number;
  alive: boolean;
}

export interface AttackEvent {
  seq: number;
  tick: number;
  time_ms: number;
  attack_type: "melee" | "ranged";
  attack_name: string;
  result: "hit" | "miss" | "kill";
  monster_id: string | null;
  monster_name: string | null;
  damage: number;
  target_x: number | null;
  target_y: number | null;
  distance: number | null;
  facing: -1 | 1;
  detail: string;
}

export interface CombatStats {
  attacks: number;
  hits: number;
  misses: number;
  kills: number;
  melee_hits: number;
  ranged_hits: number;
  damage_dealt: number;
}

export interface GameState {
  tick: number;
  time_ms: number;
  profession_id: string;
  scene_id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: -1 | 1;
  pose: "standing" | "airborne" | "climbing";
  grounded: boolean;
  climbing: boolean;
  health: number;
  max_health: number;
  held_keys: InputKey[];
  monsters: MonsterState[];
  stats: CombatStats;
  attack_events: AttackEvent[];
}

export interface BootstrapResponse {
  professions: ProfessionDefinition[];
  scenes: SceneDefinition[];
  step_ms: number;
  attack_cooldown_ms: number;
  melee_damage: number;
  ranged_damage: number;
}

export interface SessionResponse {
  session_id: string;
  profession: ProfessionDefinition;
  scene: SceneDefinition;
  state: GameState;
}

export interface StepResponse {
  session_id: string;
  state: GameState;
}

export interface RunStep {
  held: string[];
}