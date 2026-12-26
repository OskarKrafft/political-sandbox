import { useId, type ReactNode } from 'react';
import type { FreightCity } from '@/lib/types/world';

// Coordinates are in the yard plane. Keep the camera and adjacent buildings
// fixed when switching between the saved place and a conditional projection.
const point = (x: number, y: number, z = 0) => [360 + (x - y) * .88, 30 + (x + y) * .44 - z];
const at = (x: number, y: number, z = 0) => 'translate(' + point(x, y, z) + ')';
const repeat = (size: number, draw: (i: number) => ReactNode) => Array.from({ length: size }, (_, i) => <g key={i}>{draw(i)}</g>);
const ground = 'matrix(.88 .44 -.88 .44 360 30)';
type Colour = [string, string, string];
const stone: Colour = ['#d3c3a2', '#b09975', '#796950'];
const brick: Colour = ['#97634d', '#a9593c', '#713c32'];
const steel: Colour = ['#8aa5a3', '#567880', '#32505b'];
const gold: Colour = ['#ffd463', '#ed9e33', '#ab5429'];
const ink: Colour = ['#45626a', '#2d4d55', '#1d333e'];

function box(x: number, y: number, w: number, d: number, h: number, c: Colour, z = 0) {
  const corner = (u: number, v: number, height: number) => point(x + u, y + v, z + height).join(',');
  const a = corner(0, 0, h), b = corner(w, 0, h), e = corner(w, d, h), f = corner(0, d, h);
  const foot = corner(w, d, 0);
  return <g>
    <polygon points={[f, e, foot, corner(0, d, 0)].join(' ')} fill={c[1]} />
    <polygon points={[b, e, foot, corner(w, 0, 0)].join(' ')} fill={c[2]} />
    <polygon points={[a, b, e, f].join(' ')} fill={c[0]} />
  </g>;
}

function mill(x: number, y: number, w: number, h: number, walls: Colour) {
  return <g>
    {box(x, y, w, 46, h, walls)}
    {repeat(Math.floor(w / 13), i => <g transform={at(x + 3 + i * 13, y + 46, h - 4)}>
      <g transform="skewY(26.565)">
        {repeat(Math.floor((h - 5) / 12), j => <rect y={j * 12} width="7" height="7" fill={(i + j * 2) % 7 === 0 ? '#ffd78c' : '#283f47'} />)}
      </g>
    </g>)}
    {box(x - 2, y - 2, w + 4, 50, 3, ink, h)}
    {box(x + 6, y + 6, w - 12, 34, 1, steel, h + 3)}
    {box(x + 10, y + 16, 20, 12, 6, stone, h + 4)}
    {box(x + 40, y + 11, 6, 25, 4, ink, h + 4)}
  </g>;
}

function rail(y: number, x = -230, length = 890) {
  return <g transform={ground}>
    <rect x={x} y={y - 7} width={length} height="14" fill="#655f53" />
    <path d={'M' + x + ' ' + y + 'h' + length} stroke="#3b3631" strokeWidth="11" strokeDasharray="2 4" />
    {[-3.4, 3.4].map(dy => <path key={dy} d={'M' + x + ' ' + (y + dy) + 'h' + length} stroke="#ded2b1" strokeWidth="1.4" />)}
  </g>;
}

function crane(x: number, y: number, h: number, colour: string) {
  return <g transform={at(x, y)}>
    <path d={`M-12 0L-3 -${h}H4L13 0M-8 -32H9M0 -${h}l-62 7 11 5 78 1 -3 -12Z`} stroke="#263b40" strokeWidth="5" fill="none" />
    <path d={`M-12 0L-3 -${h}H4L13 0M-8 -32H9M0 -${h}l-62 7 11 5 78 1 -3 -12Z`} stroke={colour} strokeWidth="3" fill="none" />
    <path d="M-60 7L0 -29L24 0M-18 3L0 -29L9 4M-50 13V54" transform={'translate(0 ' + -h + ')'} stroke="#293b41" strokeWidth="1.6" fill="none" />
    <rect x="-7" y={13 - h} width="16" height="12" fill={colour} /><rect x="-5" y={15 - h} width="10" height="5" fill="#20333b" />
    <rect x="-54" y={54 - h} width="8" height="5" rx="2" fill="#192d34" />
  </g>;
}

