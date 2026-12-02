try {
  const theme = localStorage.getItem('theme')
  if (theme && theme !== 'tokyo') document.documentElement.dataset.theme = theme
} catch {}
