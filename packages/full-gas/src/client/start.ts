import { Game, Opponents, PersonalBest, Preferences, type GameDeps } from './app/index.ts';
import { Sfx } from './audio/index.ts';
import { Effects } from './effects/index.ts';
import { ghostFromUrl } from './ghost/index.ts';
import type { GhostPath } from '../ghost-path.ts';
import { HudButtons, Hud, Overlays, mountScreen } from './hud/index.ts';
import { InputController } from './input/index.ts';
import { medalsFor, type AuthorRun } from '../medals/index.ts';
import { Camera, Renderer, type Backdrop, type VehiclePainter } from './render/index.ts';
import { SIM_VERSION, type Track } from '../sim/index.ts';
import type { CityTheme } from './theme/index.ts';

/** A playable track and the artwork to use for this race. */
export interface RaceOptions {
  track: Track;
  authorRun?: AuthorRun;
  /** Keep a second personal best for the current UTC competition week. */
  weekly?: boolean;
  /** Called after each finish, including retries with no new publishable recording. */
  onFinish?: GameDeps['onFinish'];
  /** Public racing line for a leaderboard challenge. */
  rival?: GhostPath;
  /** Driver label shown at the start and finish. */
  challenger?: string;
  /** Destination of the finish screen’s Home button. */
  homeUrl?: string;
  backdrop: Backdrop;
  cars: VehiclePainter;
  /** Record the car used for this lap even when it is published later. */
  carId?: string;
  theme: CityTheme;
  version: string;
}

/** Start one full-screen race with the standard controls, timing displays and ghost selection. */
export function startRace({ track, backdrop, cars, carId, theme, version, authorRun, rival, challenger, weekly, onFinish, homeUrl = location.pathname }: RaceOptions): Game {
  mountScreen();
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const renderer = new Renderer(canvas, track, theme, backdrop, cars);
  const preferences = new Preferences();
  const askedGhost = rival ? 'author' : ghostFromUrl(location.search);
  if (askedGhost) preferences.setGhostChoice(askedGhost, false);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const medals = medalsFor(track);
  if (!medals && !authorRun && !rival && preferences.ghostChoice === 'author') preferences.setGhostChoice('best', false);
  const personalBest = new PersonalBest(track, weekly, authorRun ? 'published' : 'local', carId);
  const hud = new Hud(track.laps);
  hud.setVersion(`v${version} · sim ${SIM_VERSION}`);

  const target = rival ?? authorRun;
  const challenge = challenger && target ? { driver: challenger, finishTicks: target.finishTicks } : undefined;
  const game: Game = new Game({
    track,
    onFinish,
    input: new InputController({
      onStartPress: () => game.startPressed(),
      onConfirm: () => game.confirm(),
      onRestart: () => game.requestRestart(),
      onMute: () => game.toggleMute(),
      onGhost: () => game.toggleGhost(),
    }),
    renderer,
    camera: new Camera(),
    effects: new Effects(reduceMotion, track.def.surface === 'dirt'),
    sfx: new Sfx(preferences.muted),
    hud,
    overlays: new Overlays(track, () => game.confirm(), () => game.requestRestart(), homeUrl, challenge),
    buttons: new HudButtons({
      onRestart: () => game.requestRestart(),
      onMute: () => game.toggleMute(),
      onGhost: () => game.toggleGhost(),
    }, !!rival),
    preferences,
    personalBest,
    opponents: new Opponents(track, personalBest, authorRun ?? medals?.authorRun ?? null, rival),
  });
  game.start();
  return game;
}
