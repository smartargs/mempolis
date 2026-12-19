import { Game, Opponents, PersonalBest, Preferences } from './app/index.ts';
import { Sfx } from './audio/index.ts';
import { Effects } from './effects/index.ts';
import { ghostFromUrl } from './ghost/index.ts';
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
  /** Driver of the published author run for a challenge race. */
  challenger?: string;
  /** Destination of the finish screen’s Home button. */
  homeUrl?: string;
  backdrop: Backdrop;
  cars: VehiclePainter;
  theme: CityTheme;
  version: string;
}

/** Start one full-screen race with the standard controls, timing displays and ghost selection. */
export function startRace({ track, backdrop, cars, theme, version, authorRun, challenger, weekly, homeUrl = location.pathname }: RaceOptions): Game {
  mountScreen();
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const renderer = new Renderer(canvas, track, theme, backdrop, cars);
  const preferences = new Preferences();
  const askedGhost = ghostFromUrl(location.search);
  if (askedGhost) preferences.setGhostChoice(askedGhost, false);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const medals = medalsFor(track);
  if (!medals && !authorRun && preferences.ghostChoice === 'author') preferences.setGhostChoice('best', false);
  const personalBest = new PersonalBest(track, weekly, authorRun ? 'published' : 'local');
  const hud = new Hud(track.laps);
  hud.setVersion(`v${version} · sim ${SIM_VERSION}`);

  const challenge = challenger && authorRun ? { driver: challenger, finishTicks: authorRun.finishTicks } : undefined;
  const game: Game = new Game({
    track,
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
    }),
    preferences,
    personalBest,
    opponents: new Opponents(track, personalBest, authorRun ?? medals?.authorRun ?? null),
  });
  game.start();
  return game;
}
