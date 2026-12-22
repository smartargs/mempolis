import { PHYSICS, TICK_RATE, type Track } from '../../sim/index.ts';
import type { Sfx } from '../audio/index.ts';
import { chargeColor, type Effects } from '../effects/index.ts';
import { ghostOpacity, nextGhostChoice } from '../ghost/index.ts';
import type { HudButtons, Hud, Overlays } from '../hud/index.ts';
import type { InputSource } from '../input/index.ts';
import type { Camera, GhostView, Renderer } from '../render/index.ts';
import type { Opponents } from './opponents.ts';
import type { PersonalBest } from './personal-best.ts';
import type { StoredBest } from '../storage/index.ts';
import type { Preferences } from './preferences.ts';
import { RaceSession } from './race-session.ts';
import { playTickCues, updateCarSound } from './sound-cues.ts';

/** The game's lifecycle: title screen, countdown, racing, finished. */
export type Phase = 'title' | 'countdown' | 'racing' | 'finished';

/** The collaborators a {@link Game} coordinates. */
export interface GameDeps {
  track: Track;
  input: InputSource;
  renderer: Renderer;
  camera: Camera;
  effects: Effects;
  sfx: Sfx;
  hud: Hud;
  overlays: Overlays;
  buttons: HudButtons;
  preferences: Preferences;
  personalBest: PersonalBest;
  opponents: Opponents;
  onFinish?: (saved: StoredBest | null) => void;
}

const STEP = 1 / TICK_RATE;
const MAX_FRAME_SECONDS = 0.1;
const COUNTDOWN_STEP = 0.45;
const FINISH_GUARD_MS = 700;

/** Runs the fixed-step game loop and the phase state machine, delegating everything else. */
export class Game {
  private readonly session: RaceSession;
  private phaseNow: Phase = 'title';
  private acc = 0;
  private lastTime = 0;
  private countdown = 0;
  private finishedAt = 0;

  constructor(private readonly deps: GameDeps) {
    this.session = new RaceSession(deps.track);
    deps.buttons.setMuted(deps.preferences.muted);
    deps.buttons.setGhostChoice(deps.preferences.ghostChoice);
    deps.hud.setBest(deps.personalBest.finishTicks);
    this.resetRace();
  }

  /** Current lifecycle phase. */
  get phase(): Phase {
    return this.phaseNow;
  }

  /** The current attempt, for inspection. */
  get raceSession(): RaceSession {
    return this.session;
  }

  /** Starts the animation loop. */
  start(): void {
    this.lastTime = performance.now();
    requestAnimationFrame(this.frame);
  }

  /** Starts the countdown from the title on a shortcut, steering key or touch. */
  startPressed(): void {
    this.deps.sfx.unlock();
    if (this.phaseNow === 'title') this.beginCountdown();
  }

  /** Enter, Space or a tap: starts from the title, or races again after the finish screen has settled. */
  confirm(): void {
    this.deps.sfx.unlock();
    if (this.phaseNow === 'title' || (this.phaseNow === 'finished' && performance.now() - this.finishedAt > FINISH_GUARD_MS)) {
      this.beginCountdown();
    }
  }

  /** Race again, including keyboard retries, starts with the same countdown. */
  requestRestart(): void {
    this.deps.sfx.unlock();
    if (this.phaseNow !== 'countdown') this.beginCountdown();
  }

  /** Toggles sound. */
  toggleMute(): void {
    this.deps.sfx.unlock();
    const muted = this.deps.preferences.toggleMuted();
    this.deps.sfx.setMuted(muted);
    this.deps.buttons.setMuted(muted);
  }

  /** Cycles the ghost: personal best, author, off. A new ghost joins the race in progress. */
  toggleGhost(): void {
    const { preferences, opponents, buttons } = this.deps;
    const choice = nextGhostChoice(preferences.ghostChoice, opponents.hasAuthor);
    preferences.setGhostChoice(choice);
    buttons.setGhostChoice(choice);
    this.session.replaceGhost(opponents.ghostFor(choice));
  }

  private resetRace(): void {
    this.session.reset(this.deps.opponents.ghostFor(this.deps.preferences.ghostChoice));
    const car = this.session.race.car;
    this.acc = 0;
    this.deps.camera.reset(car.x, car.y);
    this.deps.effects.reset();
  }

