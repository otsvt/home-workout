import catalog from './warmup-videos.json'
import type { ExerciseVideo } from './exerciseVideos'

// Separate from the strength exercise catalog: warm-up videos never become
// working sets, training results or progression inputs.
export const warmupVideoById:Record<string,ExerciseVideo> = catalog
