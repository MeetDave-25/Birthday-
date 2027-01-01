export type Category = 'fitness' | 'boxing' | 'mental' | 'development'
export type Tracker = 'exercise' | 'boxing' | 'meditation' | 'breathing' | 'general'
export type Unit = 'reps' | 'minutes' | 'seconds' | 'sets' | 'pages' | 'times'
export type Level = 'beginner' | 'foundation' | 'intermediate' | 'advanced'
export type ReminderKey = 'workout' | 'boxing' | 'meditation' | 'review'
export type Reminders = Partial<Record<ReminderKey, { on: boolean; time: string }>>

export interface Profile { user_id: string; display_name: string | null }
export interface Settings { user_id: string; start_date: string; timezone: string; reminders: Reminders }
export interface Activity {
  id: string; name: string; category: Category; tracker: Tracker; skill: string | null
  unit: Unit; target_qty: number; is_priority: boolean; sort_order: number; archived_at: string | null
}
export interface DailyLog {
  id: string; activity_id: string; log_date: string; target_qty: number; unit: Unit
  is_priority: boolean; actual_qty: number | null; completed: boolean; notes: string | null
}
export interface ExerciseRecord {
  id: string; activity_id: string; record_date: string; reps: number | null; sets: number | null
  set_values: number[] | null; duration_seconds: number | null
}
export interface BoxingRecord {
  id: string; activity_id: string; record_date: string; skill: string; minutes: number; confidence: number | null
}
export interface MeditationRecord {
  id: string; activity_id: string; record_date: string; kind: 'meditation' | 'breathing'
  minutes: number; sessions: number; set_values: number[] | null
}
export interface BoxingLevel { id: string; skill: string; level: Level; set_on: string; created_at: string }
export interface Review {
  id: string; review_date: string; accomplished: string | null; missed: string | null
  learned: string | null; feeling: string | null; improve: string | null
}
export interface RestDay { rest_date: string }

export interface Data {
  profiles: Profile[]
  user_settings: Settings[]
  activities: Activity[]
  daily_logs: DailyLog[]
  exercise_records: ExerciseRecord[]
  boxing_records: BoxingRecord[]
  meditation_records: MeditationRecord[]
  boxing_levels: BoxingLevel[]
  daily_reviews: Review[]
  rest_days: RestDay[]
}
export type DayPayload = Pick<Data, 'daily_logs' | 'exercise_records' | 'boxing_records' | 'meditation_records'>

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'fitness', label: 'Physical fitness' },
  { id: 'boxing', label: 'Boxing training' },
  { id: 'mental', label: 'Mental fitness' },
  { id: 'development', label: 'Personal development' },
]
export const LEVELS: { id: Level; label: string }[] = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'foundation', label: 'Foundation' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
]
