export type Equipment = 'barbell' | 'dumbbell' | 'bodyweight'
export type Effort = 'easy' | 'normal' | 'hard' | 'failed' | 'pain'
export type Phase = 'warmup' | 'exercise' | 'rest' | 'assessment' | 'summary'
export interface Exercise {
  id: string; name: string; englishName: string; description: string
  instructions: string[]; commonMistakes: string[]; primaryMuscles: string[]; secondaryMuscles: string[]
  equipment: Equipment; difficulty: 'начальный' | 'средний'; media: string | null
  measurementType: 'reps' | 'seconds'; unilateral: boolean
  weightMode: 'barbell' | 'one-dumbbell' | 'two-dumbbells' | 'bodyweight'
}
export interface WorkoutExercise {
  exerciseId: string; sets: number; minReps: number; maxReps: number; durationSeconds?: number
  restSeconds: number; progressionType: 'double' | 'reps' | 'time'; order: number
}
export interface WorkoutTemplate {
  id: string; name: string; description: string; muscleGroups: string[]
  exercises: WorkoutExercise[]; estimatedDuration: number; durationEstimate?: 'detailed'
}
export interface Program {
  id: string; name: string; description: string; difficulty: string; durationWeeks: number
  workoutsPerWeek: number; equipment: Equipment[]; workoutTemplates: WorkoutTemplate[]
  schedule: number[]; progressionRules: string; fixedSchedule?: boolean
}
export interface ScheduledWorkout {
  id: string; date: string; week: number; sequence: number; workoutTemplateId: string
  status: 'upcoming' | 'completed' | 'partial'; sessionId?: string
}
export interface ProgramEnrollment {
  id: string; programId: string; startedAt: string; currentWeek: number; currentWorkout: number
  status: 'active' | 'completed' | 'archived'; scheduledWorkouts: ScheduledWorkout[]
}
export interface SetResult {
  id: string; exerciseId: string; setNumber: number; targetReps: number; actualReps: number
  actualRepsRight?: number; weight: number; duration: number; effort?: Effort
  completed: boolean; skipped: boolean; isWarmup: boolean
  isExtra?: boolean
}
export interface ExerciseResult {
  exerciseId: string; targetReps: number; workingWeight: number; sets: number; minReps: number; maxReps: number
  previousWeight: number | null; restSeconds: number; needsWarmup: boolean; results: SetResult[]
  effort?: Effort; recommendation: string; failures: number
  plannedSets?: number; plannedWorkingWeight?: number; extraEffort?: Effort
}
export interface WorkoutSession {
  id: string; enrollmentId?: string; scheduledId?: string; workoutTemplateId: string
  kind?: 'quick'
  startedAt: string; finishedAt?: string; duration: number; status: 'active' | 'completed' | 'partial'
  exerciseResults: ExerciseResult[]; currentExerciseIndex: number; currentSetIndex: number
  activePhase: Phase; restEndsAt: number | null; restRemaining: number | null
  phaseEndsAt: number | null; warmupIndex: number; paused: boolean; pausedAt: number | null
  pausedMs: number; draftReps: number; draftRight: number; draftWeight: number
  setEndsAt: number | null; setRemaining: number | null
  summaryStartedAt?: number
  summaryTimeEstimated?: boolean
}
export interface EquipmentSettings {
  barbellWeight: number; availablePlates: { weight: number; count: number }[]
  availableDumbbellWeights: number[]; weightUnit: 'kg' | 'lb'
}
export interface Settings extends EquipmentSettings {
  language?: 'ru' | 'en'
  bodyProfile?: BodyProfile
  weightReminderDays?: number
  bodyReminderSnoozedUntil?: string
  configured: boolean; preferredDays: number[]; sound: boolean; voice: boolean
  theme: 'dark' | 'light'; initialWeights: Record<string, number>
  equipmentPresetId?: 'wb-26703378' | 'custom'
}
export interface BodyProfile { heightCm: number; age: number; updatedOn: string }
export interface ProgramBodySetup { heightCm: number; age: number; weightKg: number }
export interface BodyMeasurement { id: string; date: string; weight: number }
export interface AppState {
  schemaVersion: 1; revision: number; settings: Settings
  enrollments: ProgramEnrollment[]; sessions: WorkoutSession[]; measurements: BodyMeasurement[]
}
