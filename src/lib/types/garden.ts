export type AuthType = 'google' | 'guest' | 'admin';
export type UserRole = 'user' | 'admin';

export type ActivityTargetType = 'sub_goal' | 'hobby';
export type DiaryWeather = 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'foggy';

export type LedgerFlowType = 'income' | 'expense';
export type LedgerCategory = 'goal' | 'hobby' | 'living' | 'etc';
export type LedgerLinkedType = 'none' | 'life_goal' | 'sub_goal' | 'hobby_flower';
export type LedgerSource = 'manual' | 'activity_auto';

export type VisitorGroup = 'growth' | 'weather';
export type VisitorCategory = 'insect' | 'animal' | 'bird' | 'snail' | 'amphibian';

export type GrowthStage = 1 | 2 | 3 | 4 | 5;
export type BranchSlot = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface Profile {
  id: string;
  nickname: string;
  auth_type: AuthType;
  role: UserRole;
  guest_pin_hash: string | null;
  wardrobe_style: string;
  garden_theme: string;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface LifeGoal {
  id: string;
  user_id: string;
  title: string;
  description: string;
  tree_species: string;
  target_hours: number;
  logged_minutes: number;
  bonus_amount: number;
  progress: number;
  growth_stage: GrowthStage;
  status: "active" | "archived";
  completed_at: string | null;
  archived_at: string | null;
  archive_note_title: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubGoal {
  id: string;
  user_id: string;
  life_goal_id: string;
  title: string;
  target_hours: number;
  logged_minutes: number;
  bonus_amount: number;
  progress: number;
  branch_slot: BranchSlot;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface HobbyFlower {
  id: string;
  user_id: string;
  title: string;
  flower_type: string;
  garden_slot: string;
  slot_x?: number | null;
  is_planted?: boolean;
  planted_at?: string | null;
  target_hours: number;
  logged_minutes: number;
  bonus_amount: number;
  progress: number;
  growth_stage: GrowthStage;
  status: "active" | "archived";
  completed_at: string | null;
  archived_at: string | null;
  archive_note_title: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  target_type: ActivityTargetType;
  target_id: string;
  life_goal_id: string | null;
  minutes: number;
  note: string;
  detected_amount: number | null;
  logged_at: string;
  created_at: string;
}

export interface Diary {
  id: string;
  user_id: string;
  content: string;
  weather: DiaryWeather;
  ai_comment: string;
  diary_date: string;
  created_at: string;
}

export interface Ledger {
  id: string;
  user_id: string;
  flow_type: LedgerFlowType;
  category: LedgerCategory;
  linked_type: LedgerLinkedType;
  linked_id: string | null;
  source: LedgerSource;
  amount: number;
  memo: string;
  spent_at: string;
  created_at: string;
}

export interface GardenVisitor {
  id: string;
  user_id: string;
  species_code: string;
  species_name: string;
  visitor_group: VisitorGroup;
  trigger_key: string;
  category: VisitorCategory;
  is_unlocked: boolean;
  unlocked_at: string | null;
  created_at: string;
}
