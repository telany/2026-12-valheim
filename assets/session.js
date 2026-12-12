(() => {
  const card = document.querySelector('#dates .date-card');
  const time = card?.querySelector('time[datetime]');
  if (!time) return;

  const start = new Date(time.dateTime);
  const now = new Date();
  const zone = { timeZone: 'Europe/Berlin' };
  const day = new Intl.DateTimeFormat('sv-SE', zone);
  const heading = card.querySelector('h3');

  if (day.format(now) === day.format(start)) {
    const clock = new Intl.DateTimeFormat('de-DE', { ...zone, hour: 'numeric' });
    heading.textContent = 'Heute Abend, ' + clock.format(start);
    if (now >= start) card.querySelector('.date-top span').textContent = 'HEUTIGER SPIELABEND';
  } else if (now > start) {
    time.remove();
    heading.textContent = 'Termin noch offen';
    card.querySelector('p').textContent = 'Der nächste Spielabend wird hier angekündigt.';
  }
})();
