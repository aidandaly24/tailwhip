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
  sig0:
    path('M30 59Q3 55 6 29L18 37Q13 16 24 6L34 23Q44 20 48 8Q60 23 55 41Q48 57 30 59Z', '#fc361f', 4) +
    path('M10 36Q19 47 30 38L25 22L39 32Q46 29 52 23Q49 54 28 54Q14 53 10 36Z', '#ff9527') +
    path('M14 44Q29 52 43 35Q43 51 27 54Z', cream) +
    gleam(48, 22, 0.6),
  sig1:
    path('M5 45Q17 37 17 26L10 11Q40 9 48 36L58 40L52 51L27 56L5 51Z', '#2081d2', 4) +
    path('M16 14Q35 18 32 37L21 42Q25 26 16 14Z', '#51deff') +
    path('M4 48Q14 31 27 39Q42 46 44 21L59 36L49 34Q47 53 27 48L8 54Z', cream, 3) +
    gleam(49, 13, 0.73),
  sig2:
    path('M26 53L8 34Q-1 13 20 19L31 33Q31 10 51 5Q66 14 52 33L36 52Z', '#79dffa', 4) +
    path('M18 41L9 25L27 30M39 37Q30 20 53 11Q53 25 39 37Z', cream) +
    path('M35 17L18 43H29L23 60L46 32H36L44 18Z', '#ffca23', 3) +
    gleam(48, 14, 0.57),
  sig3:
    path('M4 39L13 24L41 6L33 21L59 15L43 35L57 37L22 52L7 51Z', '#f64029', 4) +
    path('M10 38L24 24L23 31L50 21L30 39L43 38L16 48Z', '#ffb41b') +
    path('M10 42L36 31L19 45Z', cream) +
    gleam(50, 14, 0.6),
  sig4:
    path('M12 55L22 37L8 42L18 25L8 25L33 5L56 25L45 25L54 42L41 37L51 55Z', '#48be46', 4) +
    path('M16 22L33 10L49 22L40 22L32 18L24 22Z', '#d6ff63') +
    o(24, 37, 7, cream, 2) +
    o(41, 37, 7, cream, 2) +
    o(24, 39, 3, ink) +
    o(41, 39, 3, ink) +
    gleam(48, 18, 0.6),
  sig5:
    turn(path('M29 30V20L20 14L22 9L29 13V4H35V13L42 9L44 14L35 20V30Z', '#85e9ff', 2.8), 6) +
    o(32, 32, 11, '#44a8ee', 3) +
    o(32, 32, 5, cream) +
    gleam(42, 16, 0.6),
  sig6:
    o(39, 24, 17, '#df62af', 4) +
    o(38, 22, 12, '#ffaac8') +
    o(24, 38, 18, '#79eafa', 4) +
    o(26, 40, 13, '#bc82f6') +
    path('M13 39Q11 27 26 26Q17 29 13 39Z', cream) +
    o(47, 48, 8, '#fd95c5', 3) +
    gleam(34, 16, 0.84) +
    gleam(16, 32, 0.66),
  sig7:
    path('M10 15L32 4L54 15L59 39L42 56H22L5 39Z', '#0d9aad', 4) +
    path('M15 19L32 11L49 19L52 36L39 49H25L12 36Z', '#111935', 3) +
    path('M34 8L17 35H30L25 55L47 26H35L44 8Z', '#49ffd0', 2) +
    gleam(49, 18, 0.7),
  sig8:
    path('M6 12Q32 7 54 21L43 23L57 35L28 46L17 57L16 41L35 32Q12 34 6 12Z', '#7750e4', 4) +
    path('M9 15Q32 15 41 22Q32 25 21 23L34 27Q18 30 9 15Z', '#c1a3ff') +
    path('M32 36L51 32L29 43Z', cream) +
    gleam(49, 13, 0.62),
  sig10: path('M7 9L23 18Q32 14 41 18L57 9L54 42Q32 65 10 42Z','#ff977d',3) +
    o(22,32,5,ink)+o(42,32,5,ink)+path('M26 39L38 39L32 46Z',cream),
  sig11: path('M31 3L48 14L55 38L31 60L8 36L14 17Z','#3aa6f9',3)+
    path('M34 8L17 34L30 34L25 54L47 27L35 27Z',cream),
  sig12: path('M5 16L21 8L33 18L46 7L59 17L47 40L40 31L38 50L26 58L18 50L26 45V32L17 40Z','#34d3be',3)+path('M10 16L20 15L17 29ZM54 16L44 15L47 29Z',cream),
  sig13: path('M32 4L56 15L52 40L32 60L12 40L8 15Z','#3184ff',3)+path('M32 10L37 23L51 24L40 34L44 49L32 40L20 49L24 34L13 24L27 23Z','#ffd451',2),
  sig14: path('M7 21L23 28L32 7L41 28L57 21L47 51H17Z','#bb71fc',3)+path('M32 21L41 35L32 50L23 35Z','#75f9ff',2),
  sig15: path('M3 32L15 12L30 20L44 5L43 21L61 22L49 42L32 38L21 58L18 42L5 48Z','#ef6431',3)+path('M39 11L18 33H29L20 52L47 26H36Z',cream),
  sig16: o(32,32,27,'#ffbe23',3)+o(32,32,22,ink)+path('M10 45L15 22H31L26 45ZM18 40H21L24 27H21ZM31 45L36 22H52L47 45ZM39 40H42L45 27H42Z','#ffdd66'),
  sig9:
    turn(path('M24 18L32 3L40 18Z', '#ff891f', 3), 8) +
    o(32, 32, 18, '#ffbc25', 3) +
    o(32, 32, 13, '#ffe665') +
    path('M21 27L30 30Q27 39 21 35ZM43 27L34 30Q37 39 43 35Z', ink) +
    path('M24 39H40Q32 47 24 39Z', '#ef4d23', 1.6) +
    gleam(45, 20, 0.65),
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
  boomerang:
    path('M6 49 23 10Q26 4 34 6L42 9 58 49Q56 60 46 54L31 30 17 54Q7 58 6 49Z', '#2a9bd9', 5) +
    path('M10 46 15 33 23 38 17 49Q12 54 10 46ZM53 46 49 33 41 38 47 49Q53 54 53 46Z', '#ffcf3b') +
    path('M19 23 25 10Q31 5 38 11L43 23 33 15Z', '#a9fbff') +
    gleam(38, 13, 0.78),
  mystery:
    o(32, 32, 28, '#182947', 3) +
    o(32, 32, 25, '#ffc346') +
    o(32, 32, 21, '#183056') +
    path('M12 51Q20 46 18 37C16 16 39 22 48 10Q57 44 31 46Q20 45 12 51Z', '#ff8312', 2) +
    path('M25 24Q41 22 48 10Q51 19 48 30L40 26L38 31L33 25L30 28Z', cream) +
    gleam(53, 16, 0.64),
}
export const decals = Object.fromEntries(
  Object.entries(art).map(([id, shape]) => [
    id,
    '<svg class="decal" aria-hidden="true" viewBox="0 0 64 64" stroke-linejoin="round">' + shape + '</svg>',
  ]),
)
