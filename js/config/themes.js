// Box colours and patterns. A few are free; the rest are unlocked by achievements (config/achievements.js).
// "box" is the inside of the box and "flap" the darker flaps around it. All are mid-tones, so the
// cats, the white aiming ring and the dark flap arrows stay clear on every one.

export const BOX_COLORS = [
  { id: 'cardboard', name: 'Cardboard', box: '#d8a468', flap: '#c58d50', free: true },
  { id: 'oat', name: 'Oat', box: '#d9c3a0', flap: '#c2a985', free: true },
  { id: 'terracotta', name: 'Terracotta', box: '#d98a66', flap: '#c0714f', free: true },
  { id: 'mint', name: 'Mint', box: '#8fd0b0', flap: '#70b896' },
  { id: 'tangerine', name: 'Tangerine', box: '#f0a55a', flap: '#dc8b3c' },
  { id: 'lilac', name: 'Lilac', box: '#b9a2e0', flap: '#a188cf' },
  { id: 'rose', name: 'Rose', box: '#e8a0b4', flap: '#d6849c' },
  { id: 'teal', name: 'Teal', box: '#72bcc4', flap: '#57a3ac' },
  { id: 'slate', name: 'Slate', box: '#a3adbd', flap: '#8893a6' },
  { id: 'midnight', name: 'Midnight', box: '#7d86c9', flap: '#666fb4' },
  { id: 'lime', name: 'Lime', box: '#bcd66e', flap: '#a4bf54' },
];

const svg = (size, shapes) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'><g fill='#33201a' fill-opacity='0.13'>${shapes}</g></svg>`)}")`;

const STAR = "<path d='M20 6l3.5 8.6 9.3.7-7.1 6 2.2 9L20 25.4 12.1 30.3l2.2-9-7.1-6 9.3-.7z'/>";
const PAW = "<ellipse cx='22' cy='27' rx='7' ry='5.5'/><circle cx='12.5' cy='19' r='3'/><circle cx='18.5' cy='14' r='3'/><circle cx='25.5' cy='14' r='3'/><circle cx='31.5' cy='19' r='3'/>";

// "image" is a CSS background-image laid over the box colour, drawn with a faint dark ink.
export const BOX_PATTERNS = [
  { id: 'plain', name: 'Plain', image: 'none', free: true },
  { id: 'stripes', name: 'Stripes', image: 'repeating-linear-gradient(45deg, #33201a1f 0 10px, #0000 10px 26px)' },
  { id: 'dots', name: 'Dots', image: 'radial-gradient(#33201a26 22%, #0000 24%)', size: '26px 26px' },
  { id: 'stars', name: 'Stars', image: svg(40, STAR), size: '44px 44px' },
  { id: 'paws', name: 'Paw prints', image: svg(44, PAW), size: '52px 52px' },
];

export const findColor = (id) => BOX_COLORS.find((color) => color.id === id) ?? BOX_COLORS[0];
export const findPattern = (id) => BOX_PATTERNS.find((pattern) => pattern.id === id) ?? BOX_PATTERNS[0];
