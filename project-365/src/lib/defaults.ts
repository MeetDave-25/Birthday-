import type { Activity } from './types'

export type StarterActivity = Omit<Activity, 'id' | 'sort_order' | 'archived_at'>

const ex = (name: string, target_qty: number, unit: Activity['unit'] = 'reps', is_priority = false): StarterActivity =>
  ({ name, category: 'fitness', tracker: 'exercise', skill: null, unit, target_qty, is_priority })
const box = (name: string, skill: string, is_priority = false): StarterActivity =>
  ({ name, category: 'boxing', tracker: 'boxing', skill, unit: 'minutes', target_qty: 5, is_priority })

export const STARTER: StarterActivity[] = [
  ex('Bodyweight squats', 20, 'reps', true),
  ex('Wall push-ups', 10),
  ex('Regular push-ups', 5, 'reps', true),
  ex('Standing knee raises', 20),
  ex('Calf raises', 15),
  ex('Plank', 30, 'seconds', true),
  ex('Stretching', 5, 'minutes'),
  box('Fighting stance practice', 'Stance'),
  box('Defensive stance', 'Guard'),
  box('Jab practice', 'Jab', true),
  box('Cross practice', 'Cross'),
  box('Footwork', 'Footwork'),
  box('Shadowboxing', 'Shadowboxing'),
  box('Defence and movement drills', 'Defensive movement'),
  { name: 'Meditation', category: 'mental', tracker: 'meditation', skill: null, unit: 'minutes', target_qty: 5, is_priority: true },
  { name: 'Breathing exercises', category: 'mental', tracker: 'breathing', skill: null, unit: 'minutes', target_qty: 3, is_priority: false },
  { name: 'Journaling', category: 'mental', tracker: 'general', skill: null, unit: 'times', target_qty: 1, is_priority: false },
  { name: 'Reading', category: 'development', tracker: 'general', skill: null, unit: 'pages', target_qty: 10, is_priority: false },
  { name: 'Learning new skills', category: 'development', tracker: 'general', skill: null, unit: 'minutes', target_qty: 20, is_priority: false },
  { name: 'Daily planning', category: 'development', tracker: 'general', skill: null, unit: 'times', target_qty: 1, is_priority: false },
  { name: 'Reducing unnecessary screen time', category: 'development', tracker: 'general', skill: null, unit: 'times', target_qty: 1, is_priority: false },
]
export const BOXING_SKILLS = ['Stance', 'Guard', 'Jab', 'Cross', 'Footwork', 'Defensive movement', 'Shadowboxing']
