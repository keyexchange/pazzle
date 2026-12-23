import "./ui/styles.css";
import {
  DEFAULT_TARGET_BITS,
  type PlaceMode,
  type RandomJourney,
  type Uint32Source,
  bitsPerMove,
  cryptoUint32Source,
  isSameJourney,
  journeyStrength,
  meterEstimateBits,
  rollRandomJourney,
  studyCardText,
} from "./core/randomJourney.ts";
import { checkPalacePractice, type PracticeResult } from "./core/rehearsal.ts";
import { APP_VERSION } from "./core/version.ts";
import {
  type OutputProfileId,
  type SiteInputMode,
  getProfileSpec,
  normalizeSiteInput,
} from "./core/siteNormalize.ts";
import {
  MAX_SEQUENCE_DURATION_MS,
  MIN_SEQUENCE_MOVES,
  PalaceRecorder,
  SequenceRecorder,
} from "./core/sequenceRecorder.ts";
import { HARMONIC_LABELS, SECTOR_LABELS, VERB_LABELS, getSceneById } from "./scenes/catalog.ts";
import { Pazzle3DEngine, type RendererFactory } from "./scenes/engine.ts";
import { PalaceEngine } from "./scenes/palaceEngine.ts";
import { type ThumbRendererFactory, createThumbRenderer, renderThingThumbnails } from "./scenes/thumbnails.ts";
import { ACTION_LABELS, TINT_LABELS, VIEW_LABELS, getPalaceById } from "./scenes/palaces.ts";
import { ApiError, PazzleApiClient } from "./services/apiClient.ts";
import type {
  AppTab,
  AuditEventInfo,
  GeneratorSetupInfo,
  GeneratorStatusInfo,
  LockoutPolicyInfo,
  LockoutProfileId,
  LockoutStateInfo,
  PalaceSequencePayload,
  PublicAccountInfo,
  SeedMarkerInfo,
} from "./types.ts";
import {
  renderEntropyPanel,
  renderLockoutBanner,
  renderLogo,
  renderMathLab,
  renderMoveList,
  renderSceneStrip,
  renderVaultPanel,
} from "./ui/components.ts";
import { clearChildren, el, formatDurationMs } from "./ui/dom.ts";
import {
  CLIPBOARD_CLEAR_MS,
  type GeneratorOutputState,
  downloadTextFile,
  renderGeneratorSidePanel,
  renderGeneratorVaultCard,
  safeFilenameSlug,
} from "./ui/generatorUi.ts";
import {
  type FlowStep,
  actionChips,
  applyThumbnails,
  centerSelected,
  describeStation,
  renderPalaceEntropy,
  renderPalaceMoveList,
  renderPalaceStrip,
  renderStationPicker,
  renderStepBar,
  renderThingTray,
  setPressed,
  setTraySelection,
  tintChips,
} from "./ui/palaceUi.ts";
import { type RandomGeneratorState, renderRandomJourneyCard } from "./ui/randomJourneyUi.ts";
import { type HashOptions, mountShowcase, parseHash } from "./ui/showcase.ts";
import type { PalaceMove, ProtocolVersion, WasmEntropyEvaluation } from "./wasm/loader.ts";
import { PazzleWasmEngine, hexToBytes } from "./wasm/loader.ts";

export interface BootstrapOptions {
  root: HTMLElement;
  wasm: PazzleWasmEngine;
  api: PazzleApiClient;
  rendererFactory?: RendererFactory;
  reducedMotion?: boolean;
  hash?: HashOptions;
  /** Paints tray portraits. Defaults to a real WebGL painter unless a test renderer is injected. */
  thumbFactory?: ThumbRendererFactory | null;
  /** Random source for random journeys. Defaults to the browser CSPRNG (`crypto.getRandomValues`). */
  randomSource?: Uint32Source;
}

const FALLBACK_POLICY: LockoutPolicyInfo = {
  id: "enterprise",
  label: "Enterprise Standard",
  description: "",
  graceAttempts: 3,
  baseDelayMs: 2000,
  multiplier: 2,
  maxDelayMs: 86_400_000,
  autoResetQuietMs: 86_400_000,
  minEffectiveBits: 60,
};

/** A Vault action the server refused until the sign-in journey is replayed. */
interface ReauthRequest {
  accountId: string;
  /** Completes "Replay your sign-in journey to ...". */
  purpose: string;
  run: () => Promise<void>;
}

interface DragState {
  thing: number;
  pointerId: number;
  startX: number;
  startY: number;
  ghost: HTMLElement | null;
}

export class PazzleApp {
  private readonly root: HTMLElement;
  private readonly wasm: PazzleWasmEngine;
  private readonly api: PazzleApiClient;
  private readonly rendererFactory?: RendererFactory;
  private readonly hash: HashOptions;
  private readonly thumbFactory: ThumbRendererFactory | null;
  private thumbs = new Map<number, string[]>();

  // Memory palace (protocol 2)
  private readonly study: PalaceRecorder;
  private readonly run: PalaceRecorder;
  private readonly gen: PalaceRecorder;
  private palaceEngine: PalaceEngine | null = null;
  private palaceId = 0;
  private step: FlowStep = "study";
  private selectedThing = 0;
  private selectedAction = 0;
  private selectedTint = 0;
  private currentView = 0;
  private hoverText = "Point at a numbered station";
  private studyEval: WasmEntropyEvaluation | null = null;
  private practice: PracticeResult | null = null;
  private passedPayload: PalaceSequencePayload | null = null;
  private walking = false;
  private walkMoves: readonly PalaceMove[] = [];
  private drag: DragState | null = null;

  // Random journey (v2.2.0)
  private readonly randomSource: Uint32Source;
  private randomTarget = DEFAULT_TARGET_BITS;
  private randomPlaceMode: PlaceMode = "random";
  private randomJourney: RandomJourney | null = null;
  /** Whether the random journey is currently in the Generate recorder and in the study recorder. */
  private randomInGen = false;
  private randomInStudy = false;
  /** Shows placed things on the Generate tab while the random journey walk is on screen. */
  private randomPreview = false;
  private randomNotice: { kind: "info" | "ok" | "warn" | "error"; text: string } | null = null;

  // Shape worlds (protocol 1), kept for existing keys
  private readonly legacy: SequenceRecorder;
  private legacyEngine: Pazzle3DEngine | null = null;
  private legacyMode = false;
  private legacySceneId = 0;
  private legacyVerb = 0;
  private legacyHarmonic = 0;
  private legacySector = 0;
  private legacyEval: WasmEntropyEvaluation | null = null;
  private legacyHover = "Hover or press Tab to pick a shape";

  private activeTab: AppTab = "enroll";
  private tenantId = "acme-corp";
  private username = "";
  private displayName = "";
  private lockoutProfile: LockoutProfileId = "enterprise";
  private useCadence = false;

  private policies: LockoutPolicyInfo[] = [];
  private account: PublicAccountInfo | null = null;
  private reauth: ReauthRequest | null = null;
  private auditEvents: AuditEventInfo[] = [];
  private lockoutInfo: LockoutStateInfo | null = null;
  private runEval: WasmEntropyEvaluation | null = null;
  private genEval: WasmEntropyEvaluation | null = null;
  private genStatus: GeneratorStatusInfo | null = null;
  private genSetup: GeneratorSetupInfo | null = null;
  private genEnableTotpDraft = true;
  private genConfirmDisable = false;
  private genConfirmReset = false;
  private genBusy = false;
  private genVaultMessage: { kind: "info" | "ok" | "warn" | "error"; text: string } | null = null;
  private genTotpCode = "";
  private genSiteInput = "";
  private genSiteMode: SiteInputMode = "host";
  private genCounter = 1;
  private genProfile: OutputProfileId = "hex64";
  private genSeedMarker: SeedMarkerInfo | null = null;
  private genOutput: GeneratorOutputState | null = null;
  private genClipboardNotice: string | null = null;
  private genRootHex: string | null = null;
  private genRootConfirmed = false;
  private genRootTimer: ReturnType<typeof setTimeout> | null = null;
  private clipboardTimer: ReturnType<typeof setTimeout> | null = null;
  private lastCopiedValue: string | null = null;
  private statusMessage: { kind: "info" | "ok" | "warn" | "error"; text: string } | null = null;
  private theme: "light" | "dark" = "light";
  private readonly reducedMotion: boolean;

  private labMoves = 8;
  private labCadence = false;
  private labPolicyId = "enterprise";
  private labProtocol: ProtocolVersion = 2;

  private timerIntervalId: ReturnType<typeof setInterval> | null = null;
  private lockoutIntervalId: ReturnType<typeof setInterval> | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(options: BootstrapOptions) {
    this.root = options.root;
    this.wasm = options.wasm;
    this.api = options.api;
    this.rendererFactory = options.rendererFactory;
    this.hash = options.hash ?? parseHash("");
    this.thumbFactory = options.thumbFactory !== undefined ? options.thumbFactory : options.rendererFactory ? null : createThumbRenderer;
    this.reducedMotion = options.reducedMotion ?? this.detectReducedMotion();
    this.randomSource = options.randomSource ?? cryptoUint32Source();
    this.palaceId = this.hash.palace ?? 0;
    this.study = new PalaceRecorder(this.wasm, this.palaceId, this.useCadence, false);
    this.run = new PalaceRecorder(this.wasm, this.palaceId, this.useCadence, true);
    // Generator mode always keeps rhythm off and untimed so timing never alters derived passwords.
    this.gen = new PalaceRecorder(this.wasm, this.palaceId, false, false);
    this.legacy = new SequenceRecorder(this.wasm, 0, this.useCadence);
    if (this.hash.tab === "signin" || this.hash.tab === "generate" || this.hash.tab === "lab" || this.hash.tab === "vault") {
      this.activeTab = this.hash.tab;
    }
    this.theme = this.hash.theme ?? this.detectInitialTheme();
    document.documentElement.setAttribute("data-theme", this.theme);
    globalThis.addEventListener("pointermove", this.onWindowPointerMove);
    globalThis.addEventListener("pointerup", this.onWindowPointerUp);
  }