  private beginCountdown(): void {
    this.resetRace();
    this.phaseNow = 'countdown';
    this.countdown = COUNTDOWN_STEP * 3;
    this.deps.overlays.showCountdown('3');
    this.deps.sfx.countdown(false);
  }

  private frame = (now: number): void => {
    const dt = Math.min(MAX_FRAME_SECONDS, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (this.phaseNow === 'countdown') this.advanceCountdown(dt);
    const running = this.phaseNow === 'racing' || this.phaseNow === 'finished';
    if (running) this.advanceSimulation(dt);
    this.deps.effects.update(dt);
    this.render(running ? this.acc / STEP : 1, dt, running);
    const race = this.session.race;
    this.deps.hud.update(race.finished ? race.finishTicks : race.tick, Math.hypot(race.car.vx, race.car.vy), race.lap);
    requestAnimationFrame(this.frame);
  };

  private advanceCountdown(dt: number): void {
    const before = Math.ceil(this.countdown / COUNTDOWN_STEP);
    this.countdown -= dt;
    const after = Math.ceil(this.countdown / COUNTDOWN_STEP);
    if (this.countdown <= 0) {
      this.phaseNow = 'racing';
      this.deps.overlays.flashGo();
      this.deps.sfx.countdown(true);
    } else if (after !== before) {
      this.deps.overlays.showCountdown(String(after));
      this.deps.sfx.countdown(false);
    }
  }

  private advanceSimulation(dt: number): void {
    this.acc += dt;
    while (this.acc >= STEP) {
      this.tick();
      this.acc -= STEP;
    }
  }

  private tick(): void {
    const racing = this.phaseNow === 'racing';
    const ev = this.session.step(racing ? this.deps.input.bits : 0, racing);
    const race = this.session.race;
    this.deps.effects.onTick(race.car, ev, race.tick);
    playTickCues(this.deps.sfx, race.car, ev);
    if (ev.finished) this.finish();
  }

  private finish(): void {
    this.phaseNow = 'finished';
    this.finishedAt = performance.now();
    this.deps.sfx.finish();
    const { finishTicks } = this.session.race;
    const verified = this.session.verifyReplay();
    if (!verified) console.error('Replay mismatch', { live: finishTicks });
    const { previousTicks, saved } = this.deps.personalBest.record(finishTicks, this.session.recordedInputs);
    this.deps.onFinish?.(verified ? saved : null);
    this.deps.hud.setBest(this.deps.personalBest.finishTicks);
    const ghost = this.session.ghost;
    const author = this.deps.preferences.ghostChoice === 'author' && this.deps.opponents.hasAuthor;
    this.deps.overlays.showFinish({
      finishTicks, previousBestTicks: previousTicks,
      ghost: ghost && { finishTicks: ghost.finishTicks, kind: author ? 'author' : 'best' },
    });
  }

  private render(alpha: number, dt: number, running: boolean): void {
    const { camera, renderer, effects } = this.deps;
    const race = this.session.race;
    const car = race.car;
    const pose = this.session.playerPose(alpha);
    const speed = Math.hypot(car.vx, car.vy);
    const drive = this.phaseNow === 'racing' && !car.braking ? speed / PHYSICS.maxSpeed : 0;
    camera.follow(pose, car.vx, car.vy, dt);
    const shake = effects.shake;
    renderer.draw({
      camX: camera.x,
      camY: camera.y,
      zoom: camera.zoom(renderer.width, renderer.height, speed),
      shakeX: shake ? (Math.random() - 0.5) * shake : 0,
      shakeY: shake ? (Math.random() - 0.5) * shake : 0,
      car: { ...pose, drive, braking: car.braking, boosting: car.boostTicks > 0, glow: chargeColor(car, race.tick) },
      ghost: this.ghostView(alpha, pose.x, pose.y),
      progress: race.progress,
      tick: race.tick,
      effects,
    });
    updateCarSound(this.deps.sfx, car, running);
  }

  private ghostView(alpha: number, playerX: number, playerY: number): GhostView | null {
    const ghost = this.session.ghost;
    if (!ghost || this.deps.preferences.ghostChoice === 'off' || this.phaseNow === 'title') return null;
    const pose = ghost.pose(alpha);
    return { ...pose, alpha: ghostOpacity(Math.hypot(pose.x - playerX, pose.y - playerY)), author: this.deps.preferences.ghostChoice === 'author' };
  }
}