function tree(x: number, y: number, i: number) {
  const r = 6 + (i * 3) % 7;
  return <g transform={at(x, y)}>
    <ellipse cx="6" rx={r + 3} ry="4" fill="#142d2d" opacity=".32" />
    <path d="M0 0v-13" stroke="#483f30" strokeWidth="3" />
    <circle cy={-r - 5} r={r} fill="#33584a" />
    <circle cx="-2" cy={-r - 8} r={r - 1} fill={['#9baf60', '#559076', '#789446', '#b7af55'][i % 4]} />
  </g>;
}

function wagon(x: number, y: number, c: Colour) {
  return <g>
    {box(x, y - 7, 42, 14, 4, ink)}
    {box(x + 1, y - 6, 40, 12, 13, c, 4)}
    {repeat(10, i => <path d="M0 0v10" transform={at(x + 3 + i * 4, y + 6, 15)} stroke="#1b2634" opacity=".27" strokeWidth="1.6" />)}
  </g>;
}

export function FreightScene({ city, progress, building, label }: { city: FreightCity; progress: number; building: boolean; label: string }) {
  const id = useId();
  const harbour = city === 'duisburg';
  const open = progress === 1;
  const built = Math.floor(progress * 8);
  const wall = harbour ? steel : brick;
  return (
    <svg role="img" aria-label={label} viewBox="0 0 720 428" className="block h-auto w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={harbour ? '#e8b17c' : '#ffd596'} stopOpacity=".4" />
          <stop offset=".52" stopColor="#fdd789" stopOpacity=".03" />
          <stop offset="1" stopColor="#09364d" stopOpacity=".28" />
        </linearGradient>
      </defs>
      <rect width="720" height="428" fill={harbour ? '#938974' : '#91a476'} />
      <g transform={ground}>
        <rect x="-330" y="106" width="1040" height="250" fill="#a39984" />
        <path d="M-400 74H800M24 -360V316M414 -360V714" fill="none" stroke="#d3c7ac" strokeWidth="47" />
        <path d="M-400 74H800M24 -360V316M414 -360V714" fill="none" stroke="#55595a" strokeWidth="36" />
        <path d="M-400 74H800M24 -360V316M414 -360V714" fill="none" stroke="#e0d1b3" strokeWidth="2" strokeDasharray="12 10" />
        {harbour && <>
          <rect x="-210" y="367" width="935" height="490" fill="#286276" />
          {repeat(62, i => <path d={'M' + (i * 73 % 475 + 36) + ' ' + (375 + i * 41 % 164) + 'h' + (i % 6 + 4) * 2} stroke="#bad1c1" opacity=".37" strokeWidth="2" />)}
          <rect x="-240" y="354" width="970" height="13" fill="#303d42" />
        </>}
      </g>
      {repeat(6, i => mill(-120 + i * 106, -55, 84, 30 + (i % 3) * 13, i % 2 ? wall : brick))}
      {repeat(5, i => mill(-108, 48 + i * 62, 94, 29 + i * 4, i % 2 ? brick : stone))}
      {repeat(2, i => <g transform={at(244 + i * 25, 12)}>
        <path d="M-9 0L-5 -123H5L9 0Z" fill="#984936" />
        <path d="M-5 -113H5M-6 -90H6" stroke="#e0d7b6" strokeWidth="10" />
      </g>)}
      {mill(98, 1, 118, 47, brick)}
      {mill(271, -2, 107, 30, steel)}
      {repeat(10, i => tree(55 + i * 35, 101, i))}
      {box(77, 65, 26, 10, 7, stone)}
      {box(107, 65, 10, 10, 9, brick)}
      {box(407, 202, 12, 26, 9, gold)}
      {mill(454, 48, 132, 41, wall)}
      {mill(459, 127, 120, 27, stone)}
      {harbour ? crane(368, 35, 96, '#f4b454') : repeat(4, i => tree(367 + i * 9, 41, i))}
      {rail(315)}{rail(339)}
      {harbour ? <>
        {box(87, 407, 175, 30, 8, ink)}
        {repeat(4, i => box(91 + i * 34, 409, 32, 25, 10, [brick, steel, gold, brick][i], 8))}
        {box(234, 410, 22, 23, 18, stone, 8)}
      </> : <>
        {rail(375)}{rail(402)}
        {repeat(8, i => wagon(36 + 45 * i, 402, [steel, brick, gold][i % 3]))}
      </>}
      <g transform={ground}>
        <rect x="61" y="117" width="315" height="175" fill={progress ? '#a9997c' : '#857f66'} rx="5" />
        <rect x="61" y="117" width={315 * progress} height="175" fill="#b9b7a5" />
        <rect x="61" y="117" width="315" height="175" fill="none" stroke={open ? '#92f0ca' : '#ffda79'} strokeWidth="3" strokeDasharray={open ? undefined : '9 5'} />
        {repeat(14, i => <path d={'M' + (72 + (i * 71) % 268) + ' ' + (120 + (i * 43) % 153) + 'h21'} stroke="#574833" opacity=".25" strokeWidth="3" />)}
      </g>
      {mill(78, 136, 64, 34, brick)}
      {repeat(8, i => {
        const x = 155 + i * 25;
        if (progress === 0 || i > built + 1) return <g>
          {box(x, 145, 22, 56, 1, stone)}
          {tree(x + 6, 160 + i % 3 * 9, i)}
          {i % 2 === 0 && tree(x + 15, 188, i + 1)}
        </g>;
        return i < built ? <g>
          {box(x, 140, 24, 66, 35, wall)}
          {box(x, 138, 25, 70, 5, steel, 35)}
          {box(x + 4, 207, 16, 1, 24, ink)}
          {box(x + 3, 207, 18, 2, 3, gold, 26)}
          {box(x + 6, 141, 9, 61, 2, stone, 40)}
        </g> : <g>
          {box(x, 143, 3, 60, 2, ink)}
          {box(x, 143, 3, 3, 31, brick)}
          {box(x, 199, 3, 3, 31, brick)}
          <polyline points={[point(x, 143, 31), point(x, 173, 40), point(x, 199, 31)].join(' ')} stroke="#7b3928" strokeWidth="3" fill="none" />
        </g>;
      })}
      {!open && repeat(7 - Math.min(built, 7), i => tree(344 - i * 24, 216, i))}
      {progress > 0 && rail(261, 62, 313 * progress)}
      {building && <>
        {crane(112 + 234 * progress, 239, 97, '#ffc24c')}
        {box(96, 220, 22, 16, 10, gold)}
        {box(115, 222, 9, 12, 14, ink)}
        {repeat(3, i => box(150 + i * 6, 221, 4, 24, 6, steel))}
      </>}
      {open && <>
        {repeat(6, i => wagon(80 + i * 44, 261, [gold, brick, steel][i % 3]))}
        {box(342, 255, 31, 14, 14, gold)}
        {box(356, 255, 13, 14, 8, ink, 14)}
      </>}
      {repeat(5, i => tree(38 + i * 9, 290, i))}
      {repeat(4, i => tree(356 + i * 14, 300, i + 2))}
      {harbour ? <>{crane(127, 351, 86, '#eda94b')}{crane(314, 351, 81, '#eda94b')}</> : mill(166, 425, 206, 44, brick)}
      {repeat(6, i => box(456, 225 + 19 * i, 89, 15, 17, [brick, steel, stone][i % 3]))}
      <rect width="720" height="428" fill={'url(#' + id + ')'} pointerEvents="none" />
    </svg>
  );
}
