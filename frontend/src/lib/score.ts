/** Scores run 0 to 10. One scale for every page, so a color always means the same. */
export const scoreBar = (score: number) => (score >= 7.5 ? 'bg-emerald-400' : score >= 5 ? 'bg-amber-400' : 'bg-red-400')
export const scoreText = (score: number) => (score >= 7.5 ? 'text-emerald-400' : score >= 5 ? 'text-amber-400' : 'text-red-400')
export const scoreWord = (score: number) => (score >= 7.5 ? 'Good' : score >= 5 ? 'Needs work' : 'Poor')
