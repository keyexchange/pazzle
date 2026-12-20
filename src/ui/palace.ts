import { PalaceStage, createDefaultRenderer, type RendererFactory } from '../scenes/engine.ts';
import { getSceneById, HARMONIC_LABELS, PLACES, ROOMS, SECTOR_LABELS, VERB_LABELS } from '../scenes/catalog.ts';
import { el } from './dom.ts';
import { icon, type Icon } from './icons.ts';

export function button(label: string, symbol: Icon, action: () => void, cls = 'btn') {
  const b = el('button', {type:'button', class:cls}, icon(symbol), label);
  b.addEventListener('click', action);
  return b;
}

export function tool(label: string, symbol: Icon, action: () => void) {
  const b = button('', symbol, action, 'tool');
  b.title = label;
  b.setAttribute('aria-label', label);
  return b;
}

const roomIcons = ['castle','book','hammer','tower'] as const;
const gestures = ['tap','double','hold','right','left','chord'] as const;
export type Choice = {node: number; verb: number; harmonic: number; sector: number};

export class Palace {
  private stage?: PalaceStage;
  private scene = el('div', {class:'scene'});
  private plate = el('img', {class:'plate',alt:''});
  private cast = el('div',{class:'cast'});
  private rooms = el('div',{class:'rooms', role:'group', 'aria-label':'Rooms'});
  private view = el('span',{class:'bearing'});

  private verb = 0;
  private tone = 0;
  private sector = 0;
  private world: number;
  private accept: (choice: Choice) => void;
  private verbs = VERB_LABELS.map((v,i) => {
    const b = button(v.name, gestures[i]!, () => this.choose(i, this.tone), 'tile');
    b.title = v.hint;
    return b;
  });
  private tones = HARMONIC_LABELS.map((h,i) => {
    const b = el('button',{type:'button',class:'tone',title:`${h.name} · ${h.key}`},el('i'),h.name);
    b.addEventListener('click', () => this.choose(this.verb, i));
    return b;
  });
  readonly controls = el('div',{class:'controls'},
    el('h3',{},'Gesture'),el('div',{class:'gestures'}, ...this.verbs),
    el('h3',{},'Harmonic'),el('div',{class:'tones'}, ...this.tones),
    el('div',{class:'camera'},icon('compass'),this.view,
      tool('Turn left · Q','prev',()=>this.turn(-1)),tool('Turn right · E','next',()=>this.turn(1)),
      tool('Switch height · W','height',()=>this.turn(0))));
  readonly element = el('section',{class:'playfield', 'aria-label':'Memory palace'},this.scene,this.rooms);

  constructor(world: number, accept: (choice: Choice) => void) {
    this.world = world;
    this.accept = accept;
    ROOMS.forEach((name,i) => {
      const b = button(name,roomIcons[i]!,()=>this.enter(i),'room');
      b.title = `${name} · ${'ASDF'[i]}`;
      this.rooms.append(b);
    });
  }

  mount(factory: RendererFactory = createDefaultRenderer) {
    const canvas = el('canvas',{'aria-hidden':'true'});
    this.scene.append(this.plate,canvas,this.cast);
    try {
      this.stage = new PalaceStage(canvas, factory, matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      this.scene.classList.add('flat');
      this.scene.append(el('span',{class:'fallback'},'Portrait view · 3D unavailable'));
    }
    this.reset();
    document.addEventListener('keydown', this.shortcuts);
  }

  private choose(verb: number, tone: number) {
    this.verb = verb;
    this.tone = tone;
    this.verbs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i === verb)));
    this.tones.forEach((b,i)=>b.setAttribute('aria-pressed',String(i === tone)));
  }

  private turn(step: number) {
    this.sector = step ? (this.sector & 4) + ((this.sector + step + 4) % 4) : this.sector ^ 4;
    this.stage?.view(this.sector);
    this.view.textContent = SECTOR_LABELS[this.sector]!;
  }

  private enter(room: number) {

    this.plate.src = `/palace/${room ? 'room'+room : 'world'+this.world}.webp`;
    Array.from(this.rooms.children).forEach((b,i) => b.setAttribute('aria-pressed',String(room === i)));
    this.stage?.show(this.world, room);
    const members = getSceneById(this.world).nodes.slice(room * 6, room * 6 + 6);
    this.cast.replaceChildren(...members.map(({index, name, formerName}, place) => {
      const target = el('button',{type:'button',class:'figure',title:`${name} · formerly ${formerName}`,
        'aria-label':`${name}, ${PLACES[place]}`}, el('span',{},name));
      if (!this.stage) target.prepend(el('img',{src:`/palace/portraits/${index}.webp`,alt:''}));
      const play = (verb: number) => {
        this.stage?.play(place, this.tone, verb);
        this.accept({node:index, verb, harmonic:this.tone, sector:this.sector});
      };
      for (const event of ['pointerenter','focus']) target.addEventListener(event,()=>this.stage?.highlight(place));
      for (const event of ['pointerleave','blur']) target.addEventListener(event,()=>this.stage?.highlight(-1));
      let start: number | undefined;
      target.onpointerdown = () => { start = performance.now(); };
      target.onpointercancel = () => { start = undefined; };
      target.oncontextmenu = e => {
        e.preventDefault();
        if (e.button === 2) play(3);
      };
      target.onclick = e => {
        const held = e.detail > 0 && start !== undefined && performance.now() - start >= 320;
        start = undefined;
        play(e.shiftKey ? 5 : e.altKey ? 4 : held ? 2 : this.verb);
      };
      return target;
    }));
  }

  private shortcuts = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || document.querySelector('dialog[open]')) return;
    const key = event.key.toUpperCase();
    if (/^[1-6]$/.test(key)) this.choose(Number(key)-1,this.tone);
    else if ('ZXCV'.includes(key)) this.choose(this.verb,'ZXCV'.indexOf(key));
    else if ('ASDF'.includes(key)) this.enter('ASDF'.indexOf(key));
    else if ('QEW'.includes(key)) this.turn(key === 'Q' ? -1 : key === 'E' ? 1 : 0);
    else if (key.startsWith('ARROW')) {
      const items = Array.from(this.cast.querySelectorAll('button'));
      const from = items.findIndex(b=>b === document.activeElement);
      const shift = key === 'ARROWRIGHT' ? 1 : key === 'ARROWLEFT' ? -1 : 3;
      items[from < 0 ? 0 : (from + 6 + shift) % 6]!.focus();
    } else return;
    event.preventDefault();
  };

  reset() {
    this.sector = 4;
    this.turn(0);
    this.choose(0,0);
    this.enter(0);
  }
  dispose() {
    document.removeEventListener('keydown', this.shortcuts);
    this.stage?.dispose();
  }
}