  private detectReducedMotion(): boolean {
    return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  private detectInitialTheme(): "light" | "dark" {
    return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  async init(): Promise<void> {
    try {
      const [polRes, sessRes] = await Promise.all([this.api.listPolicies(), this.api.getSession()]);
      this.policies = polRes.policies;
      this.account = sessRes.account;
      this.auditEvents = sessRes.auditEvents;
      if (this.policies.length > 0) {
        this.labPolicyId = this.policies[0]!.id;
      }
      if (this.account) {
        await this.refreshGeneratorStatus();
      }
    } catch {
      this.statusMessage = { kind: "error", text: "Could not reach the Pazzle server. Start the server and reload." };
    }
    this.render();
    if (this.hash.demo > 0 && this.activeTab === "enroll") {
      this.placeDemoJourney(this.hash.demo);
      if (this.hash.practice) {
        this.setStep("practice");
      }
    }
    if (this.hash.walk) {
      this.walkRoute();
    }
    this.startTimers();
  }

  destroy(): void {
    if (this.timerIntervalId !== null) {
      clearInterval(this.timerIntervalId);
      this.timerIntervalId = null;
    }
    if (this.lockoutIntervalId !== null) {
      clearInterval(this.lockoutIntervalId);
      this.lockoutIntervalId = null;
    }
    globalThis.removeEventListener("pointermove", this.onWindowPointerMove);
    globalThis.removeEventListener("pointerup", this.onWindowPointerUp);
    this.clearGeneratorSecret();
    this.flushClipboardOnTeardown();
    this.randomJourney = null;
    this.disposeEngines();
  }

  // ------------------------------------------------------------ public actions

  toggleTheme(): void {
    this.theme = this.theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", this.theme);
    this.render();
  }

  setTab(tab: AppTab): void {
    this.activeTab = tab;
    // Leaving the tab abandons the request, so a later sign-in never triggers it by surprise.
    this.reauth = null;
    this.statusMessage = null;
    this.lockoutInfo = null;
    this.legacyMode = false;
    this.run.reset();
    this.runEval = null;
    this.gen.reset();
    this.genEval = null;
    this.randomPreview = false;
    // The study journey survives a tab change; the Generate recorder was just reset.
    this.randomInGen = false;
    this.randomNotice = null;
    if (tab === "signin") {
      this.step = "study";
    }
    this.render();
  }

  getPalaceEngine(): PalaceEngine | null {
    return this.palaceEngine;
  }

  getLegacyEngine(): Pazzle3DEngine | null {
    return this.legacyEngine;
  }

  selectPalace(id: number): void {
    this.palaceId = id;
    this.study.setPalace(id);
    this.run.setPalace(id);
    this.gen.setPalace(id);
    this.studyEval = null;
    this.runEval = null;
    this.genEval = null;
    this.practice = null;
    this.passedPayload = null;
    this.step = "study";
    this.selectedThing = 0;
    this.walking = false;
    this.randomPreview = false;
    this.randomInGen = false;
    this.randomInStudy = false;
    this.palaceEngine?.loadPalace(id);
    this.hoverText = describeStation(id, null);
    this.render();
  }

  setStep(step: FlowStep): void {
    this.step = step;
    this.statusMessage = null;
    this.practice = step === "practice" ? null : this.practice;
    this.run.reset();
    this.runEval = null;
    this.stopWalk();
    this.render();
  }

  selectThing(index: number): void {
    this.selectedThing = ((index % 24) + 24) % 24;
    setTraySelection(this.root.querySelector("[data-role='tray']"), this.selectedThing);
    this.updateHud();
  }

  selectAction(id: number): void {
    this.selectedAction = id;
    setPressed(this.root.querySelector("[data-role='actions']"), id);
  }

  selectTint(id: number): void {
    this.selectedTint = id;
    setPressed(this.root.querySelector("[data-role='tints']"), id);
  }

  /** Is the visible scene recording into the untimed study journey? */
  private isStudy(): boolean {
    return this.activeTab === "enroll" && this.step === "study";
  }

  private activeRecorder(): PalaceRecorder {
    if (this.activeTab === "generate") {
      return this.gen;
    }
    return this.isStudy() || (this.activeTab === "enroll" && this.step === "enroll") ? this.study : this.run;
  }

  /** One move: the selected thing goes to this station with the sticky action, tint and view. */
  placeAt(station: number): void {
    if (this.walking || (this.activeTab === "enroll" && this.step === "enroll")) {
      return;
    }
    const rec = this.activeRecorder();
    const res = rec.recordMove({
      locus: station,
      item: this.selectedThing,
      action: this.selectedAction,
      view: this.currentView,
      tint: this.selectedTint,
      tenantId: this.tenantId || "acme-corp",
      username: this.username || "preview-user",
    });
    if (!res.accepted) {
      this.statusMessage = { kind: "warn", text: res.reason! };
      this.renderSidePanel();
      return;
    }
    if (rec === this.study) {
      this.studyEval = res.evaluation;
      this.passedPayload = null;
      this.practice = null;
    } else if (rec === this.gen) {
      this.genEval = res.evaluation;
    } else {
      this.runEval = res.evaluation;
    }
    this.statusMessage = null;
    this.palaceEngine?.pulse(station, this.selectedTint);
    this.syncPlacements();
    if (this.activeTab === "enroll" && this.step === "practice" && res.state.moves.length === this.study.snapshot().moves.length) {
      this.checkPractice();
      return;
    }
    this.renderSidePanel();
  }

  checkPractice(): PracticeResult {
    const result = checkPalacePractice(this.study.toPayload(), this.run.toPayload());
    const snap = this.run.snapshot();
    const inTime = !snap.expired;
    const ok = result.ok && inTime;
    this.practice = ok ? result : { ...result, ok: false, message: inTime ? result.message : "Out of time. The journey has to fit in 10 seconds." };
    this.passedPayload = ok ? this.run.toPayload() : null;
    this.statusMessage = ok
      ? { kind: "ok", text: `Well done. ${result.message} in ${(snap.elapsedMs / 1000).toFixed(1)} s. You can enroll now.` }
      : { kind: "warn", text: this.practice.message };
    this.render();
    return this.practice;
  }

  undo(): void {
    const rec = this.activeRecorder();
    this.randomPreview = false;
    rec.undoLast();
    const ev = rec.evaluateCurrent(this.tenantId || "acme-corp", this.username || "preview-user");
    if (rec === this.study) {
      this.studyEval = ev;
      this.passedPayload = null;
      this.randomInStudy = false;
    } else if (rec === this.gen) {
      this.genEval = ev;
    } else {
      this.runEval = ev;
    }
    this.syncPlacements();
    this.renderSidePanel();
  }

  startOver(): void {
    const rec = this.activeRecorder();
    this.randomPreview = false;
    rec.reset();
    if (rec === this.study) {
      this.studyEval = null;
      this.passedPayload = null;
      this.practice = null;
      this.randomInStudy = false;
    } else if (rec === this.gen) {
      this.genEval = null;
    } else {
      this.runEval = null;
    }
    this.statusMessage = null;
    this.stopWalk();
    this.syncPlacements();
    this.renderSidePanel();
  }

  walkRoute(): boolean {
    const eng = this.palaceEngine;
    const moves = this.study.snapshot().moves;
    if (!eng || !this.isStudyVisible() || moves.length === 0) {
      return false;
    }
    this.walkMoves = moves;
    this.walking = eng.startWalk(moves.map((m) => m.locus));
    this.updateHud();
    return this.walking;
  }

  stopWalk(): void {
    this.walking = false;
    this.palaceEngine?.stopWalk();
    this.endRandomPreview();
  }

  overview(): void {
    this.walking = false;
    this.palaceEngine?.resetView();
    this.endRandomPreview();
  }

  /** Hide placed things again on the blind Generate scene once the random journey walk is over. */
  private endRandomPreview(): void {
    if (!this.randomPreview) {
      return;
    }
    this.randomPreview = false;
    this.syncPlacements();
  }

  setUseCadence(on: boolean): void {
    this.useCadence = on;
    this.study.setUseCadence(on);
    this.run.setUseCadence(on);
    this.legacy.setUseCadence(on);
    this.study.reset();
    this.run.reset();
    this.studyEval = null;
    this.runEval = null;
    this.passedPayload = null;
    this.practice = null;
    this.randomInStudy = false;
    this.syncPlacements();
    this.renderSidePanel();
  }

  /** Lay out a sample journey (used by `#demo=N` for screenshots); camera turns are real. */
  placeDemoJourney(count: number): void {
    const eng = this.palaceEngine;
    if (!eng) {
      return;
    }
    for (let i = 0; i < count; i += 1) {
      if (i % 3 === 2) {
        eng.stepOrbitAzimuth(1);
      }
      this.selectThing((i * 7 + 3) % 24);
      this.selectAction(i % 6);
      this.selectTint(i % 4);
      this.placeAt((i * 5 + 1) % 24);
    }
    eng.resetView();
  }

  private isStudyVisible(): boolean {
    return this.activeTab === "enroll" && this.step !== "practice";
  }

  private syncPlacements(): void {
    const eng = this.palaceEngine;
    if (!eng) {
      return;
    }
    const moves = this.activeRecorder().snapshot().moves;
    eng.setPlacements(moves.map((m) => ({ station: m.locus, thing: m.item, action: m.action, tint: m.tint })));
    eng.setThingsHidden(!(this.isStudyVisible() || this.randomPreview));
  }

  // ------------------------------------------------------------ random journey (v2.2.0)

  /** Where the generator stands for the Random journey card. */
  private randomGeneratorState(): RandomGeneratorState {
    const status = this.account ? this.genStatus?.status : undefined;
    return status === "pending" || status === "active" ? status : "unavailable";
  }

  setRandomTarget(bits: number): void {
    this.randomTarget = bits;
    this.renderSidePanel();
  }

  setRandomPlaceMode(mode: PlaceMode): void {
    this.randomPlaceMode = mode;
    this.renderSidePanel();
  }

  /** Clear a random journey that is still sitting in a recorder. */
  private unloadRandomJourney(): void {
    if (this.randomInGen) {
      this.gen.reset();
      this.genEval = null;
    }
    if (this.randomInStudy) {
      this.study.reset();
      this.studyEval = null;
      this.passedPayload = null;
      this.practice = null;
    }
    this.randomInGen = false;
    this.randomInStudy = false;
    this.randomPreview = false;
  }

  /** Draw a new random journey with the CSPRNG. Any previous random journey is thrown away. */
  rollRandom(): RandomJourney {
    this.stopWalk();
    this.unloadRandomJourney();
    const journey = rollRandomJourney({
      targetBits: this.randomTarget,
      perMoveBits: bitsPerMove(this.wasm),
      placeMode: this.randomPlaceMode,
      currentPalaceId: this.palaceId,
      next: this.randomSource,
    });
    this.randomJourney = journey;
    this.randomNotice = null;
    if (this.activeTab === "enroll") {
      if (this.useCadence) {
        this.setUseCadence(false);
      }
      this.loadRandomJourney(this.study);
    }
    this.syncPlacements();
    this.renderSidePanel();
    return journey;
  }

  discardRandom(): void {
    this.stopWalk();
    this.unloadRandomJourney();
    this.randomJourney = null;
    this.randomNotice = { kind: "info", text: "Random journey discarded." };
    this.syncPlacements();
    this.renderSidePanel();
  }

  /** Put the random journey into a recorder, switching palace first when needed. */
  private loadRandomJourney(rec: PalaceRecorder): void {
    const journey = this.randomJourney!;
    if (journey.palaceId !== this.palaceId) {
      this.selectPalace(journey.palaceId);
    }
    rec.reset();
    let evaluation: WasmEntropyEvaluation | null = null;
    for (const m of journey.moves) {
      evaluation = rec.recordMove({
        locus: m.locus,
        item: m.item,
        action: m.action,
        view: m.view,
        tint: m.tint,
        tenantId: this.tenantId || "acme-corp",
        username: this.username || "preview-user",
      }).evaluation;
    }
    if (rec === this.gen) {
      this.genEval = evaluation;
      this.randomInGen = true;
    } else {
      this.studyEval = evaluation;
      this.passedPayload = null;
      this.practice = null;
      this.randomInStudy = true;
    }
  }

  /** Load the random journey into the scene and walk it, showing each thing as it goes. */
  showRandomWalk(): boolean {
    const journey = this.randomJourney;
    if (!journey) {
      return false;
    }
    this.stopWalk();
    const onGenerate = this.activeTab === "generate";
    this.loadRandomJourney(onGenerate ? this.gen : this.study);
    this.randomPreview = onGenerate;
    this.syncPlacements();
    this.walkMoves = journey.moves;
    this.walking = this.palaceEngine!.startWalk(journey.moves.map((m) => m.locus));
    this.renderSidePanel();
    return this.walking;
  }

  /**
   * Load the random journey into the Generate scene and run the normal generator pipeline
   * (canonical bytes, OPRF, Argon2id, BLAKE3). Pending generators take it as the setup journey.
   */
  async useRandomJourneyAndGenerate(): Promise<void> {
    if (!this.randomJourney || this.randomGeneratorState() === "unavailable") {
      this.randomNotice = {
        kind: "warn",
        text: "Sign in and set up the generator in Vault first. The journey stays here so you can keep studying or save it.",
      };
      this.renderSidePanel();
      return;
    }
    this.stopWalk();
    // A cached root from an earlier journey would skip the pipeline, so drop it first. The
    // clipboard timer keeps running so a copied study card is still cleared after 30 s.
    this.clearCachedRoot();
    this.loadRandomJourney(this.gen);
    this.randomPreview = false;
    this.randomNotice = null;
    this.syncPlacements();
    await this.submitGenerate();
  }

  copyRandomStudyCard(): Promise<void> {
    const journey = this.randomJourney!;
    const text = studyCardText(journey, journeyStrength(this.wasm, journey), APP_VERSION);
    return this.copySecretWithAutoClear(text, "Study card").then(() => {
      this.randomNotice = { kind: "info", text: this.genClipboardNotice! };
      this.renderSidePanel();
    });
  }

  saveRandomStudyCard(): void {
    const journey = this.randomJourney!;
    downloadTextFile("pazzle-random-journey.txt", studyCardText(journey, journeyStrength(this.wasm, journey), APP_VERSION));
    this.randomNotice = {
      kind: "warn",
      text: "Saved pazzle-random-journey.txt. It is as sensitive as your password: keep it safe and delete it once you know the journey.",
    };
    this.renderSidePanel();
  }

  private buildRandomCard(variant: "generate" | "study"): HTMLElement {
    const journey = this.randomJourney;
    return renderRandomJourneyCard(
      {
        variant,
        targetBits: this.randomTarget,
        placeMode: this.randomPlaceMode,
        perMoveBits: bitsPerMove(this.wasm),
        currentPalaceTitle: getPalaceById(this.palaceId).title,
        journey,
        strength: journey ? journeyStrength(this.wasm, journey) : null,
        estimatorBits: journey ? meterEstimateBits(this.wasm, journey, this.tenantId || "acme-corp", this.username || "preview-user") : null,
        generatorState: this.randomGeneratorState(),
        loaded: this.randomInStudy,
        busy: this.genBusy,
        notice: this.randomNotice,
      },
      {
        onTargetChange: (bits) => this.setRandomTarget(bits),
        onPlaceModeChange: (mode) => this.setRandomPlaceMode(mode),
        onRoll: () => void this.rollRandom(),
        onShowWalk: () => void this.showRandomWalk(),
        onUseAndGenerate: () => void this.useRandomJourneyAndGenerate(),
        onCopy: () => void this.copyRandomStudyCard(),
        onSave: () => this.saveRandomStudyCard(),
        onDiscard: () => this.discardRandom(),
      },
    );
  }

  // ------------------------------------------------------------ drag from tray

  private readonly startDrag = (thing: number, e: PointerEvent): void => {
    if (e.button !== 0 || this.walking) {
      return;
    }
    this.drag = { thing, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, ghost: null };
  };

  private readonly onWindowPointerMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) {
      return;
    }
    if (!d.ghost) {
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      // Mostly vertical motion starts a drag; sideways motion scrolls the tray.
      if (Math.hypot(dx, dy) < 10 || Math.abs(dy) < Math.abs(dx) * 0.6) {
        return;
      }
      const thing = getPalaceById(this.palaceId).things[d.thing]!;
      d.ghost = el("div", { class: "drag-ghost", "aria-hidden": "true" }, thing.name);
      document.body.appendChild(d.ghost);
      this.selectThing(d.thing);
    }
    d.ghost.style.transform = `translate(${Math.round(e.clientX)}px, ${Math.round(e.clientY)}px)`;
  };

