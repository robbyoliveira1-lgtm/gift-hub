const button = document.querySelector('#compartilhar');
const url = document.querySelector('link[rel=canonical]').href;
const fallback = document.querySelector('#link-site');
const status = document.querySelector('#resultado');
button.hidden = false;
button.addEventListener('click', async () => {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Bike Park Obby', url });
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = 'Link copiado.';
  } catch {
    fallback.hidden = false;
    fallback.value = url;
    fallback.focus();
    fallback.select();
    status.textContent = 'Selecione e copie o link.';
  }
});
