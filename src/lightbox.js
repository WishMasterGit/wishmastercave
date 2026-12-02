let lightbox

export function attachLightbox(container) {
  for (const image of container.querySelectorAll('img')) {
    image.addEventListener('click', (event) => {
      event.stopPropagation()
      show(image.currentSrc || image.src, image.alt)
    })
  }
}

function show(src, alt) {
  lightbox ??= createLightbox()
  const image = document.createElement('img')
  image.src = src
  image.alt = alt
  lightbox.replaceChildren(image)
  lightbox.style.display = 'flex'
  setTimeout(() => lightbox.classList.add('active'), 10)
}

function createLightbox() {
  const element = document.createElement('div')
  element.id = 'lightbox'
  element.addEventListener('click', () => {
    element.classList.remove('active')
    setTimeout(() => (element.style.display = 'none'), 300)
  })
  document.body.append(element)
  return element
}
