import { LogLevel, Logger, Settings, importer } from '@coderline/alphatab/core'

Logger.logLevel = LogLevel.None

export const SCORE_FILE = /\.(gp|gp3|gp4|gp5|gpx)$/i

export function readScore(file, bytes) {
  let score
  try {
    score = importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes), new Settings())
  } catch (error) {
    throw new Error(`${file}: not a readable Guitar Pro file (${error.message})`)
  }
  const { title, subTitle, artist, album, words, music, tab } = score
  return { title, subtitle: subTitle, artist, album, words, music, tab, tracks: score.tracks.map((track) => track.name).filter(Boolean) }
}
