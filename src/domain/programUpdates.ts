import type { AppState } from './types'
import { programById, previousTemplateIds } from '../data/programs'

// Update only unstarted slots. A session keeps its original recipe for its
// entire lifetime, including reload, completion, history and backup import.
export function updateUpcomingPrograms(state:AppState):boolean {
  let changed=false
  for(const enrollment of state.enrollments){
    if(enrollment.status!=='active')continue
    const program=programById[enrollment.programId]
    if(!program)continue
    for(const scheduled of enrollment.scheduledWorkouts){
      if(scheduled.status!=='upcoming'||scheduled.sessionId)continue
      const recipe=program.workoutTemplates[(scheduled.sequence-1)%program.workoutsPerWeek]!
      if(previousTemplateIds[recipe.id]===scheduled.workoutTemplateId){scheduled.workoutTemplateId=recipe.id;changed=true}
    }
  }
  return changed
}
