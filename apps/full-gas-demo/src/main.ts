import '@mempolis/full-gas-engine/styles.css';
import './demo.css';
import { CIRCUITS, buildTrack, rulesKey } from '@mempolis/full-gas-engine';
import { Asphalt, loadBest, startRace } from '@mempolis/full-gas-engine/client';
import { version } from '../package.json';
import { cars } from './cars.ts';
import { circuitSelector } from './selector.ts';

const id = new URLSearchParams(location.search).get('track');
const index = Math.max(0, CIRCUITS.findIndex(({ def }) => def.id === id));
const track = buildTrack(CIRCUITS[index].def);
document.title = track.def.name + ' · Full Gas';
startRace({
  track, cars, version,
  backdrop: new Asphalt(track),
  theme: { name: 'Asphalt', start: '#00efba', finish: '#ffd056' },
});

document.getElementById('title')!.prepend(circuitSelector(track, index));
const exit = document.getElementById('exit') as HTMLAnchorElement;
exit.href = location.pathname + location.search;
exit.title = 'Choose a circuit';
exit.setAttribute('aria-label', exit.title);
exit.classList.remove('hidden');

const key = rulesKey(track);
const download = document.createElement('button');
download.textContent = 'Save best replay';
download.className = 'save-replay';
download.onclick = () => {
  const best = loadBest(key);
  if (!best) {
    download.textContent = 'Browser storage unavailable';
    return;
  }
  const json = JSON.stringify({ rules: key, finishTicks: best.finishTicks, inputs: best.inputs });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = track.def.id + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
document.querySelector('#finish .panel')!.append(download);
