// The same 64-unit decals are used on the reel, the controls and in the guide.
// Use solid facets so highlights stay legible even in the smallest HUD.
const ink = '#11142d',
  cream = '#fff7d6'
const path = (d, fill = ink, width = 0) =>
  '<path d="' +
  d +
  '" fill="' +
  fill +
  '" stroke="' +
  (width ? ink : 'none') +
  '" stroke-width="' +
  width +
  '"/>'
const o = (x, y, r, fill, sw = 0) =>
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  r +
  '" fill="' +
  fill +
  '" stroke="' +
  (sw ? ink : 'none') +
  '" stroke-width="' +
  sw +
  '"/>'
const gleam = (x, y, s = 1) =>
  '<g transform="translate(' +
  x +
  ' ' +
  y +
  ') scale(' +
  s +
  ')">' +
  path('M0 -9 2 -2 8 0 2 2 0 9 -2 2 -8 0 -2 -2Z', '#fff') +
  '</g>'
const turn = (body, n = 6) =>
  Array.from(
    { length: n },
    (_, i) => '<g transform="rotate(' + (360 * i) / n + ' 32 32)">' + body + '</g>',
  ).join('')
const eyes = path('M21 29 30 32Q30 44 22 37ZM43 29 34 32Q34 44 42 37Z', cream)
const bottle =
  path('M23 13H41L46 21V48Q46 54 40 54H24Q18 54 18 48V21Z', '#e94b16', 4) +
  path('M20 23Q28 16 38 21V47Q28 53 20 48Z', '#ff9720') +
  path('M21 24H25V45H21Z', cream) +
  path('M22 6H42V15H22ZM18 44H46V51H18Z', '#a6c8ee', 3)
const bolt =
  path('M35 5 13 34H28L24 60 53 24H36L46 5Z', '#ffac00', 4) +
  path('M36 7 19 31H33L29 47 47 27H32L40 7Z', '#ffeb46') +
  path('M36 7 22 26 30 21Z', '#fff')
