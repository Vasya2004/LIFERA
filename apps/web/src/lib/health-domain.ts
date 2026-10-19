export type HealthSource = "app" | "ai" | "apple_health" | "import";

export type BiologicalSex = "female" | "male" | "intersex" | "unspecified";

export type HealthProfile = {
  user_id: string;
  birth_date: string | null;
  biological_sex: BiologicalSex | null;
  time_zone: string | null;
  sleep_target_minutes: number | null;
  calorie_target: number | null;
  protein_target_g: number | null;
  fat_target_g: number | null;
  carbs_target_g: number | null;
  health_age_consent_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SleepSession = {
  id: string;
  user_id: string;
  sleep_day: string;
  started_at: string | null;
  ended_at: string | null;
  total_minutes: number | null;
  in_bed_minutes: number | null;
  core_minutes: number | null;
  deep_minutes: number | null;
  rem_minutes: number | null;
  awake_minutes: number | null;
  is_nap: boolean;
  source: HealthSource;
  external_id: string | null;
  note: string | null;
};

export type WellbeingEntry = {
  id: string;
  user_id: string;
  day: string;
  mood: number | null;
  stress: number | null;
  energy: number | null;
  note: string | null;
  source: HealthSource;
};

export type MindfulnessSession = {
  id: string;
  user_id: string;
  session_day: string;
  started_at: string | null;
  practice_type: string;
  duration_min: number;
  source: HealthSource;
  external_id: string | null;
  note: string | null;
};

export type HeartRateZoneMinutes = Partial<Record<"zone1" | "zone2" | "zone3" | "zone4" | "zone5", number>>;
