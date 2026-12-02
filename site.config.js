export default {
  title: 'WishMaster Cave',
  url: 'https://wishmastercave.com',
  author: 'Stanislav Tkachenko',
  description: 'Notes, cheat sheets and projects from the WishMaster cave.',

  links: [
    { label: 'GitHub', url: 'https://github.com/WishMasterGit/', icon: 'fab fa-github' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/stas-tkachenko-5226bb17/', icon: 'fab fa-linkedin' },
  ],

  repo: { url: 'https://github.com/WishMasterGit/wishmastercave', branch: 'master' },

  contact: { email: '' },

  alpha: {
    animation: 'cube',
    title: 'wishmaster',
    titleAccent: '.cave',
    subtitle: 'notes · cheat sheets · projects',
    actions: [
      { key: 'f', icon: 'fas fa-search', label: 'Find file', cmd: ':telescope' },
      { key: 'r', icon: 'fas fa-clock-rotate-left', label: 'Recent notes', cmd: '/' },
      { key: 's', icon: 'fas fa-database', label: 'SQL console', cmd: ':sql' },
      { key: '?', icon: 'fas fa-terminal', label: 'Help', cmd: ':help' },
    ],
  },

  themes: ['tokyo', 'gruvbox', 'dracula', 'cyberpunk', 'latte'],
}
