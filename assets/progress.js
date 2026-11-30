(() => {
  const root = document.getElementById('progress');
  const detail = root.querySelector('.vc-detail');
  const status = detail.querySelector('.vc-status');
  const title = detail.querySelector('h3');
  const description = detail.querySelector('p');
  const stages = Array.from(root.querySelectorAll('.vc-list li'), row => ({
    title: row.querySelector('.vc-boss-name').textContent,
    description: row.querySelector('.vc-biome').textContent,
  }));
  const next = {
    title: title.textContent,
    description: description.textContent,
  };
  const buttons = root.querySelectorAll('button[data-stage]');

  buttons.forEach(button => button.addEventListener('click', () => {
    const isNext = button.classList.contains('vc-next');
    const stage = isNext ? next : stages[Number(button.dataset.stage)];
    if (!stage) return;
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    detail.classList.toggle('vc-history', !isNext);
    status.textContent = isNext ? 'Nächste Etappe' : 'Besiegt';
    title.textContent = stage.title;
    description.textContent = stage.description;
  }));
})();
