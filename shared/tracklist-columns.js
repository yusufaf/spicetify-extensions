/**
 * Extra tracklist columns, shared by the extensions that add one. Spotify's grid template can
 * only be overridden by one rule, so each extension registers its column on the page and one
 * stylesheet holds the template with all of them. Opt-in: see OPT_IN in tools/sync-shared.mjs.
 */
const SHARED_COLUMNS_CLASS = 'yusufaf-tracklist-columns';
const SHARED_COLUMNS_STYLE_ID = 'yusufaf-tracklist-columns-style';

/**
 * Inserts the columns right before Spotify's [last] (duration) track.
 * @param {string} native  Spotify's own --grid-template-columns value
 * @param {{ line: string, width: string, order: number }[]} columns
 * @returns {string|null} null without columns or a [last] line to anchor on
 */
function sharedGridTemplate(native, columns) {
  if (!columns.length || !native || !native.includes('[last]')) return null;
  const tracks = [...columns].sort((a, b) => a.order - b.order).map((c) => `[${c.line}] ${c.width}`);
  return native.replace('[last]', () => `${tracks.join(' ')} [last]`);
}

/**
 * Registers, updates or (with null) removes one extension's column, then rebuilds the template
 * from Spotify's current one. An entry only counts for the grid and page it was registered on,
 * so a column never carries over to the next page before its owner has caught up.
 * @param {string} slug
 * @param {{ line: string, width: string, order: number }|null} column
 * @param {HTMLElement|null} [grid]  omit when removing a column on a page without a tracklist
 * @param {string} [page]  pathname
 */
function sharedSetColumn(slug, column, grid = null, page) {
  const entries = (window.__yusufafTracklistColumns = window.__yusufafTracklistColumns || new Map());
  if (column && grid) entries.set(slug, { ...column, grid, page });
  else entries.delete(slug);

  const target = grid || document.querySelector(`.${SHARED_COLUMNS_CLASS}`);
  const columns = [...entries.values()].filter((e) => e.grid === target && (page === undefined || e.page === page));
  // Spotify writes its template inline on the grid; an !important stylesheet rule wins over it
  // without touching a React-owned attribute.
  const template = target && sharedGridTemplate(target.style.getPropertyValue('--grid-template-columns'), columns);

  let style = document.getElementById(SHARED_COLUMNS_STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = SHARED_COLUMNS_STYLE_ID;
    document.head.appendChild(style);
  }
  const css = template ? `[role="grid"].${SHARED_COLUMNS_CLASS} { --grid-template-columns: ${template} !important; }` : '';
  if (style.textContent !== css) style.textContent = css;
  document.querySelectorAll(`.${SHARED_COLUMNS_CLASS}`).forEach((el) => {
    if (el !== target) el.classList.remove(SHARED_COLUMNS_CLASS);
  });
  if (target) target.classList.toggle(SHARED_COLUMNS_CLASS, !!template);
}

/** Text of an element's own text nodes only, so injected child elements never count. */
function sharedDirectText(el) {
  let text = '';
  for (const node of el.childNodes) if (node.nodeType === 3) text += node.textContent;
  return text;
}

/** The deepest element under `root` whose own text is `text`. */
function sharedFindTextElement(root, text) {
  return [...root.querySelectorAll('*')].reverse().find((el) => sharedDirectText(el).trim() === text) || null;
}

/**
 * Puts a column toggle in Spotify's tracklist menus. There are two shapes:
 *  - a "Columns" section of checkboxes: we clone a column item.
 *  - "View as" only (the List button's menu): we add a heading and a checkmark item, cloned from
 *    the selected view item so it reuses Spotify's own checkmark.
 * Clones carry no React props, so Spotify's delegated handlers ignore them and our listener owns
 * the click. They are marked with data-yusufaf-toggle so no extension clones another's item.
 * @param {Element} added  a node just added to <body>
 * @param {{ key: string, columnId: string, title: string, viewLabel: string, mainView: Element|null,
 *   isOn: () => boolean, toggle: () => void }} options
 */
