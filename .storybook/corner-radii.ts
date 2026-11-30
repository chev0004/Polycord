export const measureCornerRadii = (discover: boolean) => {
  const rules = [
    { inner: 'rounded-menu-item', shell: '.rounded-menu' },
    { inner: 'rounded-list-item', shell: '.rounded-list' },
    { inner: 'rounded-b-inbox-row', shell: '.InboxPopover', edge: 'bottom' },
    { inner: 'rounded-t-profile-banner', shell: 'article', edge: 'top' },
    { inner: 'rounded-b-profile-details', shell: 'article', edge: 'bottom' },
    {
      inner: 'lg:rounded-settings-nav-item',
      shell: 'nav',
      edge: 'bottom',
      desktopOnly: true,
    },
  ];
  const corners = [
    ['borderTopLeftRadius', 'left', 'top'],
    ['borderTopRightRadius', 'right', 'top'],
    ['borderBottomLeftRadius', 'left', 'bottom'],
    ['borderBottomRightRadius', 'right', 'bottom'],
  ] as const;
  const counts: Record<string, number> = {};
  const failures = new Set<string>();
  const candidates = new Set<string>();
  const tolerance = 0.75;
  const describe = (element: Element) =>
    [element.localName, ...element.classList].join('.');
  const paintsSurface = (style: CSSStyleDeclaration) =>
    style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
    style.backgroundImage !== 'none' ||
    (Number.parseFloat(style.borderTopWidth) > 0 &&
      style.borderTopColor !== 'rgba(0, 0, 0, 0)');
  const animating = (element: Element) =>
    element.getAnimations().some(({ playState }) => playState === 'running');
  const known = rules.map(({ inner }) => `[class~="${inner}"]`).join(',');

  for (const element of document.querySelectorAll<HTMLElement>(
    discover ? 'body *' : known,
  )) {
    if (!(element instanceof HTMLElement)) continue;
    const rule = rules.find(({ inner }) => element.classList.contains(inner));
    if (rule?.desktopOnly && window.innerWidth < 1024) continue;
    const inner = element.getBoundingClientRect();
    if (!inner.width || !inner.height || animating(element)) continue;
    const style = getComputedStyle(element);
    if (style.visibility !== 'visible' || (!rule && !paintsSurface(style)))
      continue;

    let shell = rule ? element.closest(rule.shell) : element.parentElement;
    while (!rule && shell && !paintsSurface(getComputedStyle(shell))) {
      shell = shell.parentElement;
    }
    if (!shell || animating(shell)) continue;
    const outer = shell.getBoundingClientRect();
    const shellStyle = getComputedStyle(shell);

    for (const [corner, x, y] of corners) {
      if (rule?.edge && rule.edge !== y) continue;
      const horizontal = (inner[x] - outer[x]) * (x === 'left' ? 1 : -1);
      const vertical = (inner[y] - outer[y]) * (y === 'top' ? 1 : -1);
      const outerRadius = Number.parseFloat(shellStyle[corner]);
      const declaredRadius = Number.parseFloat(style[corner]);
      const shortSide = Math.min(inner.width, inner.height);
      const innerRadius =
        !rule && style.borderRadius === style[corner]
          ? Math.min(declaredRadius, shortSide / 2)
          : declaredRadius;
      if (
        horizontal <= tolerance ||
        vertical <= tolerance ||
        Math.abs(horizontal - vertical) > tolerance ||
        (!rule && horizontal >= outerRadius) ||
        (!rule &&
          (innerRadius <= 0 ||
            (innerRadius >= shortSide / 2 &&
              inner.width < 1.5 * inner.height) ||
            outerRadius >= Math.min(outer.width, outer.height) / 2 ||
            !/^\d+(\.\d+)?px$/.test(shellStyle[corner]) ||
            !/^\d+(\.\d+)?px$/.test(style[corner])))
      ) {
        continue;
      }

      if (rule) counts[rule.inner] = (counts[rule.inner] ?? 0) + 1;
      const expected = Math.max(0, outerRadius - horizontal);
      if (
        style[corner] === `${declaredRadius}px` &&
        Math.abs(innerRadius - expected) <= tolerance
      ) {
        continue;
      }
      const mismatch = `${describe(element)} in ${describe(shell)} (${y}-${x}): ${innerRadius}px, expected ${expected.toFixed(1)}px`;
      (rule ? failures : candidates).add(mismatch);
    }
  }

  return { counts, failures: [...failures], candidates: [...candidates] };
};
