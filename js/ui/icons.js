// Small icons drawn as SVG paths, so the page needs no image files and no emoji.
const SVG = 'http://www.w3.org/2000/svg';

// Filled shapes by default; "stroke" marks ones drawn as lines.
const ICONS = {
  padlock: { d: 'M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10zm2.2 0h5.6V7a2.8 2.8 0 0 0-5.6 0z' },
  tick: { d: 'M9.6 16.2 5.4 12l-1.9 1.9 6.1 6.1L20.5 9.1l-1.9-1.9z' },
  snowflake: { d: 'M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M12 6.5l-2.5-2M12 6.5l2.5-2M12 17.5l-2.5 2M12 17.5l2.5 2', stroke: true },
};

/** An icon element. It is decoration: the text beside it always says the same thing. */
export function icon(name) {
  const { d, stroke = false } = ICONS[name];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon', `icon-${name}`);
  if (stroke) svg.classList.add('icon-line');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill-rule', 'evenodd');
  svg.append(path);
  return svg;
}

/** Shorthand for building an element with a class, text and children. */
export function element(tag, { className, text, ...attributes } = {}, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
