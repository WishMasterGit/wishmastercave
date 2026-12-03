let players = []

export function mountScores(container) {
  const nodes = [...container.querySelectorAll('.score[data-src]')]
  if (nodes.length === 0) return
  import('./score-player.js')
    .then(({ createPlayer }) => {
      for (const node of nodes) if (node.isConnected) players.push(createPlayer(node))
    })
    .catch((error) => {
      for (const node of nodes) node.querySelector('.score-status')?.append(` (player failed to load: ${error.message})`)
    })
}

export function unmountScores() {
  for (const player of players) player.destroy()
  players = []
}
