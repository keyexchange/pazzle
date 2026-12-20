import {svgEl} from './dom.ts';

const paths = {
  castle: 'M2 21V7h2v3h2V7h2v6h8V7h2v3h2V7h2v14H2Zm7 0v-2a3 3 0 0 1 6 0v2M9 13V7h6v6M8 7l4-5 4 5Z',
  book: 'M12 6C9 4 6 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15M6 9l3 1m-3 3 3 1m6-4 3-1m-3 5 3-1',
  hammer: 'M4 20a2 2 0 0 0 3 0l9-11-2-2L3 17a2 2 0 0 0 1 3ZM8 4c3-3 7-2 10 1l2 2-1 1 3 2-4 4-2-3 1-1-4-4z',
  tower: 'M5 21h14M7 21l1-12h8l1 12M5 9h14L12 2zm6 5v-1a1 1 0 0 1 2 0v1m-7 3h12',
  sun: 'M16.5 12a4.5 4.5 0 1 0-9 0 4.5 4.5 0 1 0 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 5 2.3C13 12 12 12 12 14m0 3h.01',
  route:'M7 6a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0Zm15 12a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0ZM7 6h10a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h10',
  key:'M14 14a6.4 6.4 0 1 0-4-4l-8 8v4h4v-3h3v-3h3zM16 7h.1',
  eye:'M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  undo:'m8 5-5 5 5 5M3 10h12a6 6 0 0 1 6 6v2',
  reset:'M3 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
  tap:'M10 9V5a2 2 0 0 1 4 0v7l4 1c2 .5 3 2 2 4l-2 5H9l-5-7a2 2 0 0 1 3-2l3 2V9ZM4 5l1 1m14-1-1 1',
  double:'M8 13V5a2 2 0 0 1 4 0v7-9a2 2 0 0 1 4 0v9l3 1q3 1 1 5l-2 4H9l-6-7q-1-4 3-2l2 2Z',
  hold:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 7v5l3 2',
  right:'M21 4v6h-6m6 0A9 9 0 1 0 20 17',
  left:'M3 4v6h6m-6 0A9 9 0 1 1 4 17',
  chord:'M9 18a3 3 0 1 0-6 0 3 3 0 1 0 6 0V6l12-3v12a3 3 0 1 1-3-3h3M9 10l12-3',
  compass:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M16 8l-2 6-6 2 2-6Z',
  down:'m6 9 6 6 6-6', prev:'m15 6-6 6 6 6', next:'m9 6 6 6-6 6', close:'M6 6l12 12M6 18 18 6',
  arrow:'M4 12h16m-7-7 7 7-7 7', height:'M12 3v18m-5-5 5 5 5-5M7 8l5-5 5 5',
  bulb:'M9 18h6m-5 3h4M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7Z',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
};
export type Icon = keyof typeof paths;
export function icon(name: Icon) {
  return svgEl('svg', {viewBox:'0 0 24 24', fill:'none', stroke:'currentColor', 'stroke-width':'1.75',
    'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:'icon'}, svgEl('path',{d:paths[name]}));
}