function sharedAugmentColumnsMenu(added, options) {
  const menus = added.matches('[role="menu"]') ? [added] : [...added.querySelectorAll('[role="menu"]')];
  for (const menu of menus) {
    if (menu.querySelector(`[data-yusufaf-toggle="${options.key}"]`)) continue;
    const columnItems = menu.querySelectorAll('button[role="menuitemcheckbox"][data-column]:not([data-yusufaf-toggle])');
    if (columnItems.length) {
      sharedAddColumnCheckbox(columnItems[columnItems.length - 1], options);
      continue;
    }
    // Only the tracklist's own List button's menu: its aria-controls names the menu's id. Other
    // menus with the same shape (Your Library's sort menu) are left alone.
    if (!menu.id || !options.mainView || !options.mainView.querySelector(`[aria-controls="${CSS.escape(menu.id)}"]`)) continue;
    // On playlists "Sort by" comes before "View as"; the last checked radio is the view item.
    const checked = menu.querySelectorAll('button[role="menuitemradio"][aria-checked="true"]');
    const heading = menu.querySelector('li > span');
    if (checked.length && heading) sharedAddViewMenuToggle(menu, heading.closest('li'), checked[checked.length - 1], options);
  }
}

function sharedBindToggle(btn, options, sync) {
  sync();
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    options.toggle();
    sync();
  });
}

function sharedAddColumnCheckbox(templateBtn, options) {
  const templateLi = templateBtn.closest('li');
  if (!templateLi) return;
  const li = /** @type {HTMLElement} */ (templateLi.cloneNode(true));
  const btn = li.querySelector('button');
  const input = li.querySelector('input[type="checkbox"]');
  const label = li.querySelector('label');
  const text = btn.querySelector('span');
  btn.dataset.column = options.columnId;
  btn.dataset.yusufafToggle = options.key;
  btn.setAttribute('aria-label', options.title);
  if (text) text.textContent = options.title;
  if (input) {
    input.id = `column-visibility-${options.columnId}`;
    input.setAttribute('aria-label', options.title);
  }
  if (label) label.htmlFor = `column-visibility-${options.columnId}`;
  sharedBindToggle(btn, options, () => {
    const on = options.isOn();
    btn.setAttribute('aria-checked', String(on));
    if (input) input.checked = on;
  });
  templateLi.after(li);
}

function sharedAddViewMenuToggle(menu, headingLi, selectedBtn, options) {
  const selectedLi = selectedBtn.closest('li');
  const headingText = sharedFindTextElement(headingLi, headingLi.textContent.trim());
  const viewLabel = selectedBtn.textContent.trim();
  if (!selectedLi || !headingText || !viewLabel) return;

  const heading = /** @type {HTMLElement} */ (headingLi.cloneNode(true));
  heading.dataset.yusufafHeading = options.key;
  sharedFindTextElement(heading, headingText.textContent.trim()).textContent = options.title;
  const li = /** @type {HTMLElement} */ (selectedLi.cloneNode(true));
  const btn = li.querySelector('button');
  const label = btn && sharedFindTextElement(btn, viewLabel);
  if (!label) return;
  // The selected view item is [icon, label, checkmark]: drop what comes before the label's
  // top-level part (the view icon) and keep what comes after it (the checkmark).
  const parts = [...btn.children];
  const labelPart = parts.find((el) => el === label || el.contains(label));
  if (!labelPart) return;
  parts.slice(0, parts.indexOf(labelPart)).forEach((el) => el.remove());
  const check = parts.slice(parts.indexOf(labelPart) + 1).pop() || null;
  label.textContent = options.viewLabel;
  btn.setAttribute('role', 'menuitemcheckbox');
  btn.dataset.yusufafToggle = options.key;
  btn.removeAttribute('data-roving-interactive');
  btn.tabIndex = -1;
  sharedBindToggle(btn, options, () => {
    const on = options.isOn();
    btn.setAttribute('aria-checked', String(on));
    if (check) check.style.visibility = on ? 'visible' : 'hidden';
  });
  // Into the list that holds the items, which isn't always the [role="menu"] element itself.
  (selectedLi.parentElement || menu).append(heading, li);
}

/** Removes one extension's toggles from any menu that is still open. */
function sharedRemoveMenuToggles(key) {
  document.querySelectorAll(`[data-yusufaf-heading="${key}"]`).forEach((el) => el.remove());
  document.querySelectorAll(`[data-yusufaf-toggle="${key}"]`).forEach((el) => (el.closest('li') || el).remove());
}
