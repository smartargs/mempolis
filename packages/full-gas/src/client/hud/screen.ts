/** Mount the shared race controls and timing displays before the game starts. */
export function mountScreen(): void {
  document.body.insertAdjacentHTML('beforeend', `
    <canvas id="game" aria-label="Race view"></canvas>

    <div id="hud">
      <div class="hud-top">
        <div id="timer">0.000</div>
        <div id="best">PB —</div>
      </div>
      <div class="speedometer">
        <div id="lap" role="status"></div>
        <span id="speed">0</span> km/h
      </div>
      <div class="hud-buttons">
        <a id="exit" class="hidden" href="#" aria-label="Back to the hub" title="Back to the hub">←</a>
        <button id="ghost" type="button" aria-label="Change ghost (G)" title="Ghost: PB, author or off (G)">
          <span id="ghost-label" aria-hidden="true">PB</span>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2.2"/><rect x="9" y="9.5" width="6" height="5" rx="1.5" fill="currentColor" opacity="0.6"/></svg>
        </button>
        <button id="mute" type="button" aria-label="Toggle sound (M)" title="Sound (M)">♪</button>
        <button id="restart" type="button" aria-label="Restart (R)" title="Restart (R)">↻</button>
      </div>
      <div id="version" aria-label="Game version"></div>
    </div>

    <section id="title" class="overlay" aria-labelledby="track-name">
      <div class="start-info">
        <p id="start-label" class="start-brand">Full Gas</p>
        <h1 id="track-name"></h1>
        <p class="start-controls">
          <span id="start-laps"></span>
          <span class="keys"><kbd>←</kbd> <kbd>→</kbd> to steer</span>
          <span class="touch">Tap left or right to steer</span>
        </p>
      </div>
      <button id="start" type="button" aria-keyshortcuts="S ArrowUp ArrowDown ArrowLeft ArrowRight">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1 15 8 3 15Z"/></svg>
        Start race <kbd aria-hidden="true">S</kbd>
      </button>
    </section>

    <div id="countdown" class="overlay hidden" aria-live="assertive"></div>

    <section id="finish" class="overlay hidden" aria-labelledby="finish-label">
      <div class="panel">
        <div class="finish-result" aria-live="polite" aria-atomic="true">
          <h2 id="finish-label">Finish</h2>
          <div class="finish-clock"><span id="finish-time"></span><span class="finish-unit">s</span></div>
          <div id="finish-delta"></div>
        </div>
        <figure class="finish-circuit">
          <canvas id="finish-route" width="510" height="270" aria-hidden="true"></canvas>
          <figcaption id="finish-track"></figcaption>
        </figure>
        <div class="finish-actions">
          <button id="race-again" type="button" aria-keyshortcuts="R Enter">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2.3 7M3 4v7h7"/></svg>
            Race again <kbd aria-hidden="true">R</kbd>
          </button>
          <a id="finish-home" href="./">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z"/></svg>
            Home
          </a>
        </div>
      </div>
    </section>
  `);
}