const art = {
  nitro:
    '<g transform="rotate(21 32 32)">' +
    bottle +
    '<g transform="translate(10 9) scale(.7)">' +
    bolt +
    '</g></g>' +
    gleam(51, 17),
  shield:
    path('M32 4Q20 12 9 12V28Q9 47 32 60 55 48 55 28V12Q44 12 32 4Z', '#b2f7ff', 4) +
    path('M32 11 49 17V28Q49 44 32 53 15 43 15 28V17Z', '#1875e9', 2) +
    path('M32 13V50Q16 39 17 20Z', '#41ddff') +
    path('M32 17 35 26 45 26 37 32 40 41 32 35 24 41 27 32 19 26 29 26Z', cream) +
    gleam(48, 16),
  pulse:
    turn(path('M23 17 25 5 32 12 40 4 41 19Z', '#fe62ff', 3), 4) +
    o(32, 32, 21, '#723ee3', 3) +
    o(32, 32, 15, '#de8bff') +
    o(32, 32, 10, '#3c2474') +
    o(30, 30, 7, cream) +
    gleam(45, 15),
  bolt: path('M19 8 22 19 7 13ZM7 44 19 39 12 52ZM46 45 60 40 54 53Z', '#ff652a', 2) + bolt + gleam(45, 10),
  comet:
    path('M8 8 30 15 22 4Q58 13 58 39L47 51 28 57Q9 51 5 24L16 33Z', '#12bd81', 4) +
    path('M13 15 47 32 38 48 13 34 26 36Z', '#c8ff3a') +
    o(38, 39, 18, '#a7fc38', 3) +
    o(36, 36, 12, cream) +
    path('M38 24 41 34 51 35 43 41 45 51 37 44 29 49 32 40 25 34 35 33Z', '#37ca6a') +
    gleam(48, 26),
  missile:
    path('M19 33 5 32 14 21 37 20 41 44 30 58 28 43Z', '#f33422', 3) +
    path('M13 37 27 48 6 57Z', '#ffb612', 3) +
    path('M14 40 21 47 11 51Z', cream) +
    path('M14 35Q26 5 58 6 58 38 29 49Z', '#c6d9fa', 4) +
    path('M15 34Q27 5 58 6L22 40Z', '#fff') +
    path('M32 14Q43 5 58 6 58 21 51 31Z', '#fc3b24', 3) +
    o(32, 31, 7, ink) +
    o(33, 30, 4, '#66e3ff') +
    gleam(48, 12, 0.7),
  oil:
    path('M30 11Q18 28 15 35L6 42Q-1 54 18 54L36 59Q60 59 60 46L50 40Q48 24 34 7Z', '#6144bc', 4) +
    path('M31 15Q13 32 22 43 39 52 46 39Q45 29 31 15Z', '#18234d') +
    path('M30 17Q12 37 26 34Z', '#a5f7f9') +
    path('M11 46 29 51 14 51Z', '#e79cff') +
    o(52, 20, 5, '#b790ff', 3) +
    gleam(40, 37, 0.66),
  mine:
    turn(path('M26 16 29 4H35L38 16Z', '#ffc024', 3), 8) +
    o(32, 32, 21, '#fe4829', 4) +
    o(32, 32, 16, '#70142b') +
    o(32, 29, 14, '#27203a') +
    eyes +
    gleam(20, 17, 0.7),
  hook:
    path('M27 16H38V39A15 15 0 0 1 8 39V25L24 37H17Q19 51 28 39Z', '#6adcfc', 4) +
    path('M29 24H34V40Q28 57 16 47 30 49 29 39Z', cream) +
    o(32, 15, 11, '#acd6fa', 4) +
    o(32, 15, 5, ink) +
    path('M22 21H42V29H22Z', '#ff6722', 3) +
    gleam(45, 23),
  giant:
    path('M5 26 32 4 59 26H47V52H17V26Z', '#ff9824', 4) +
    path('M13 23 32 9 50 23H41V44H22V23Z', '#ffde35') +
    eyes +
    path('M17 58H47', ink, 4) +
    gleam(37, 15),
  magnet:
    '<g transform="rotate(33 32 32)">' +
    path('M9 9H25V35A7 7 0 0 0 39 35V9H55V35A23 23 0 0 1 9 35Z', '#fa285d', 4) +
    path('M11 17H16V36Q18 49 29 52 11 52 11 36Z', '#ff96ac') +
    path('M9 9H25V22H9ZM39 9H55V22H39Z', '#aae9ff', 3) +
    '</g>' +
    gleam(15, 11),
  portal:
    '<g transform="rotate(32 32 32)"><ellipse cx="32" cy="32" rx="20" ry="29" fill="#9850fa" stroke="' +
    ink +
    '" stroke-width="4"/><ellipse cx="32" cy="32" rx="13" ry="23" fill="#30166c" stroke="#f9b0ff" stroke-width="4"/></g>' +
    path('M5 28H32V18L51 32 32 46V37H5Z', '#3efbdf', 3) +
    gleam(45, 10, 0.8),
  guard:
    path('M7 16 32 5 57 16 52 42 32 59 12 42Z', '#38dd97', 4) +
    path('M13 20 32 12 51 20 47 38 32 51 17 38Z', '#16605e') +
    path('M20 23 32 30 44 23V32L32 41 20 32Z', cream) +
    gleam(44, 14),
  freeze:
    turn(path('M28 11 32 3 36 11 44 10 36 21V32H28V21L20 10Z', '#85eeff', 2.8)) +
    o(32, 32, 11, '#389cfa', 2) +
    gleam(32, 32, 1.15),
  bounce:
    '<g transform="rotate(-23 32 32)"><ellipse cx="32" cy="35" rx="28" ry="18" fill="#387632" stroke="' +
    ink +
    '" stroke-width="4"/><ellipse cx="32" cy="29" rx="28" ry="16" fill="#adff2e" stroke="' +
    ink +
    '" stroke-width="4"/><ellipse cx="32" cy="29" rx="16" ry="8" fill="#409737" stroke="' +
    ink +
    '" stroke-width="3"/><ellipse cx="32" cy="29" rx="8" ry="4" fill="#ffffa6"/></g>' +
    gleam(40, 14) +
    path('M6 22 23 5 8 12ZM44 59 58 45 56 54Z', '#edfba8'),
  crown:
    path('M13 42 3 15 22 23 32 6 42 23 61 15 51 42 51 51Q32 58 13 51Z', '#fc871a', 4) +
    path('M6 19 24 27 32 10 41 27 58 19 47 39H17Z', '#ffd63f') +
    path('M13 44H51L49 51H15Z', '#ffef78', 2) +
    path('M32 23 39 32 32 40 25 32Z', '#ed3053', 2) +
    path('M10 49 25 53 32 61 39 53 54 49 32 55Z', '#ef4726', 2) +
    gleam(49, 23, 0.8) +
    gleam(22, 33, 0.52),
  mystery:
    path('M6 20Q7 5 30 5 54 5 54 22 54 32 39 37L37 43H23V34Q24 29 35 25 42 17 31 17 23 17 23 23Z', cream, 3) +
    o(30, 53, 7, '#ffce35', 3),
}
export const decals = Object.fromEntries(
  Object.entries(art).map(([id, shape]) => [
    id,
    '<svg class="decal" aria-hidden="true" viewBox="0 0 64 64" stroke-linejoin="round">' + shape + '</svg>',
  ]),
)
