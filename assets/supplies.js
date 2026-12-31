(() => {
  'use strict';
  const data = window.VALHEIM_STOCK;
  const groupsRoot = document.querySelector('#stock-groups');
  const result = document.querySelector('#stock-result');
  const empty = document.querySelector('#stock-empty');
  const emptyCopy = document.querySelector('#stock-empty-copy');
  const emptyTitle = document.querySelector('#stock-empty-title');
  if (!data || !Array.isArray(data.items) || !Array.isArray(data.categories)) {
    empty.hidden = false;
    emptyTitle.textContent = 'Vorraete gerade nicht verfuegbar.';
    emptyCopy.textContent = 'Bitte versuche es spaeter noch einmal.';
    return;
  }
  const catalog = data.items.filter(item => item.discovered !== false && (item.discovered === true || Number.isFinite(item.current)));
  let items;
  const categories = data.categories;
  const byCategory = new Map(categories.map(category => [category.id, category]));
  const state = { category: 'all', query: '', status: 'available', sort: 'name', limits: new Map() };
  const pageSize = 18;
  const categoryRoot = document.querySelector('#stock-categories');
  const search = document.querySelector('#stock-search');
  const statusSelect = document.querySelector('#stock-state');
  const sortSelect = document.querySelector('#stock-sort');
  const normalize = value => String(value ?? '').toLocaleLowerCase('de').replace(/\u00e4/g, 'ae').replace(/\u00f6/g, 'oe').replace(/\u00fc/g, 'ue').replace(/\u00df/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const number = value => new Intl.NumberFormat('de-DE').format(value);
  const hasAmount = item => Number.isFinite(item.current);
  const hasTarget = item => Number.isFinite(item.target) && item.target > 0;
  const missing = item => hasAmount(item) && hasTarget(item) ? Math.max(0, item.target - item.current) : 0;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function icon(id, sprite = 'icons', className = 'icon') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', className);
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `assets/${sprite}.svg#${id || 'chest'}`);
    svg.append(use);
    return svg;
  }
  function categoryFor(id) { return byCategory.get(id) || { id, label: id || 'Weitere Gegenstaende', icon: 'chest', description: '' }; }
  function matches(item) {
    if (state.category !== 'all' && item.category !== state.category) return false;
    if (state.query && !normalize(`${item.name} ${item.englishName || ''} ${item.id} ${item.subcategory || ''}`).includes(state.query)) return false;
    if (state.status === 'available') return item.current > 0;
    if (state.status === 'short') return missing(item) > 0;
    if (state.status === 'empty') return hasAmount(item) && item.current === 0;
    if (state.status === 'ready') return hasAmount(item) && hasTarget(item) && item.current >= item.target;
    if (state.status === 'unplanned') return hasAmount(item) && !hasTarget(item);
    return true;
  }
  function sortItems(list) {
    return [...list].sort((a, b) => {
      if (state.sort === 'missing' && missing(a) !== missing(b)) return missing(b) - missing(a);
      if (state.sort === 'amount' && (a.current ?? -1) !== (b.current ?? -1)) return (b.current ?? -1) - (a.current ?? -1);
      return String(a.name).localeCompare(String(b.name), 'de', { numeric: true });
    });
  }
  function renderCategories() {
    categoryRoot.replaceChildren();
    const visible = state.status === 'available' ? items.filter(item => item.current > 0) : items;
    if (visible.length === 0) return;
    const available = categories.filter(category => visible.some(item => item.category === category.id));
    const choices = [{ id: 'all', label: 'Alle Vorraete', icon: 'chest' }, ...available];
    for (const category of choices) {
      const count = category.id === 'all' ? visible.length : visible.filter(item => item.category === category.id).length;
      const button = element('button', `stock-category${state.category === category.id ? ' active' : ''}`);
      button.type = 'button';
      button.dataset.category = category.id;
      button.setAttribute('aria-pressed', String(state.category === category.id));
      button.append(icon(category.icon), element('span', '', category.label), element('span', 'stock-category-count', number(count)));
      button.addEventListener('click', () => { state.category = category.id; state.limits.clear(); render(); });
      categoryRoot.append(button);
    }
  }
  function itemRow(item) {
    const isRecorded = hasAmount(item);
    const isReady = isRecorded && hasTarget(item) && item.current >= item.target;
    const isEmpty = isRecorded && item.current === 0;
    const shortage = missing(item);
    const row = element('article', `stock-item${isReady ? ' ready' : ''}`);
    row.dataset.itemId = item.id;
    const image = element('span', 'stock-item-icon');
    image.setAttribute('aria-hidden', 'true');
    image.append(item.icon
      ? icon(item.icon, 'supply-icons', 'stock-item-glyph')
      : icon(categoryFor(item.category).icon));
    const text = element('div');
    const title = element('div', 'stock-item-title', item.name);
    if (item.englishName && normalize(item.englishName) !== normalize(item.name)) title.append(element('span', 'stock-item-translation', item.englishName));
    text.append(title);
    let statusText = 'Noch nicht erfasst';
    let statusClass = '';
    if (isRecorded) {
      if (isEmpty) { statusText = shortage ? `Leer · ${number(shortage)} fehlen` : 'Leer · bereits entdeckt'; statusClass = 'empty'; }
      else if (shortage) { statusText = `${number(shortage)} fehlen noch`; statusClass = 'short'; }
      else if (isReady) { statusText = 'Soll erreicht'; statusClass = 'ready'; }
      else statusText = 'Ohne festgelegte Sollmenge';
    }
    if (item.home !== undefined) {
      const split = element('div', 'stock-split');
      split.append(element('span', '', `Zuhause ${number(item.home)}`),
        element('span', '', `Südosten ${number(item.island)}`));
      text.append(split);
    }
    if (item.home === undefined || isEmpty || hasTarget(item))
      text.append(element('span', `stock-item-status ${statusClass}`.trim(), statusText));
    const quantity = element('div', 'stock-item-quantity');
    if (isRecorded) {
      const amount = element('strong', '', number(item.current));
      if (hasTarget(item)) amount.append(element('span', 'stock-target', ` / ${number(item.target)}`));
      quantity.append(amount);
      if (hasTarget(item)) {
        const meter = element('div', 'stock-item-bar');
        meter.setAttribute('role', 'meter');
        meter.setAttribute('aria-label', item.name);
        meter.setAttribute('aria-valuemin', '0');
        meter.setAttribute('aria-valuemax', String(item.target));
        meter.setAttribute('aria-valuenow', String(Math.min(item.current, item.target)));
        meter.setAttribute('aria-valuetext', `${number(item.current)} vorhanden, Soll ${number(item.target)}, ${number(shortage)} fehlen`);
        const fill = element('span');
        fill.style.setProperty('--stock-fill', `${Math.min(100, item.current / item.target * 100)}%`);
        meter.append(fill); quantity.append(meter);
      } else quantity.append(element('small', '', item.home === undefined ? 'Bestand' : 'Gesamt'));
    } else quantity.append(element('span', 'stock-unrecorded', 'Noch nicht erfasst'));
    row.append(image, text, quantity);
    return row;
  }
  function group(category, list) {
    const details = element('details', 'stock-group');
    details.dataset.category = category.id;
    details.open = true;
    const summary = element('summary');
    const title = element('span', 'stock-group-title', category.label);
    if (category.description) title.append(element('span', 'stock-group-description', category.description));
    summary.append(icon(category.icon), title, element('span', 'stock-group-counter', `${number(list.length)} Arten`), element('span', 'stock-group-chevron'));
    details.append(summary);
    const limit = state.limits.get(category.id) || pageSize;
    const shown = sortItems(list).slice(0, limit);
    const subgroups = new Map();
    for (const item of shown) {
      const subgroup = item.subcategory || 'Vorraete';
      if (!subgroups.has(subgroup)) subgroups.set(subgroup, []);
      subgroups.get(subgroup).push(item);
    }
    for (const [name, subgroupItems] of subgroups) {
      const section = element('div', 'stock-subgroup');
      section.append(element('h3', 'stock-subgroup-title', name));
      const rows = element('div', 'stock-item-grid');
      subgroupItems.forEach(item => rows.append(itemRow(item)));
      section.append(rows); details.append(section);
    }
    if (shown.length < list.length) {
      const more = element('button', 'stock-more', `Weitere ${number(Math.min(pageSize, list.length - shown.length))} anzeigen`);
      more.type = 'button';
      more.addEventListener('click', () => {
        state.limits.set(category.id, limit + pageSize);
        const replacement = group(category, list);
        replacement.open = true;
        details.replaceWith(replacement);
        replacement.querySelector('.stock-more')?.focus({ preventScroll: true });
      });
      details.append(more);
    }
    details.append(element('div', 'stock-group-foot', `${number(shown.length)} von ${number(list.length)} Gegenstandsarten in dieser Auswahl`));
    return details;
  }
  function render() {
    renderCategories();
    const selection = items.filter(matches);
    const listByCategory = new Map();
    selection.forEach(item => {
      if (!listByCategory.has(item.category)) listByCategory.set(item.category, []);
      listByCategory.get(item.category).push(item);
    });
    const order = [...categories.map(category => category.id), ...listByCategory.keys()].filter((id, index, array) => array.indexOf(id) === index);
    groupsRoot.replaceChildren();
    for (const id of order) if (listByCategory.has(id)) groupsRoot.append(group(categoryFor(id), listByCategory.get(id)));
    empty.hidden = selection.length !== 0;
    emptyTitle.textContent = items.length === 0 ? 'Noch keine Vorraete erfasst.' : 'Keine passenden Vorraete gefunden.';
    emptyCopy.textContent = items.length === 0 ? 'Hier erscheinen unsere Vorraete, sobald sie im Hauptlager erfasst wurden.' : 'Zu deiner Auswahl wurde kein Gegenstand gefunden.';
    document.querySelector('#stock-empty-reset').hidden = items.length === 0;
    document.querySelector('.stock-controls').hidden = items.length === 0;
    categoryRoot.hidden = items.length === 0;
    document.querySelector('.stock-result-bar').hidden = items.length === 0;
    result.textContent = `${number(selection.length)} ${selection.length === 1 ? 'Gegenstandsart' : 'Gegenstandsarten'} in unserem Lager${state.query ? ' zur Suche' : ''} · ${number(listByCategory.size)} ${listByCategory.size === 1 ? 'Kategorie' : 'Kategorien'}`;
  }
  function reset() {
    state.category = 'all'; state.query = ''; state.status = 'available'; state.sort = 'name'; state.limits.clear();
    search.value = ''; statusSelect.value = 'available'; sortSelect.value = 'name'; render();
  }
  const locations = document.querySelectorAll('[data-location]');
  function selectLocation(location) {
    const combined = location === 'gesamt';
    const southeast = location === 'suedosten';
    items = catalog.map(item => {
      const home = item.current ?? 0;
      const island = data.southeast[item.id] ?? 0;
      if (combined) return { ...item, current: home + island, home, island };
      return southeast ? { ...item, current: island } : item;
    });
    const link = document.querySelector('.stock-settlement-link');
    link.textContent = combined ? 'Beide Lager' : southeast ? 'Südosten' : 'Zuhause';
    link.href = combined ? 'index.html#inventory' : southeast ? 'index.html#posten' : 'index.html#settlements';
    locations.forEach(button => button.setAttribute('aria-pressed', button.dataset.location === location));
    document.querySelector('#stock-source').textContent = combined
      ? 'Die Mengen beider Lager sind addiert. Jede Gegenstandsart zählt nur einmal.'
      : southeast ? 'Halle, Rundbau und Ostufer im Südosten.' : 'Lager und Werkstätten in Zuhause.';
    document.querySelector('#known-count').textContent = number(items.filter(item => item.current > 0).length);
    document.querySelector('#unit-count').textContent = number(items.reduce((sum, item) => sum + (item.current ?? 0), 0));
    const { home, southeast: island } = data.chests;
    document.querySelector('#chest-count').textContent = number(combined ? home + island : southeast ? island : home);
    state.category = 'all';
    state.limits.clear();
    render();
  }
  locations.forEach(button => button.addEventListener('click', () => {
    const location = button.dataset.location;
    const url = new URL(window.location.href);
    url.searchParams.set('lager', location);
    history.replaceState(null, '', url);
    selectLocation(location);
  }));
  search.addEventListener('input', () => { state.query = normalize(search.value.trim()); state.limits.clear(); render(); });
  statusSelect.addEventListener('change', () => { state.status = statusSelect.value; state.limits.clear(); render(); });
  sortSelect.addEventListener('change', () => { state.sort = sortSelect.value; state.limits.clear(); render(); });
  document.querySelector('#stock-reset').addEventListener('click', reset);
  document.querySelector('#stock-empty-reset').addEventListener('click', reset);
  document.addEventListener('keydown', event => {
    if (items.length > 0 && event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      event.preventDefault(); search.focus();
    }
  });
  const initial = new URLSearchParams(window.location.search).get('lager');
  selectLocation(['zuhause', 'suedosten'].includes(initial) ? initial : 'gesamt');
})();
