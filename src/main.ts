import './ui/styles.css';
import {SequenceRecorder, MAX_SEQUENCE_DURATION_MS} from './core/sequenceRecorder.ts';
import {sameRoute} from './core/rehearsal.ts';
import {SCENE_CATALOG, getSceneById, ROOMS} from './scenes/catalog.ts';
import type {RendererFactory} from './scenes/engine.ts';
import {ApiError, PazzleApiClient} from './services/apiClient.ts';
import type {AppTab, AuditEventInfo, LockoutPolicyInfo, PublicAccountInfo, SequencePayload} from './types.ts';
import {renderMathLab, renderMoveList, renderVaultPanel} from './ui/components.ts';
import {el, formatDurationMs} from './ui/dom.ts';
import {icon} from './ui/icons.ts';
import {button, Palace, tool} from './ui/palace.ts';
import {PazzleWasmEngine} from './wasm/loader.ts';

interface Options {
  root: HTMLElement;
  wasm: PazzleWasmEngine;
  api: PazzleApiClient;
  rendererFactory?: RendererFactory;
}

function impossibleRhythm({useCadence, moves}: Pick<SequencePayload,'moves'|'useCadence'>) {
  // The first cadence is always zero. Later buckets have these minimum delays.
  return useCadence && moves.reduce((ms,m)=>ms + [0,600,1400][m.cadence]!,0) > MAX_SEQUENCE_DURATION_MS;
}

