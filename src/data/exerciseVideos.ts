import catalog from './exercise-videos.json'

export interface ExerciseVideo {
  youtubeId: string
  title: string
  author: string
  authorUrl: string
  sourceUrl: string
  posterUrl: string
  usage: string
  retrievedAt: string
}

// Curated, fixed demonstrations. Metadata comes from the publishers' YouTube
// oEmbed responses; the clips are played only in the official embedded player.
export const exerciseVideoById: Record<string, ExerciseVideo> = catalog