  private readonly onWindowPointerUp = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) {
      return;
    }
    this.drag = null;
    if (!d.ghost) {
      return;
    }
    d.ghost.remove();
    const station = this.palaceEngine?.stationAtClient(e.clientX, e.clientY) ?? null;
    if (station !== null) {
      this.placeAt(station);
    }
  };

  // ------------------------------------------------------------ server calls

  async submitEnroll(): Promise<void> {
    const payload = this.passedPayload;
    if (!payload) {
      return;
    }
    try {
      const res = await this.api.enroll({
        tenantId: this.tenantId,
        username: this.username,
        displayName: this.displayName || this.username,
        lockoutProfile: this.lockoutProfile,
        sequence: payload,
      });
      this.account = res.account;
      const sess = await this.api.getSession();
      this.auditEvents = sess.auditEvents;
      await this.refreshGeneratorStatus();
      this.study.reset();
      this.run.reset();
      this.studyEval = null;
      this.passedPayload = null;
      this.practice = null;
      this.step = "study";
      this.statusMessage = {
        kind: "ok",
        text: `Enrolled ${res.account.displayName} with ${res.evaluation.effectiveMinBits.toFixed(1)} effective bits (like a ${res.evaluation.equivAscii95Len.toFixed(1)}-character random password).`,
      };
      this.activeTab = "vault";
      this.render();
    } catch (err) {
      this.statusMessage = { kind: "error", text: err instanceof ApiError ? err.message : "Enrollment failed." };
      this.renderSidePanel();
    }
  }

  async submitSignIn(): Promise<void> {
    const payload = this.legacyMode ? this.legacy.toPayload() : this.run.toPayload();
    try {
      const chal = await this.api.challenge({ tenantId: this.tenantId, username: this.username });
      this.lockoutInfo = chal.lockout;
      if (chal.lockout.isLocked) {
        this.statusMessage = { kind: "error", text: `Account locked for ${formatDurationMs(chal.lockout.remainingMs)}. Wait for the countdown.` };
        this.renderSidePanel();
        return;
      }
      const verified = await this.api.verify({
        tenantId: this.tenantId,
        username: this.username,
        challengeNonce: chal.challengeNonce,
        sequence: payload,
      });
      this.account = verified.account;
      this.lockoutInfo = null;
      const sess = await this.api.getSession();
      this.auditEvents = sess.auditEvents;
      await this.refreshGeneratorStatus();
      this.resetRuns();
      this.statusMessage = { kind: "ok", text: `Signed in as ${verified.account.displayName} in ${(payload.durationMs / 1000).toFixed(1)} s.` };
      this.activeTab = "vault";
      this.legacyMode = false;
      const request = this.reauth;
      this.reauth = null;
      if (request && request.accountId !== verified.account.id) {
        this.statusMessage = { kind: "warn", text: "You signed in to a different account, so nothing was changed." };
      }
      this.render();
      if (request && request.accountId === verified.account.id) {
        await request.run();
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.details) {
          this.lockoutInfo = {
            isLocked: err.code === "ACCOUNT_LOCKED",
            remainingMs: Number(err.details.remainingMs ?? 0),
            failedAttempts: Number(err.details.failedAttempts ?? 0),
            nextFailureDelayMs: Number(err.details.nextFailureDelayMs ?? 0),
            autoResetAtMs: typeof err.details.autoResetAtMs === "number" ? err.details.autoResetAtMs : null,
          };
        }
        this.statusMessage = { kind: "error", text: err.message };
      } else {
        this.statusMessage = { kind: "error", text: "Sign-in request failed." };
      }
      this.resetRuns();
      this.renderSidePanel();
    }
  }

  private resetRuns(): void {
    this.run.reset();
    this.runEval = null;
    this.gen.reset();
    this.genEval = null;
    this.legacy.reset();
    this.legacyEval = null;
    this.legacyEngine?.clearTrail();
    this.syncPlacements();
  }

  /**
   * When the server wants the journey replayed first, open Sign in and remember what to do after.
   * Returns false for any other error, which the caller shows itself.
   */
  private askForJourney(err: unknown, purpose: string, run: () => Promise<void>): boolean {
    if (!(err instanceof ApiError) || err.code !== "REAUTH_REQUIRED") {
      return false;
    }
    const account = this.account!;
    this.tenantId = account.tenantId;
    this.setTab("signin");
    this.reauth = { accountId: account.id, purpose, run };
    this.renderSidePanel();
    return true;
  }

  private reauthBlock(card: HTMLElement): void {
    if (!this.reauth) {
      return;
    }
    card.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": "warn", role: "status", "data-role": "reauth-banner" },
        `Replay your sign-in journey to ${this.reauth.purpose}. This happens as soon as you sign in.`,
      ),
    );
    card.appendChild(el("div", { class: "control-row" }, this.button("Cancel", () => this.setTab("vault"), { role: "reauth-cancel" })));
  }

  // ------------------------------------------------------------ generator (v2.1.0)

  async refreshGeneratorStatus(): Promise<void> {
    this.genStatus = await this.api.generatorStatus();
    if (this.genStatus.seedMarker) {
      this.genSeedMarker = this.genStatus.seedMarker;
    }
  }

  /** Drop the cached session root and the derived output; leaves clipboard auto-clear running. */
  private clearCachedRoot(): void {
    this.genRootHex = null;
    this.genRootConfirmed = false;
    this.genOutput = null;
    if (this.genRootTimer !== null) {
      clearTimeout(this.genRootTimer);
      this.genRootTimer = null;
    }
  }

  /**
   * Drop the cached root and derived output. A pending 30 s clipboard clear keeps running, so a
   * copied password or study card is still wiped after edits, Clear secret, sign-out or delete.
   */
  clearGeneratorSecret(): void {
    this.clearCachedRoot();
    this.genClipboardNotice = null;
  }

  /** On teardown, cancel the timer and wipe the clipboard now if it still holds what we copied. */
  private flushClipboardOnTeardown(): void {
    if (this.clipboardTimer === null) {
      return;
    }
    clearTimeout(this.clipboardTimer);
    this.clipboardTimer = null;
    const clip = navigator.clipboard;
    const copied = this.lastCopiedValue;
    this.lastCopiedValue = null;
    void Promise.resolve()
      .then(() => clip.readText())
      .then((current) => (current === copied ? clip.writeText("") : undefined))
      .catch(() => undefined);
  }

  private scheduleRootExpiry(): void {
    if (this.genRootTimer !== null) {
      clearTimeout(this.genRootTimer);
    }
    this.genRootTimer = setTimeout(() => {
      this.clearGeneratorSecret();
      this.renderSidePanel();
    }, 5 * 60 * 1000);
  }

  private recomputeCachedSiteOutput(): boolean {
    if (!this.genRootHex) {
      return false;
    }
    const norm = normalizeSiteInput(this.genSiteInput, this.genSiteMode);
    if (!norm.ok) {
      return false;
    }
    const spec = getProfileSpec(this.genProfile);
    const derived = this.wasm.deriveSiteOutput(this.genRootHex, norm.normalized, this.genCounter, spec.code);
    this.genOutput = {
      site: norm.normalized,
      counter: this.genCounter,
      derived,
      confirmed: this.genRootConfirmed,
      revealProfile: false,
      revealFullHash: false,
    };
    return true;
  }

  async copySecretWithAutoClear(value: string, label: string): Promise<void> {
    const clip = navigator.clipboard;
    if (!clip || typeof clip.writeText !== "function") {
      this.genClipboardNotice = `Clipboard is unavailable here. Use See to copy ${label.toLowerCase()} manually.`;
      this.renderSidePanel();
      return;
    }
    try {
      await clip.writeText(value);
    } catch {
      this.genClipboardNotice = `Could not access clipboard. Use See to copy ${label.toLowerCase()} manually.`;
      this.renderSidePanel();
      return;
    }
    this.lastCopiedValue = value;
    this.genClipboardNotice = `${label} copied. Clipboard will clear after 30s if unchanged.`;
    if (this.clipboardTimer !== null) {
      clearTimeout(this.clipboardTimer);
    }
    this.clipboardTimer = setTimeout(async () => {
      try {
        if (typeof clip.readText === "function" && (await clip.readText()) === this.lastCopiedValue) {
          await clip.writeText("");
          this.genClipboardNotice = "Clipboard cleared after 30s.";
        }
      } catch {
        this.genClipboardNotice = "Clear your clipboard manually when finished.";
      }
      this.lastCopiedValue = null;
      this.clipboardTimer = null;
      this.renderSidePanel();
    }, CLIPBOARD_CLEAR_MS);
    this.renderSidePanel();
  }

  async startGeneratorSetup(): Promise<void> {
    this.genBusy = true;
    this.genVaultMessage = null;
    this.genConfirmReset = false;
    this.genConfirmDisable = false;
    this.render();
    try {
      const setup = await this.api.generatorSetup(this.genEnableTotpDraft);
      this.genSetup = setup;
      this.genSeedMarker = setup.seedMarker;
      await this.refreshGeneratorStatus();
      this.genVaultMessage = {
        kind: "ok",
        text: setup.totpEnabled
          ? "Generator setup created. Scan the QR code and save your recovery codes before confirming in Generate."
          : "Generator setup created. Open Generate to confirm your journey.",
      };
    } catch (err) {
      this.genVaultMessage = { kind: "error", text: err instanceof ApiError ? err.message : "Could not start setup." };
    }
    this.genBusy = false;
    this.render();
  }

  async disableGenerator(message = "Password generator turned off.", purpose = "turn off the generator"): Promise<void> {
    this.genBusy = true;
    this.genConfirmDisable = false;
    this.genConfirmReset = false;
    try {
      await this.api.generatorDisable();
      this.genSetup = null;
      this.genSeedMarker = null;
      this.clearGeneratorSecret();
      await this.refreshGeneratorStatus();
      this.genVaultMessage = { kind: "info", text: message };
    } catch (err) {
      this.genBusy = false;
      if (this.askForJourney(err, purpose, () => this.disableGenerator(message, purpose))) {
        return;
      }
      this.genVaultMessage = { kind: "error", text: err instanceof ApiError ? err.message : "Could not turn off generator." };
    }
    this.genBusy = false;
    this.render();
  }

  async exportGeneratorSettings(): Promise<void> {
    try {
      const bundle = await this.api.generatorExport();
      downloadTextFile("pazzle-generator-settings.json", `${JSON.stringify(bundle, null, 2)}\n`);
      this.genVaultMessage = { kind: "ok", text: "Exported non-secret generator settings to pazzle-generator-settings.json." };
    } catch (err) {
      this.genVaultMessage = { kind: "error", text: err instanceof ApiError ? err.message : "Could not export settings." };
    }
    this.render();
  }

  /** The policy a generator journey is held to: the signed-in account's own, when there is one. */
  private generatorPolicy(): LockoutPolicyInfo {
    return this.account?.policy ?? this.policy();
  }

  /**
   * Bits to hold a setup journey to. The meter assumes a person chose the moves. An unedited
   * random journey was drawn uniformly, so its true strength counts instead.
   */
  private setupJourneyBits(payload: PalaceSequencePayload, meterBits: number): number {
    const drawn = this.randomJourney;
    if (!drawn || !isSameJourney(drawn, payload.sceneId, payload.moves)) {
      return meterBits;
    }
    return Math.max(meterBits, journeyStrength(this.wasm, drawn).trueBits);
  }

  /**
   * Why this journey may not activate the generator, or null when it may continue. The server
   * only sees a blinded journey, so the strength minimum can only be enforced here. The status is
   * read fresh because another tab may have reset the generator or signed in, and it is read for
   * every journey so the request itself does not tell the server that a journey is weak.
   */
  private async setupRefusal(bits: number): Promise<string | null> {
    let fresh: GeneratorStatusInfo;
    try {
      fresh = await this.api.generatorStatus();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null; // Signed out: the server never activates a generator without a session.
      }
      throw err;
    }
    this.genStatus = fresh;
    if (fresh.status !== "pending") {
      return null; // Already active: refusing now would lock people out of existing passwords.
    }
    if (!this.account) {
      return "You signed in from another tab, and this generator is still waiting for its first journey. Reload this page to confirm setup.";
    }
    const min = this.generatorPolicy().minEffectiveBits;
    if (bits >= min) {
      return null;
    }
    return `This journey is too easy to guess: ${bits.toFixed(1)} bits, and your policy needs at least ${min}. Use more moves, different things and stations, and vary the actions, glows and views, or roll a random journey below.`;
  }

  async submitGenerate(): Promise<void> {
    const setupPending = Boolean(this.account && this.genStatus?.status === "pending");
    const norm = normalizeSiteInput(this.genSiteInput, this.genSiteMode);
    if (!setupPending && !norm.ok) {
      this.statusMessage = { kind: "warn", text: norm.message };
      this.renderSidePanel();
      return;
    }
    if (!setupPending && this.genRootHex && this.genRootConfirmed && norm.ok) {
      this.recomputeCachedSiteOutput();
      this.statusMessage = { kind: "ok", text: `Derived output for ${norm.normalized} (counter ${this.genCounter}) from cached session root.` };
      this.renderSidePanel();
      return;
    }

    const payload = this.gen.toPayload();
    const evalRes = this.wasm.evaluateSequence({
      ...payload,
      tenantId: this.tenantId || "acme-corp",
      username: this.username || "preview-user",
    });
    if (!evalRes.ok) {
      this.statusMessage = { kind: "warn", text: "Place 6 to 16 moves in the palace first." };
      this.renderSidePanel();
      return;
    }

    this.genBusy = true;
    this.statusMessage = { kind: "info", text: "Running blinded server evaluation and Argon2id..." };
    this.renderSidePanel();

    const inputBytes = hexToBytes(evalRes.canonicalHex);
    const setupBits = this.setupJourneyBits(payload, evalRes.effectiveMinBits);
    try {
      const refusal = await this.setupRefusal(setupBits);
      if (refusal) {
        this.statusMessage = { kind: "warn", text: refusal };
        return;
      }
      const blindSeed = new Uint8Array(64);
      crypto.getRandomValues(blindSeed);
      const blinded = this.wasm.oprfBlind(inputBytes, blindSeed);
      blindSeed.fill(0);

      const evaluated = await this.api.generatorEvaluate({
        tenantId: this.tenantId,
        username: this.username,
        blindedElementHex: blinded.blindedHex,
        totpCode: this.genTotpCode.trim() || undefined,
      });
      this.genSeedMarker = evaluated.seedMarker;
      const oprfOutHex = this.wasm.oprfFinalize(inputBytes, blinded.stateHex, evaluated.evaluatedElementHex);
      const rootHex = this.wasm.argon2idRoot(oprfOutHex, evaluated.userSeedHex, evaluated.kdf);
      const siteLabel = norm.ok ? norm.normalized : "setup-check";
      const spec = getProfileSpec(this.genProfile);
      const derived = this.wasm.deriveSiteOutput(rootHex, siteLabel, this.genCounter, spec.code);

      let confirmed = false;
      let activated = false;
      try {
        const conf = await this.api.generatorConfirm({
          tenantId: this.tenantId,
          username: this.username,
          attemptId: evaluated.attemptId,
          verifierHex: derived.verifierHex,
        });
        confirmed = conf.confirmed;
        activated = conf.activated;
      } catch (confErr) {
        if (confErr instanceof ApiError) {
          if (confErr.details) {
            this.lockoutInfo = {
              isLocked: confErr.code === "GENERATOR_LOCKED",
              remainingMs: Number(confErr.details.remainingMs ?? 0),
              failedAttempts: Number(confErr.details.failedAttempts ?? 0),
              nextFailureDelayMs: Number(confErr.details.nextFailureDelayMs ?? 0),
              autoResetAtMs: typeof confErr.details.autoResetAtMs === "number" ? confErr.details.autoResetAtMs : null,
            };
          }
          this.statusMessage = { kind: confErr.code === "GENERATOR_LOCKED" ? "error" : "warn", text: confErr.message };
        } else {
          this.statusMessage = { kind: "warn", text: "Could not confirm journey with server. Do not paste this password." };
        }
      }

      if (confirmed) {
        this.genRootHex = rootHex;
        this.genRootConfirmed = true;
        this.scheduleRootExpiry();
        this.lockoutInfo = null;
      } else {
        this.genRootHex = null;
        this.genRootConfirmed = false;
      }
      this.genTotpCode = "";
      this.gen.reset();
      this.genEval = null;
      this.randomPreview = false;
      this.randomInGen = false;
      this.syncPlacements();

      if (activated) {
        this.genSetup = null;
        await this.refreshGeneratorStatus();
        const sess = await this.api.getSession();
        this.auditEvents = sess.auditEvents;
        this.statusMessage = {
          kind: "ok",
          text: `Generator active. Remember your two key-check words: ${derived.keyCheckWords[0]} · ${derived.keyCheckWords[1]}.`,
        };
      } else if (confirmed) {
        this.statusMessage = {
          kind: "ok",
          text: `Verified. Derived password and full 256-bit BLAKE3 hash for ${siteLabel}.`,
        };
      }

      if (norm.ok) {
        this.genOutput = {
          site: norm.normalized,
          counter: this.genCounter,
          derived,
          confirmed,
          revealProfile: false,
          revealFullHash: false,
        };
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.details) {
          this.lockoutInfo = {
            isLocked: err.code === "GENERATOR_LOCKED",
            remainingMs: Number(err.details.remainingMs ?? 0),
            failedAttempts: Number(err.details.failedAttempts ?? 0),
            nextFailureDelayMs: Number(err.details.nextFailureDelayMs ?? 0),
            autoResetAtMs: typeof err.details.autoResetAtMs === "number" ? err.details.autoResetAtMs : null,
          };
        }
        this.statusMessage = { kind: "error", text: err.message };
      } else {
        this.statusMessage = { kind: "error", text: "Password generation failed." };
      }
    } finally {
      inputBytes.fill(0);
      this.genBusy = false;
      this.renderSidePanel();
    }
  }

  // ------------------------------------------------------------ legacy v1

  setLegacyMode(on: boolean): void {
    this.legacyMode = on;
    this.statusMessage = null;
    this.legacy.reset();
    this.legacyEval = null;
    this.render();
  }

  selectLegacyScene(id: number): void {
    this.legacySceneId = id;
    this.legacy.setScene(id);
    this.legacyEval = null;
    this.legacyEngine?.loadScene(id);
    const strip = this.root.querySelector<HTMLElement>("[data-role='scene-strip-slot']");
    if (strip) {
      strip.replaceChildren(renderSceneStrip(id, (n) => this.selectLegacyScene(n)));
    }
    this.renderSidePanel();
  }

  handleLegacyActivation(nodeIndex: number, verbOverride?: number): void {
    const res = this.legacy.recordMove({
      node: nodeIndex,
      verb: verbOverride ?? this.legacyVerb,
      sector: this.legacySector,
      harmonic: this.legacyHarmonic,
      tenantId: this.tenantId || "acme-corp",
      username: this.username || "preview-user",
    });
    if (!res.accepted) {
      this.statusMessage = { kind: "warn", text: res.reason! };
    } else {
      this.legacyEval = res.evaluation;
      this.legacyEngine?.triggerActivationEffect(nodeIndex, this.legacyHarmonic);
      this.legacyEngine?.updateSequenceTrail(res.state.moves.map((m) => m.node));
      this.statusMessage = null;
    }
    this.renderSidePanel();
  }

  // ------------------------------------------------------------ timers

  private startTimers(): void {
    this.timerIntervalId = setInterval(() => this.tickTimer(), 100);
    this.lockoutIntervalId = setInterval(() => {
      if (this.lockoutInfo && this.lockoutInfo.isLocked) {
        const nextRemaining = Math.max(0, this.lockoutInfo.remainingMs - 500);
        this.lockoutInfo = { ...this.lockoutInfo, remainingMs: nextRemaining, isLocked: nextRemaining > 0 };
        const slot = this.root.querySelector<HTMLElement>("[data-role='lockout-slot']");
        if (slot) {
          slot.replaceChildren(...[renderLockoutBanner(this.lockoutInfo)].filter((n): n is HTMLElement => n !== null));
        }
      }
    }, 500);
  }

  private timedSnapshot(): { startedAtMs: number | null; elapsedMs: number; expired: boolean } {
    return this.legacyMode ? this.legacy.snapshot() : this.run.snapshot();
  }

  private timerText(snap: { startedAtMs: number | null; elapsedMs: number; expired: boolean }): string {
    if (snap.startedAtMs === null) {
      return "10.0 s, starts with your first move";
    }
    if (snap.expired) {
      return "Time is up. Press Start over.";
    }
    return `${(Math.max(0, MAX_SEQUENCE_DURATION_MS - snap.elapsedMs) / 1000).toFixed(1)} s left`;
  }

  tickTimer(): void {
    const fill = this.root.querySelector<HTMLElement>("[data-role='timer-fill']");
    const label = this.root.querySelector<HTMLElement>("[data-role='timer-label']");
    if (!fill || !label) {
      return;
    }
    const snap = this.timedSnapshot();
    const pct = Math.min(100, (snap.elapsedMs / MAX_SEQUENCE_DURATION_MS) * 100);
    fill.style.width = `${pct.toFixed(1)}%`;
    fill.setAttribute("data-state", snap.expired ? "error" : pct >= 75 ? "warn" : "ok");
    label.textContent = this.timerText(snap);
  }

  // ------------------------------------------------------------ rendering

  private disposeEngines(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.palaceEngine?.dispose();
    this.palaceEngine = null;
    this.legacyEngine?.dispose();
    this.legacyEngine = null;
  }

  private policy(): LockoutPolicyInfo {
    return this.policies.find((p) => p.id === this.lockoutProfile) ?? this.policies[0] ?? FALLBACK_POLICY;
  }

  private updateHud(): void {
    const hover = this.root.querySelector<HTMLElement>("[data-role='hud-hover']");
    if (hover) {
      hover.textContent = this.legacyMode ? this.legacyHover : this.hoverText;
    }
    const view = this.root.querySelector<HTMLElement>("[data-role='hud-sector']");
    if (view) {
      view.textContent = this.legacyMode ? `View: ${SECTOR_LABELS[this.legacySector]!}` : `View: ${VIEW_LABELS[this.currentView]!}`;
    }
    const thing = this.root.querySelector<HTMLElement>("[data-role='hud-thing']");
    if (thing) {
      const t = getPalaceById(this.palaceId).things[this.selectedThing]!;
      thing.textContent = `Holding: ${t.name}`;
    }
  }

  renderSidePanel(): void {
    const slot = this.root.querySelector<HTMLElement>("[data-role='side-column']");
    if (!slot) {
      return;
    }
    if (this.activeTab === "generate") {
      slot.replaceChildren(this.buildGenerateSide());
    } else {
      slot.replaceChildren(this.legacyMode ? this.buildLegacySide() : this.buildPalaceSide());
    }
    this.updateHud();
    const walkBtn = this.root.querySelector<HTMLButtonElement>("[data-role='walk-btn']");
    if (walkBtn) {
      walkBtn.disabled = !this.isStudyVisible() || this.study.snapshot().moves.length === 0;
    }
  }

  private accountFields(includeEnroll: boolean): HTMLElement {
    const grid = el("div", { class: "form-grid" });
    const field = (id: string, label: string, value: string, placeholder: string, auto: string | undefined, set: (v: string) => void): void => {
      const input = el("input", { id, type: "text", value, placeholder, autocomplete: auto });
      input.addEventListener("input", () => set(input.value));
      grid.appendChild(el("div", { class: "field" }, el("label", { for: id }, label), input));
    };
    field("tenant-input", "Organization ID", this.tenantId, "acme-corp", "organization", (v) => {
      this.tenantId = v;
    });
    field("username-input", "Username", this.username, "alice.chen", "username", (v) => {
      this.username = v;
    });
    if (includeEnroll) {
      field("display-input", "Display name", this.displayName, "Alice Chen", undefined, (v) => {
        this.displayName = v;
      });
      const polSelect = el("select", { id: "policy-select" });
      for (const p of this.policies) {
        polSelect.appendChild(el("option", { value: p.id, selected: p.id === this.lockoutProfile }, `${p.label} (${p.minEffectiveBits}-bit minimum)`));
      }
      polSelect.addEventListener("change", () => {
        this.lockoutProfile = polSelect.value as LockoutProfileId;
        this.renderSidePanel();
      });
      grid.appendChild(el("div", { class: "field" }, el("label", { for: "policy-select" }, "Lockout and strength policy"), polSelect));
    }
    const cadence = el("input", { id: "cadence-check", type: "checkbox", checked: this.useCadence });
    cadence.addEventListener("change", () => this.setUseCadence(cadence.checked));
    grid.appendChild(el("label", { class: "checkbox-row", for: "cadence-check" }, cadence, "Use rhythm between moves (brisk, steady, measured)"));
    return grid;
  }

  private timerBlock(): HTMLElement {
    const snap = this.timedSnapshot();
    const fill = el("div", { class: "timer-bar-fill", "data-role": "timer-fill" });
    fill.style.width = `${Math.min(100, (snap.elapsedMs / MAX_SEQUENCE_DURATION_MS) * 100).toFixed(1)}%`;
    return el(
      "div",
      { class: "timer-block" },
      el("div", { class: "hud-badge tabular", "data-role": "timer-label", "aria-live": "off" }, this.timerText(snap)),
      el("div", { class: "timer-bar-track" }, fill),
    );
  }

  private statusBlock(card: HTMLElement): void {
    const lockoutSlot = el("div", { "data-role": "lockout-slot" });
    const lockBanner = renderLockoutBanner(this.lockoutInfo);
    if (lockBanner) {
      lockoutSlot.appendChild(lockBanner);
    }
    card.appendChild(lockoutSlot);
    if (this.statusMessage) {
      card.appendChild(el("div", { class: "banner", "data-kind": this.statusMessage.kind, role: "status", "aria-live": "polite" }, this.statusMessage.text));
    }
  }

  private button(label: string, onClick: () => void, opts: { primary?: boolean; disabled?: boolean; role?: string } = {}): HTMLButtonElement {
    const btn = el("button", { type: "button", class: opts.primary ? "btn btn-primary" : "btn", disabled: opts.disabled, "data-role": opts.role }, label);
    btn.addEventListener("click", onClick);
    return btn;
  }

  private buildPalaceSide(): HTMLElement {
    const container = el("div");
    const policy = this.policy();
    const palace = getPalaceById(this.palaceId);
    const studyMoves = this.study.snapshot().moves;
    const runSnap = this.run.snapshot();
    const card = el("section", { class: "card" });
    const enrolling = this.activeTab === "enroll";

    let title = "Sign in with your palace";
    let subtitle = `Choose your palace, then repeat your journey within 10 seconds. You are in the ${palace.title}.`;
    if (enrolling && this.step === "study") {
      title = "Study your journey";
      subtitle = "No clock here. Leave 6 to 16 things along the route, make each one do something, then walk it a few times.";
    } else if (enrolling && this.step === "practice") {
      title = "Practice from memory";
      subtitle = `The things are hidden. Repeat all ${studyMoves.length} moves within 10 seconds. Turn the camera to the same views you used.`;
    } else if (enrolling) {
      title = "Enroll this journey";
      subtitle = "Your practice run matched. Fill in your details and save.";
    }
    card.appendChild(el("h2", { class: "card-title" }, title));
    card.appendChild(el("p", { class: "card-subtitle" }, subtitle));
    this.reauthBlock(card);
    card.appendChild(this.accountFields(enrolling && this.step !== "practice"));

    const row = el("div", { class: "control-row" });
    if (enrolling && this.step === "study") {
      row.append(
        this.button("Practice now", () => this.setStep("practice"), { primary: true, disabled: studyMoves.length < MIN_SEQUENCE_MOVES, role: "go-practice" }),
        this.button("Undo", () => this.undo(), { disabled: studyMoves.length === 0, role: "undo" }),
        this.button("Start over", () => this.startOver(), { disabled: studyMoves.length === 0, role: "start-over" }),
      );
    } else if (enrolling && this.step === "practice") {
      card.appendChild(this.timerBlock());
      row.append(
        this.button("Check", () => this.checkPractice(), { primary: true, disabled: runSnap.moves.length === 0, role: "check" }),
        this.button("Start over", () => this.startOver(), { role: "start-over" }),
        this.button("Back to study", () => this.setStep("study"), { role: "back-study" }),
      );
      if (this.passedPayload) {
        row.append(this.button("Go to enroll", () => this.setStep("enroll"), { role: "go-enroll" }));
      }
    } else if (enrolling) {
      row.append(
        this.button("Save and enroll", () => void this.submitEnroll(), { primary: true, disabled: this.passedPayload === null, role: "enroll" }),
        this.button("Back to study", () => this.setStep("study"), { role: "back-study" }),
      );
    } else {
      card.appendChild(this.timerBlock());
      row.append(
        this.button("Sign in", () => void this.submitSignIn(), { primary: true, disabled: runSnap.moves.length < MIN_SEQUENCE_MOVES || runSnap.expired, role: "signin" }),
        this.button("Undo", () => this.undo(), { disabled: runSnap.moves.length === 0, role: "undo" }),
        this.button("Start over", () => this.startOver(), { role: "start-over" }),
      );
    }
    card.appendChild(row);
    this.statusBlock(card);
    container.appendChild(card);
    if (enrolling && this.step === "study") {
      container.appendChild(this.buildRandomCard("study"));
    }

    const meter = el("section", { class: "card" });
    meter.appendChild(el("h3", { class: "card-title" }, "Live strength"));
    const showStudy = enrolling;
    const evaluation = showStudy ? this.studyEval : this.runEval;
    meter.appendChild(renderPalaceEntropy(evaluation, policy.minEffectiveBits, showStudy ? studyMoves.length : runSnap.moves.length));
    const blind = !this.isStudyVisible();
    meter.appendChild(renderPalaceMoveList(this.palaceId, blind ? runSnap.moves : studyMoves, this.useCadence, blind));
    container.appendChild(meter);
    return container;
  }

  private buildGenerateSide(): HTMLElement {
    const container = el("div");
    const palace = getPalaceById(this.palaceId);
    const moves = this.gen.snapshot().moves;
    const setupPending = Boolean(this.account && this.genStatus?.status === "pending");
    const lockoutSlot = el("div", { "data-role": "lockout-slot" });
    const lockBanner = renderLockoutBanner(this.lockoutInfo);
    if (lockBanner) {
      lockoutSlot.appendChild(lockBanner);
    }
    const panel = renderGeneratorSidePanel(
      {
        palaceTitle: palace.title,
        tenantId: this.tenantId,
        username: this.username,
        totpCode: this.genTotpCode,
        siteInput: this.genSiteInput,
        siteMode: this.genSiteMode,
        counter: this.genCounter,
        profile: this.genProfile,
        moveCount: moves.length,
        minMoves: MIN_SEQUENCE_MOVES,
        setupPending,
        busy: this.genBusy,
        hasCachedRoot: this.genRootHex !== null,
        seedMarker: this.genSeedMarker,
        statusMessage: this.statusMessage,
        clipboardNotice: this.genClipboardNotice,
        output: this.genOutput,
      },
      {
        onTenantChange: (v) => {
          this.tenantId = v;
          const hadSecret = this.genOutput !== null || this.genRootHex !== null;
          this.clearGeneratorSecret();
          if (hadSecret) this.renderSidePanel();
        },
        onUsernameChange: (v) => {
          this.username = v;
          const hadSecret = this.genOutput !== null || this.genRootHex !== null;
          this.clearGeneratorSecret();
          if (hadSecret) this.renderSidePanel();
        },
        onTotpChange: (v) => {
          this.genTotpCode = v;
        },
        onSiteChange: (v) => {
          this.genSiteInput = v;
          if (this.recomputeCachedSiteOutput()) {
            const pos = Number((this.root.querySelector("#gen-site") as HTMLInputElement).selectionStart);
            this.renderSidePanel();
            const next = this.root.querySelector("#gen-site") as HTMLInputElement;
            next.focus();
            next.setSelectionRange(pos, pos);
            return;
          }
          const norm = normalizeSiteInput(v, this.genSiteMode);
          const hint = this.root.querySelector<HTMLElement>("[data-role='site-hint']");
          if (hint) {
            hint.textContent =
              v.trim() === ""
                ? this.genSiteMode === "host"
                  ? "Scheme, port, path, and leading www. are stripped."
                  : "Trimmed Unicode label for API tokens or notes."
                : norm.ok
                  ? `Derived for: ${norm.normalized}`
                  : norm.message;
          }
          const btn = this.root.querySelector<HTMLButtonElement>("[data-role='gen-submit']");
          if (btn) {
            btn.disabled = this.genBusy || (!(this.genRootHex && this.genRootConfirmed) && this.gen.snapshot().moves.length < MIN_SEQUENCE_MOVES) || (!setupPending && !norm.ok);
          }
        },
        onSiteModeChange: (mode) => {
          this.genSiteMode = mode;
          this.recomputeCachedSiteOutput();
          this.renderSidePanel();
        },
        onCounterChange: (c) => {
          this.genCounter = c;
          this.recomputeCachedSiteOutput();
          this.renderSidePanel();
        },
        onProfileChange: (p) => {
          this.genProfile = p;
          this.recomputeCachedSiteOutput();
          this.renderSidePanel();
        },
        onGenerate: () => void this.submitGenerate(),
        onUndo: () => this.undo(),
        onStartOver: () => this.startOver(),
        onClearOutput: () => {
          this.clearGeneratorSecret();
          this.statusMessage = { kind: "info", text: "Cleared derived secret and session root from memory." };
          this.renderSidePanel();
        },
        onToggleRevealProfile: () => {
          if (this.genOutput) {
            this.genOutput = { ...this.genOutput, revealProfile: !this.genOutput.revealProfile };
            this.renderSidePanel();
          }
        },
        onToggleRevealFullHash: () => {
          if (this.genOutput) {
            this.genOutput = { ...this.genOutput, revealFullHash: !this.genOutput.revealFullHash };
            this.renderSidePanel();
          }
        },
        onCopy: (value, label) => void this.copySecretWithAutoClear(value, label),
        onSave: (value, label, site, counter, suffix) => {
          const filename = `pazzle-${safeFilenameSlug(site)}-c${counter}-${suffix}.txt`;
          const body = [
            `Pazzle ${this.wasm.versionString()} — ${label}`,
            `Site: ${site}`,
            `Counter: ${counter}`,
            `Warning: Plain text secret. Store safely and delete when no longer needed.`,
            "",
            value,
            "",
          ].join("\n");
          downloadTextFile(filename, body);
          this.genClipboardNotice = `Saved ${filename}. Store safely and delete when done.`;
          this.renderSidePanel();
        },
      },
    );
    container.append(lockoutSlot, panel);
    container.appendChild(this.buildRandomCard("generate"));

    const meter = el("section", { class: "card" });
    meter.appendChild(el("h3", { class: "card-title" }, "Live strength"));
    meter.appendChild(renderPalaceEntropy(this.genEval, this.generatorPolicy().minEffectiveBits, moves.length));
    meter.appendChild(renderPalaceMoveList(this.palaceId, moves, false, true));
    container.appendChild(meter);
    return container;
  }

  private buildLegacySide(): HTMLElement {
    const container = el("div");
    const snap = this.legacy.snapshot();
    const card = el("section", { class: "card" });
    card.appendChild(el("h2", { class: "card-title" }, "Sign in with a v1 key"));
    card.appendChild(el("p", { class: "card-subtitle" }, "For keys made in a shape world before palaces. Choose your world and replay your moves within 10 seconds."));
    this.reauthBlock(card);
    card.appendChild(this.accountFields(false));
    card.appendChild(this.timerBlock());
    card.appendChild(
      el(
        "div",
        { class: "control-row" },
        this.button("Sign in", () => void this.submitSignIn(), { primary: true, disabled: snap.moves.length < MIN_SEQUENCE_MOVES || snap.expired, role: "signin" }),
        this.button(
          "Undo",
          () => {
            const next = this.legacy.undoLast();
            this.legacyEval = this.legacy.evaluateCurrent(this.tenantId || "acme-corp", this.username || "preview-user");
            this.legacyEngine?.updateSequenceTrail(next.moves.map((m) => m.node));
            this.renderSidePanel();
          },
          { disabled: snap.moves.length === 0, role: "undo" },
        ),
        this.button(
          "Start over",
          () => {
            this.legacy.reset();
            this.legacyEval = null;
            this.statusMessage = null;
            this.legacyEngine?.clearTrail();
            this.renderSidePanel();
          },
          { role: "start-over" },
        ),
      ),
    );
    this.statusBlock(card);
    container.appendChild(card);
    const meter = el("section", { class: "card" });
    meter.appendChild(el("h3", { class: "card-title" }, "Live strength"));
    meter.appendChild(renderEntropyPanel(this.legacyEval, this.policy().minEffectiveBits, snap.moves.length));
    meter.appendChild(renderMoveList(this.legacySceneId, snap.moves, this.useCadence));
    container.appendChild(meter);
    return container;
  }

  private async deleteAccount(): Promise<void> {
    try {
      await this.api.deleteAccount();
    } catch (err) {
      if (!this.askForJourney(err, "delete your account and every password it can generate", () => this.deleteAccount())) {
        this.statusMessage = { kind: "error", text: err instanceof ApiError ? err.message : "Could not delete the account." };
        this.render();
      }
      return;
    }
    this.account = null;
    this.auditEvents = [];
    this.genStatus = null;
    this.genSetup = null;
    this.genSeedMarker = null;
    this.clearGeneratorSecret();
    this.statusMessage = { kind: "info", text: "Account deleted and all sessions signed out." };
    this.activeTab = "enroll";
    this.render();
  }

  private showDeleteDialog(): void {
    const dialog = el(
      "dialog",
      { class: "modal-dialog", "aria-labelledby": "del-title" },
      el("h3", { id: "del-title", class: "card-title" }, "Delete your Pazzle account?"),
      el("p", { class: "card-subtitle" }, "This signs you out everywhere and removes your stored verifier from the database. If you use the password generator, every password made with it is lost for good."),
    );
    const cancelBtn = el("button", { type: "button", class: "btn" }, "Cancel");
    const confirmBtn = el("button", { type: "button", class: "btn btn-danger" }, "Delete permanently");
    cancelBtn.addEventListener("click", () => {
      dialog.close();
      dialog.remove();
    });
    confirmBtn.addEventListener("click", async () => {
      dialog.close();
      dialog.remove();
      await this.deleteAccount();
    });
    dialog.appendChild(el("div", { class: "modal-actions" }, cancelBtn, confirmBtn));
    this.root.appendChild(dialog);
    dialog.showModal();
  }

  private buildHeader(): HTMLElement {
    const header = el("header", { class: "topbar" });
    header.appendChild(
      el(
        "div",
        { class: "brand" },
        renderLogo(),
        el("span", { class: "brand-title" }, "Pazzle"),
        el("span", { class: "brand-version mono" }, `v${this.wasm.versionString()}`),
      ),
    );
    const nav = el("nav", { class: "nav-tabs", role: "tablist", "aria-label": "Application views" });
    const tabs: Array<{ id: AppTab; label: string }> = [
      { id: "enroll", label: "Enroll" },
      { id: "signin", label: "Sign in" },
      { id: "generate", label: "Generate" },
      { id: "lab", label: "Math & Lockout Lab" },
      { id: "vault", label: this.account ? "Vault (signed in)" : "Vault" },
    ];
    for (const t of tabs) {
      const btn = el("button", { type: "button", class: "tab-btn", role: "tab", "aria-selected": t.id === this.activeTab ? "true" : "false", "data-tab": t.id }, t.label);
      btn.addEventListener("click", () => this.setTab(t.id));
      nav.appendChild(btn);
    }
    header.appendChild(nav);
    const actions = el("div", { class: "topbar-actions" });
    actions.appendChild(el("a", { class: "docs-link", href: "./docs/", target: "_blank", rel: "noopener" }, "Docs and proofs"));
    const themeBtn = el("button", { type: "button", class: "btn", "aria-label": "Switch between light and dark theme", "data-role": "theme" }, this.theme === "dark" ? "Light mode" : "Dark mode");
    themeBtn.addEventListener("click", () => this.toggleTheme());
    actions.appendChild(themeBtn);
    header.appendChild(actions);
    return header;
  }

  render(): void {
    this.disposeEngines();
    clearChildren(this.root);
    const shell = el("div", { class: "app-shell" });
    shell.appendChild(el("a", { href: "#main-content", class: "skip-link" }, "Skip to main content"));
    shell.appendChild(this.buildHeader());
    const main = el("main", { id: "main-content" });
    shell.appendChild(main);
    this.root.appendChild(shell);

    if (this.activeTab === "lab") {
      main.appendChild(
        renderMathLab(
          this.wasm,
          this.policies.length > 0 ? this.policies : [FALLBACK_POLICY],
          this.labMoves,
          this.labCadence,
          this.labPolicyId,
          (nextMoves, nextCadence, nextPolicy, nextProtocol) => {
            this.labMoves = nextMoves;
            this.labCadence = nextCadence;
            this.labPolicyId = nextPolicy;
            this.labProtocol = nextProtocol;
            this.render();
          },
          this.labProtocol,
        ),
      );
      return;
    }
    if (this.activeTab === "vault") {
      if (this.statusMessage) {
        main.appendChild(el("div", { class: "banner", "data-kind": this.statusMessage.kind, role: "status" }, this.statusMessage.text));
      }
      main.appendChild(
        renderVaultPanel(this.account, this.auditEvents, this.policies, {
          onPolicyChange: async (profile) => {
            const res = await this.api.updatePolicy(profile);
            this.account = res.account;
            const sess = await this.api.getSession();
            this.auditEvents = sess.auditEvents;
            this.render();
          },
          onLogout: async () => {
            await this.api.logout();
            this.account = null;
            this.auditEvents = [];
            this.genStatus = null;
            this.genSetup = null;
            this.genSeedMarker = null;
            this.clearGeneratorSecret();
            this.randomJourney = null;
            this.activeTab = "signin";
            this.statusMessage = { kind: "info", text: "Signed out. All sessions ended." };
            this.render();
          },
          onDeleteRequest: () => this.showDeleteDialog(),
        }),
      );
      if (this.account && this.wasm.supportsGenerator()) {
        main.appendChild(
          renderGeneratorVaultCard(
            this.wasm,
            {
              status: this.genStatus,
              setup: this.genSetup,
              enableTotpDraft: this.genEnableTotpDraft,
              confirmDisable: this.genConfirmDisable,
              confirmReset: this.genConfirmReset,
              busy: this.genBusy,
              message: this.genVaultMessage,
            },
            {
              onToggleEnableTotp: (checked) => {
                this.genEnableTotpDraft = checked;
              },
              onStartSetup: () => void this.startGeneratorSetup(),
              onOpenGenerate: () => this.setTab("generate"),
              onCancelSetup: () => void this.disableGenerator("Pending generator setup canceled."),
              onCopyText: (value, label) => {
                void this.copySecretWithAutoClear(value, label).then(() => {
                  this.genVaultMessage = { kind: "info", text: this.genClipboardNotice ?? `${label} copied.` };
                  this.render();
                });
              },
              onSaveRecoveryCodes: (codes) => {
                const body = [
                  `Pazzle ${this.wasm.versionString()} — One-time recovery codes`,
                  "Store in a safe place. Each code works once.",
                  "",
                  ...codes,
                  "",
                ].join("\n");
                downloadTextFile("pazzle-recovery-codes.txt", body);
                this.genVaultMessage = { kind: "ok", text: "Saved pazzle-recovery-codes.txt. Store it safely." };
                this.render();
              },
              onExportSettings: () => void this.exportGeneratorSettings(),
              onRequestDisable: () => {
                this.genConfirmDisable = true;
                this.render();
              },
              onConfirmDisable: () => void this.disableGenerator(),
              onCancelDisable: () => {
                this.genConfirmDisable = false;
                this.render();
              },
              onRequestReset: () => {
                this.genConfirmReset = true;
                this.render();
              },
              onConfirmReset: () => void this.disableGenerator("Previous generator cleared. Set up a new seed below.", "replace the generator, which changes every password made with it"),
              onCancelReset: () => {
                this.genConfirmReset = false;
                this.render();
              },
            },
          ),
        );
      }
      return;
    }

    const grid = el("div", { class: "workspace-grid" });
    const stage = el("section", { class: "card stage-card", "aria-label": "3D scene" });
    const side = el("div", { "data-role": "side-column" });
    grid.append(stage, side);
    main.appendChild(grid);
    if (this.legacyMode) {
      this.buildLegacyStage(stage);
    } else {
      this.buildPalaceStage(stage);
    }
    this.renderSidePanel();
    this.observeResize(stage);
    centerSelected(this.root.querySelector<HTMLElement>(".palace-strip"));
  }

  private observeResize(stage: HTMLElement): void {
    const canvas = stage.querySelector<HTMLCanvasElement>("canvas");
    if (!canvas || typeof ResizeObserver !== "function") {
      return;
    }
    this.resizeObserver = new ResizeObserver(() => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      this.palaceEngine?.resize(w, h);
      this.legacyEngine?.resize(w, h);
    });
    this.resizeObserver.observe(canvas);
  }

  private buildPalaceStage(stage: HTMLElement): void {
    const palace = getPalaceById(this.palaceId);
    const enrolling = this.activeTab === "enroll";
    const top = el("div", { class: "stage-top" });
    top.appendChild(renderPalaceStrip(this.palaceId, (id) => this.selectPalace(id)));
    if (enrolling) {
      top.appendChild(renderStepBar(this.step, this.study.snapshot().moves.length >= MIN_SEQUENCE_MOVES, this.passedPayload !== null, (s) => this.setStep(s)));
    } else if (this.activeTab === "signin") {
      const legacyLink = el("button", { type: "button", class: "link-btn", "data-role": "legacy-toggle" }, "Sign in with a v1 key instead");
      legacyLink.addEventListener("click", () => this.setLegacyMode(true));
      top.appendChild(legacyLink);
    }
    stage.appendChild(top);

    const canvas = el("canvas", {
      class: "stage-canvas",
      tabindex: "0",
      role: "application",
      "aria-label": `${palace.title}. Arrow keys move between stations, Up and Down pick a thing, Enter places it. Q and E turn the camera, W switches low and high.`,
    });
    const hud = el(
      "div",
      { class: "stage-hud" },
      el("span", { class: "hud-badge", "data-role": "hud-hover" }, this.hoverText),
      el("span", { class: "hud-badge", "data-role": "hud-thing" }, ""),
      el("span", { class: "hud-badge tabular", "data-role": "hud-sector" }, ""),
    );
    stage.appendChild(el("div", { class: "stage-wrap" }, canvas, hud));

    const blind = !this.isStudyVisible();
    stage.appendChild(
      renderThingTray(
        this.palaceId,
        this.selectedThing,
        { onSelect: (i) => this.selectThing(i), onDragStart: (i, e) => this.startDrag(i, e) },
        blind,
        this.thumbs.get(this.palaceId),
      ),
    );
    if (this.thumbFactory && !this.thumbs.has(this.palaceId)) {
      const id = this.palaceId;
      // Paint after the page has settled so the big synchronous paint never competes with first load.
      setTimeout(() => this.paintThumbnails(id), 700);
    }
    stage.appendChild(actionChips(this.selectedAction, (id) => this.selectAction(id)));
    stage.appendChild(tintChips(this.selectedTint, (id) => this.selectTint(id)));

    const cam = el("div", { class: "control-row", role: "group", "aria-label": "Camera" }, el("span", { class: "control-label" }, "Camera"));
    const chip = (label: string, key: string, fn: () => void, role?: string): HTMLButtonElement => {
      const b = el("button", { type: "button", class: "chip-btn", "data-role": role }, el("span", undefined, label), el("kbd", { class: "chip-key" }, key));
      b.addEventListener("click", fn);
      cam.appendChild(b);
      return b;
    };
    chip("Turn left", "Q", () => this.palaceEngine?.stepOrbitAzimuth(-1));
    chip("Turn right", "E", () => this.palaceEngine?.stepOrbitAzimuth(1));
    chip("Low / high", "W", () => this.palaceEngine?.toggleOrbitElevation());
    chip("Zoom in", "+", () => this.palaceEngine?.zoomBy(0.85), "zoom-in");
    chip("Zoom out", "-", () => this.palaceEngine?.zoomBy(1 / 0.85), "zoom-out");
    chip("Walk the route", "R", () => this.walkRoute(), "walk-btn");
    chip("Overview", "O", () => this.overview(), "overview-btn");
    chip("Place here", "Enter", () => this.placeAt(this.palaceEngine!.getFocusedStation()), "place-btn");
    stage.appendChild(cam);
    stage.appendChild(renderStationPicker(this.palaceId, (i) => this.placeAt(i)));

    canvas.addEventListener("keydown", (e) => this.onPalaceKey(e));

    this.palaceEngine = new PalaceEngine({
      canvas,
      palaceId: this.palaceId,
      quantizeView: (az, elv) => this.wasm.quantizeCameraSector(az, elv),
      reducedMotion: this.reducedMotion,
      rendererFactory: this.rendererFactory,
      callbacks: {
        onStationHover: (i) => {
          this.hoverText = describeStation(this.palaceId, i);
          this.updateHud();
        },
        onStationActivate: (i) => this.placeAt(i),
        onViewChange: (view) => {
          this.currentView = view;
          this.updateHud();
        },
        onWalkStep: (step, station) => {
          if (step === null) {
            this.walking = false;
            this.hoverText = describeStation(this.palaceId, null);
            this.endRandomPreview();
          } else {
            const moves = this.walkMoves;
            const m = moves[step]!;
            this.hoverText = `Move ${step + 1} of ${moves.length}: ${palace.things[m.item]!.name} at ${describeStation(this.palaceId, station)}`;
          }
          this.updateHud();
        },
      },
    });
    this.palaceEngine.resize(canvas.clientWidth, canvas.clientHeight);
    this.syncPlacements();
    this.palaceEngine.startLoop();
  }

  /** Paint tray portraits once per palace; on failure the colour swatches stay. */
  paintThumbnails(id: number): boolean {
    if (!this.thumbFactory || this.thumbs.has(id)) {
      return false;
    }
    try {
      this.thumbs.set(id, renderThingThumbnails(id, 96, this.thumbFactory));
    } catch {
      this.thumbs.set(id, []);
      return false;
    }
    if (id === this.palaceId) {
      applyThumbnails(this.root.querySelector("[data-role='tray']"), id, this.thumbs.get(id)!);
    }
    return true;
  }

  onPalaceKey(e: KeyboardEvent): void {
    const eng = this.palaceEngine!;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const actionIdx = ACTION_LABELS.findIndex((a) => a.key === key);
    const tintIdx = TINT_LABELS.findIndex((t) => t.key.toLowerCase() === key);
    let handled = true;
    if (key === "ArrowRight") {
      eng.focusStation(eng.getFocusedStation() + 1);
    } else if (key === "ArrowLeft") {
      eng.focusStation(eng.getFocusedStation() - 1);
    } else if (key === "ArrowDown") {
      this.selectThing(this.selectedThing + 1);
    } else if (key === "ArrowUp") {
      this.selectThing(this.selectedThing - 1);
    } else if (key === "PageDown") {
      eng.focusStation(eng.getFocusedStation() + 6);
    } else if (key === "PageUp") {
      eng.focusStation(eng.getFocusedStation() - 6);
    } else if (key === "Enter" || key === " ") {
      this.placeAt(eng.getFocusedStation());
    } else if (key === "Backspace") {
      this.undo();
    } else if (key === "q") {
      eng.stepOrbitAzimuth(-1);
    } else if (key === "e") {
      eng.stepOrbitAzimuth(1);
    } else if (key === "+" || key === "=") {
      eng.zoomBy(0.85);
    } else if (key === "-") {
      eng.zoomBy(1 / 0.85);
    } else if (key === "w") {
      eng.toggleOrbitElevation();
    } else if (key === "r") {
      this.walkRoute();
    } else if (key === "o" || key === "Escape") {
      this.overview();
    } else if (actionIdx >= 0) {
      this.selectAction(actionIdx);
    } else if (tintIdx >= 0) {
      this.selectTint(tintIdx);
    } else {
      handled = false;
    }
    if (handled) {
      e.preventDefault();
    }
  }

  private buildLegacyStage(stage: HTMLElement): void {
    const top = el("div", { class: "stage-top" });
    const stripSlot = el("div", { "data-role": "scene-strip-slot" }, renderSceneStrip(this.legacySceneId, (id) => this.selectLegacyScene(id)));
    const back = el("button", { type: "button", class: "link-btn", "data-role": "legacy-toggle" }, "Back to memory palaces");
    back.addEventListener("click", () => this.setLegacyMode(false));
    top.append(stripSlot, back);
    stage.appendChild(top);

    const canvas = el("canvas", {
      class: "stage-canvas",
      tabindex: "0",
      role: "application",
      "aria-label": `Shape world ${getSceneById(this.legacySceneId).title}. Drag to turn the camera; click shapes or use arrow keys and Enter.`,
    });
    stage.appendChild(
      el(
        "div",
        { class: "stage-wrap" },
        canvas,
        el(
          "div",
          { class: "stage-hud" },
          el("span", { class: "hud-badge", "data-role": "hud-hover" }, this.legacyHover),
          el("span", { class: "hud-badge tabular", "data-role": "hud-sector" }, `View: ${SECTOR_LABELS[this.legacySector]!}`),
        ),
      ),
    );
    const verbRow = el("div", { class: "control-row", "data-role": "verbs" }, el("span", { class: "control-label" }, "Gesture"));
    for (const v of VERB_LABELS) {
      const c = el("button", { type: "button", class: "chip-btn", "aria-pressed": v.id === this.legacyVerb ? "true" : "false", title: v.hint, "data-id": String(v.id) }, `${v.key}: ${v.name}`);
      c.addEventListener("click", () => {
        this.legacyVerb = v.id;
        setPressed(verbRow, v.id);
      });
      verbRow.appendChild(c);
    }
    const harmRow = el("div", { class: "control-row", "data-role": "harmonics" }, el("span", { class: "control-label" }, "Harmonic"));
    for (const h of HARMONIC_LABELS) {
      const c = el("button", { type: "button", class: "chip-btn", "aria-pressed": h.id === this.legacyHarmonic ? "true" : "false", "data-id": String(h.id) }, `${h.key}: ${h.name}`);
      c.addEventListener("click", () => {
        this.legacyHarmonic = h.id;
        setPressed(harmRow, h.id);
      });
      harmRow.appendChild(c);
    }
    const camRow = el("div", { class: "control-row" }, el("span", { class: "control-label" }, "Camera"));
    const camBtn = (label: string, fn: () => void): void => {
      const b = el("button", { type: "button", class: "chip-btn" }, label);
      b.addEventListener("click", fn);
      camRow.appendChild(b);
    };
    camBtn("Turn left (Q)", () => this.legacyEngine?.stepOrbitAzimuth(-1));
    camBtn("Turn right (E)", () => this.legacyEngine?.stepOrbitAzimuth(1));
    camBtn("Low / high (W)", () => this.legacyEngine?.toggleOrbitElevation());
    camBtn("Next shape", () => this.legacyEngine?.focusNode(this.legacyEngine.getFocusedNodeIndex() + 1));
    camBtn("Play focused (Enter)", () => this.handleLegacyActivation(this.legacyEngine!.getFocusedNodeIndex()));
    stage.append(verbRow, harmRow, camRow);

    canvas.addEventListener("keydown", (e: KeyboardEvent) => {
      const eng = this.legacyEngine!;
      const k = e.key.toLowerCase();
      if (e.key === "ArrowRight") {
        e.preventDefault();
        eng.focusNode(eng.getFocusedNodeIndex() + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        eng.focusNode(eng.getFocusedNodeIndex() - 1);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        this.handleLegacyActivation(eng.getFocusedNodeIndex());
      } else if (k === "q") {
        eng.stepOrbitAzimuth(-1);
      } else if (k === "e") {
        eng.stepOrbitAzimuth(1);
      } else if (k === "w") {
        eng.toggleOrbitElevation();
      }
    });

    this.legacyEngine = new Pazzle3DEngine({
      canvas,
      sceneId: this.legacySceneId,
      quantizeSector: (az, elv) => this.wasm.quantizeCameraSector(az, elv),
      reducedMotion: this.reducedMotion,
      rendererFactory: this.rendererFactory,
      callbacks: {
        onNodeHover: (spec) => {
          this.legacyHover = spec ? `Shape ${spec.index + 1}: ${spec.name}` : "Hover or press Tab to pick a shape";
          this.updateHud();
        },
        onNodeActivate: (spec, verbOverride) => this.handleLegacyActivation(spec.index, verbOverride),
        onSectorChange: (sector) => {
          this.legacySector = sector;
          this.updateHud();
        },
      },
    });
    this.legacyEngine.startLoop();
  }
}

export async function mountBrowserApp(root: HTMLElement, opts: { rendererFactory?: RendererFactory } = {}): Promise<PazzleApp> {
  const resp = await fetch(new URL("./wasm/pazzle_core.wasm", document.baseURI));
  const bytes = await resp.arrayBuffer();
  const wasm = await PazzleWasmEngine.fromBytes(bytes);
  const hash = parseHash(globalThis.location.hash);
  const api = new PazzleApiClient();
  const app = new PazzleApp({ root, wasm, api, rendererFactory: opts.rendererFactory, hash });
  if (hash.showcase) {
    mountShowcase(root, hash, (az, elv) => wasm.quantizeCameraSector(az, elv), opts.rendererFactory);
    return app;
  }
  await app.init();
  return app;
}

export function autoMount(opts: { rendererFactory?: RendererFactory } = {}): Promise<PazzleApp> | null {
  const appRoot = document.getElementById("pazzle-root");
  return appRoot ? mountBrowserApp(appRoot, opts) : null;
}

void autoMount();