function modal(title: string, ...children: Node[]) {
  const dialog = el('dialog',{'aria-label':title},el('header',{},el('h2',{},title),
    tool('Close','close',()=>dialog.close())), ...children);
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

function help(world: number) {
  const reference = el('details',{},el('summary',{},'Find an original landmark'));
  getSceneById(world).nodes.forEach(node => reference.append(el('p',{},
    `${node.formerName} → ${ROOMS[node.cluster]} · ${node.name}`)));
  modal('How to play',
    el('h3',{},'Make a story'),el('p',{},'Pick a world. Imagine a character doing something unexpected with an object in the next room. Picture where they stand, not just what they look like.'),
    el('h3',{},'Choose each move'),el('p',{},'Select a gesture and harmonic, then choose a figure once. They stay selected until you change them. Double is a gesture, not two clicks. Turn the view to add a direction. Switching rooms keeps your route; changing worlds clears it.'),
    el('h3',{},'Walk it again'),el('p',{},'Build at your own pace. Then repeat the same moves in ten seconds from the first to the last. Recall starts in the courtyard with Tap, Pure and North · Low. Practice never submits a route.'),
    el('p',{},'Use A S D F for rooms, arrows and Enter for figures, 1–6 for gestures, Z X C V for harmonics, Q E to turn, and W to change height.'),reference,
    el('a',{href:'/docs/',target:'_blank', rel:'noopener'},'Read the guide'));
}

function field(id: string, label: string, value: string, pattern: string) {
  const input = el('input',{id, name:id, value, required:true, maxlength:'32', pattern, autocomplete:'off'});
  return {input, label:el('label',{class:'field'},label,input)};
}

const tabs = [['enroll','Create key'],['signin','Sign in'],['practice','Practice'],['vault','Vault']] as const;
export class PazzleApp {
  private root: HTMLElement;
  private api: PazzleApiClient;
  private wasm: PazzleWasmEngine;
  private renderer?: RendererFactory;
  private recorder: SequenceRecorder;
  private palace?: Palace;
  private timer?: ReturnType<typeof setInterval>;
  private tab: AppTab = 'enroll';
  private world = 0;
  private account: PublicAccountInfo | null = null;
  private events: AuditEventInfo[] = [];
  private policies: LockoutPolicyInfo[] = [];
  private study?: SequencePayload;
  private tenant = '';
  private username = '';
  private lockedUntil = 0;
  private count = el('span',{class:'count','aria-live':'polite'});
  private slots = el('div',{class:'slots','aria-hidden':'true'});
  private advice = el('p',{class:'advice'});
  private clock = el('span',{class:'clock'});
  private status = el('p',{class:'status',role:'status'});
  private undo = tool('Undo last move','undo',()=>{this.recorder.undoLast(); this.refresh();});
  private reset = tool('Start over','reset',()=>this.restart());
  private preview = tool('Review route','eye',()=>{
    const {moves,useCadence} = this.recorder.snapshot();
    modal('Your story',el('p',{},'Picture each pair, then look away. The numbered lines are the exact moves.'),
      renderMoveList(this.world,moves,useCadence));
  });
  private submit = button('Test my memory','arrow',()=>this.advance(),'primary');

  constructor({root,api,wasm,rendererFactory}: Options) {
    this.root = root;
    this.api = api;
    this.wasm = wasm;
    this.renderer = rendererFactory;
    this.recorder = new SequenceRecorder(wasm);
    let theme = 'night';
    try { theme = window.localStorage.getItem('pazzle-theme') ?? theme; }
    catch { /* Theme storage can be unavailable in private browsing. */ }
    document.documentElement.dataset.theme = theme;
  }

  async init() {
    try {
      this.policies = (await this.api.listPolicies()).policies;
      await this.session();
    } catch {
      this.status.textContent = 'Server unavailable. You can still practice locally.';
    }
    this.render();
  }

  private async session() {
    const session = await this.api.getSession();
    this.account = session.account;
    this.events = session.auditEvents;
  }

  destroy() {
    clearInterval(this.timer);
    this.palace?.dispose();
    this.palace = undefined;
    this.study = undefined;
    this.recorder.reset();
  }

  setTab(tab: AppTab) {
    this.tab = tab;
    this.status.textContent = '';
    this.render();
  }

  private header() {
    const nav = el('nav',{'aria-label':'Main'});
    for (const [id,label] of tabs) {
      const b = el('button',{'aria-pressed':String(this.tab === id)},label);
      b.onclick = () => { if (id !== this.tab) this.setTab(id); };
      nav.append(b);
    }
    const theme = tool('Switch theme','sun',()=>{
      const next = document.documentElement.dataset.theme === 'night' ? 'light' : 'night';
      document.documentElement.dataset.theme = next;
      try { window.localStorage.setItem('pazzle-theme',next); } catch { /* Keep this page's choice. */ }
    });
    theme.append(icon('moon'));
    return el('header',{class:'topbar'},el('div',{class:'bar'},
      el('div',{class:'wordmark'},el('img',{src:'/castle.svg',alt:''}),'Pazzle'),nav,
      el('div',{class:'utility'},button('How to play','help',()=>help(this.world),'help'),theme)));
  }

  private worldPicker() {
    const grid = el('div',{class:'worlds'});
    const dialog = modal('Choose a world',el('p',{},'Changing worlds clears the current route.'),grid);
    for (const world of SCENE_CATALOG) {
      const b = el('button',{'aria-pressed':String(world.id === this.world)},
        el('img',{alt:'',src:`/palace/world${world.id}.webp`}),world.title);
      b.onclick = () => {
        dialog.close();
        if (this.world !== world.id) {
          this.world = world.id;
          this.recorder.setScene(this.world);
          this.setTab(this.tab);
        }
      };
      grid.append(b);
    }
  }

  private get composing() { return this.tab !== 'signin' && !this.study; }

  private restart() {
    this.recorder.setStudy(this.composing);
    this.palace!.reset();
    this.refresh();
  }

  private refresh() {
    const snapshot = this.recorder.snapshot();
    const n = snapshot.moves.length;
    const goal = this.study?.moves.length ?? 6;
    this.undo.disabled = !n;
    this.preview.hidden = !this.composing;
    this.preview.disabled = !n;
    this.count.textContent = `${n} ${n === 1 ? 'move' : 'moves'}`;
    this.slots.replaceChildren(...Array.from({length:Math.max(goal,n)},(_,i)=>
      el('i',{class:i<n?'filled':''},i<n ? icon('lock') : String(i+1))));
    this.advice.textContent = this.composing ? 'Pick a gesture, then a character or object.' : 'The timer starts on your first move.';
    if (this.composing && n > 0) {
      const result = this.recorder.evaluateCurrent(this.tenant,this.username);
      if (result && this.tab === 'enroll') {
        const min = this.policies[0]?.minEffectiveBits ?? Infinity;
        this.advice.textContent = result.effectiveMinBits < min
          ? 'For the standard policy, add moves or vary the gesture and view.' : 'Review your story or try it from memory.';
      } else this.advice.textContent = 'Imagine the last two figures meeting. What happens next?';
    }
    if (this.composing && impossibleRhythm(snapshot)) {
      this.advice.textContent = 'These pauses need more than ten seconds. Turn off rhythm or shorten the route.';
    }
    this.submit.replaceChildren(icon('arrow'), this.composing ? 'Test my memory' : this.study ? 'Check my route' : 'Sign in');
    this.tick();
  }

  private tick() {
    const {elapsedMs,moves} = this.recorder.snapshot();
    const wait = this.lockedUntil - Date.now();
    this.clock.textContent = this.composing ? 'Untimed' : formatDurationMs(Math.max(0,MAX_SEQUENCE_DURATION_MS-elapsedMs));
    if (this.tab === 'signin') {
      if (this.submit.disabled && wait <= 0) this.advice.textContent = 'You can try again.';
      this.submit.disabled = wait > 0 || !this.policies.length;
    }
    if (this.tab === 'signin' && wait > 0) this.advice.textContent = `Sign-in paused. Retry in ${formatDurationMs(wait)}.`;
    else if (!this.composing && elapsedMs > MAX_SEQUENCE_DURATION_MS) {
      this.advice.textContent = moves.length >= (this.study?.moves.length ?? 6) ? 'Time’s up. Submit these moves or start over.' : 'Time’s up. Start over to try again.';
    }
  }

  private advance() {
    const sequence = this.recorder.toPayload();
    if (this.composing) {
      if (sequence.moves.length < 6) {
        this.advice.textContent = 'Choose at least six figures. You can revisit any of them.';
        return;
      }
      if (impossibleRhythm(sequence)) return;
      this.study = sequence;
      this.restart();
      this.root.querySelector('.intro h1')!.textContent = 'Retrace your route';
      this.root.querySelector('.intro p')!.textContent = 'Repeat your story from memory, in the same order.';
      this.root.querySelector<HTMLInputElement>('#rhythm')!.disabled = true;
      this.root.querySelector<HTMLElement>('.edit')!.hidden = false;
      return;
    }
    if (this.study && !sameRoute(this.study, sequence)) {
      this.restart();
      this.advice.textContent = 'Not quite. Try again or return to your story.';
      return;
    }
    if (this.tab === 'practice') {
      this.restart();
      this.advice.textContent = 'You remembered it! Repeat the route or start a new one.';
      return;
    }
    if (sequence.moves.length < 6) {
      this.advice.textContent = 'Play at least six moves before signing in.';
      return;
    }
    this.identity(sequence);
  }

  private identity(sequence: SequencePayload) {
    const create = this.tab === 'enroll';
    const org = field('tenant-input','Organization ID',this.tenant,'[A-Za-z0-9][A-Za-z0-9\\-]{1,31}');
    const user = field('username-input','Username',this.username,'[A-Za-z0-9][A-Za-z0-9._\\-]{2,31}');
    const form = el('form',{},org.label,user.label);
    const policy = el('select',{id:'policy-select'});
    const display = el('input',{id:'display-input', maxlength:'48'});
    const action = el('button',{type:'submit',class:'primary'},create?'Save key':'Sign in');
    if (create) {
      const score = this.recorder.evaluateCurrent(this.tenant,this.username)!.effectiveMinBits;
      for (const p of this.policies) policy.append(el('option',{value:p.id},p.label));
      const note = el('p',{role:'status'});
      policy.onchange = () => {
        const p = this.policies[policy.selectedIndex]!;
        action.disabled = score < p.minEffectiveBits;
        note.textContent = action.disabled ? 'Below this policy’s minimum. Start a new story with more varied moves.' : 'This route meets the selected policy. The score cannot predict how easily someone could guess it.';
      };
      form.append(el('label',{class:'field'},'Display name (optional)',display),
        el('label',{class:'field'},'Retry policy',policy),note);
      policy.dispatchEvent(new Event('change'));
    }
    const error = el('p',{role:'alert'});
    form.append(error,action);
    const dialog = modal(create?'Route matched. Save your key':'Sign in',form);
    form.onsubmit = async event => {
      event.preventDefault();
      if (action.disabled) return;
      action.disabled = policy.disabled = true;
      dialog.oncancel = e => e.preventDefault();
      dialog.querySelector('button')!.disabled = true;
      this.tenant = org.input.value;
      this.username = user.input.value;
      const params = {tenantId:this.tenant,username:this.username};
      try {
        if (create) {
          await this.api.enroll({...params,sequence,displayName:display.value,lockoutProfile:this.policies[policy.selectedIndex]!.id});
        } else {
          const challenge = await this.api.challenge(params);
          if (challenge.lockout.isLocked) {
            this.lockedUntil = Date.now() + challenge.lockout.remainingMs;
            this.restart();
            dialog.close();
            return;
          }
          await this.api.verify({...params,sequence,challengeNonce:challenge.challengeNonce});
        }
        dialog.close();
        this.destroy();
        await this.session();
        this.setTab('vault');
      } catch (err) {
        const message = err instanceof ApiError ? err.message : 'Could not reach the server. Try again.';
        if (!create || !dialog.open) {
          if (err instanceof ApiError && err.details?.remainingMs) this.lockedUntil = Date.now()+Number(err.details.remainingMs);
          dialog.close();
          this.setTab('signin');
          this.status.textContent = message;
        } else {
          error.textContent = message;
          action.disabled = policy.disabled = false;
          dialog.oncancel = null;
          dialog.querySelector('button')!.disabled = false;
        }
      }
    };
  }

  private play() {
    const palace = this.palace = new Palace(this.world, move => {
      const result = this.recorder.recordMove(move);
      this.refresh();
      if (!result.accepted) this.advice.textContent = result.reason!;
    });
    const world = button(getSceneById(this.world).title,'down',()=>this.worldPicker(),'picker');
    world.prepend(el('img',{src:`/palace/world${this.world}.webp`,alt:''}));
    const title = this.tab === 'signin' ? 'Welcome back' : this.tab === 'practice' ? 'Practice a route' : 'Memory Palace';
    const hint = this.tab === 'signin' ? 'Choose your world and replay your key in ten seconds.' : this.tab === 'practice' ? 'Practice here without saving a key or using sign-in attempts.' : 'Create your key with 6–16 moves. Then repeat it from memory in 10 seconds.';
    const rhythm = el('input',{id:'rhythm',type:'checkbox',checked:this.recorder.snapshot().useCadence});
    rhythm.onchange = () => {this.recorder.setUseCadence(rhythm.checked); this.refresh();};
    const edit = button('Review original story','eye',()=>{
      const route = this.study!;
      const dialog = modal('Original story', renderMoveList(this.world,route.moves,route.useCadence),
        button('Start a new story','reset',()=>{dialog.close();this.setTab(this.tab);},'btn'));
      this.restart();
    },'edit');
    edit.hidden = true;
    const panel = el('aside',{class:'panel'},
      el('header',{},icon('route'),el('h2',{},'Your route'),this.count),
      this.slots,el('div',{class:'rail'},icon('hold'),this.clock,this.preview,this.undo,this.reset),
      palace.controls,el('label',{class:'rhythm'},rhythm,'Match the rhythm'),
      el('div',{class:'message',role:'status'},icon('bulb'),this.advice),this.submit,edit);
    this.root.append(el('main',{},el('div',{class:'intro'},el('div',{},el('h1',{},title),el('p',{},hint)),world),
      el('div',{class:'layout'},palace.element,panel)));
    palace.mount(this.renderer);
    this.recorder.setStudy(this.composing);
    this.submit.disabled = this.tab !== 'practice' && !this.policies.length;
    this.refresh();
    this.timer = setInterval(()=>this.tick(),100);
  }

  private render() {
    this.destroy();
    this.root.replaceChildren(this.header(),this.status);
    if (this.tab === 'vault') {
      const vault = renderVaultPanel(this.account,this.events,this.policies,{
        onPolicyChange:async profile=>{
          await this.api.updatePolicy(profile);
          await this.session();
          this.render();
        },
        onLogout:async()=>{await this.api.logout();this.signedOut();},
        onDeleteRequest:()=>{
          const dialog = modal('Delete account?',el('p',{},'This removes your saved key and ends all your sessions.'),
            button('Delete permanently','close',async()=>{await this.api.deleteAccount();dialog.close();this.signedOut();},'btn btn-danger'));
        },
      });
      this.root.append(el('main',{},vault));
    } else if (this.tab === 'lab') {
      const lab = el('main');
      const refresh = (n:number,c:boolean,p:string) => lab.replaceChildren(renderMathLab(this.wasm,this.policies,n,c,p,refresh));
      refresh(8,false,this.policies[0]!.id);
      this.root.append(lab);
    } else this.play();
    const footer = el('footer',{},'Pazzle · Prototype ',this.wasm.versionString());
    if (this.policies.length) footer.append(button('Math & lockout lab','compass',()=>this.setTab('lab'),'help'));
    this.root.append(footer);
  }

  private signedOut() {
    this.account = null;
    this.events = [];
    this.username = this.tenant = '';
    this.world = 0;
    this.recorder = new SequenceRecorder(this.wasm);
    this.setTab('signin');
  }
}

export async function autoMount(rendererFactory?: RendererFactory) {
  const root = document.getElementById('pazzle-root');
  if (!root) return;
  const response = await fetch('/wasm/pazzle_core.wasm');
  const wasm = await PazzleWasmEngine.fromBytes(await response.arrayBuffer());
  const app = new PazzleApp({root,wasm,api:new PazzleApiClient(),rendererFactory});
  await app.init();
  return app;
}
void autoMount();
