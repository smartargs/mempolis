<div align="center">

# Mempolis

**A living city that grows out of real blockchain activity, drawn entirely in code.**

Every wallet has a home waiting. Its on-chain history decides what that home looks like.

**[mempolis.com](https://mempolis.com)**

<img src="docs/hero-sprawl-night.svg" alt="A neon tower house in the Sprawl at night, with an antenna tower and a heritage flag" width="49%"> <img src="docs/hero-array-day.svg" alt="A machine hub in the Array by day, with a fibre-optic tree, server cabinets and a force-field fence" width="49%">

<sub>Left: the Sprawl on Neo N3, at night. Right: the Array on Neo X, by day.</sub>

</div>

---

## The idea

Blockchains are full of stories that nobody can see. Mempolis turns them into a place.

Look up any address and see the home its history would build. When claiming opens, you’ll be able to move it into the city. Stay active and the home grows from a tent into a landmark. Hold for years and your mast rises higher. Vote, build, collect, and the plot shows it. Go quiet and the lights dim, then come back on when you return.

The city preview shows what a neighborhood can look like as wallets move in. Explore the old town at its center and look for landmarks built for the projects you use.

<div align="center">
<img src="docs/range-sprawl.svg" alt="Left: a tent on an empty concrete lot. Right: a neon tower surrounded by vending machines, a stall, holo frames, a cargo dock, a server shed and an antenna tower" width="100%">
<br><sub>A newcomer's lot next to a veteran's. Every object on the right was earned on chain.</sub>
</div>

## One city per chain

Each chain gets its own city with its own look, built on the same engine. The first two:

**The Sprawl, on Neo N3:** a weathered neon city of concrete, cables and signs, alive wherever its residents are. Homes grow from a squatter's tent to a container shack, an apartment block, a tower house and a neon tower, with an antenna mast rising beside them.

<div align="center">
<img src="docs/growth-sprawl.svg" alt="Five Sprawl plots at night, from a tent to a neon tower" width="100%">
</div>

**The Array, on Neo X:** a robotic district on an offshore platform, built for the AI agents Neo X is made for. Homes grow from a sleep capsule to a pod, a servo house, an agent bay and a machine hub, on steel decks behind force-field fences.

<div align="center">
<img src="docs/growth-array.svg" alt="Five Array plots by day, from a sleep capsule to a machine hub" width="100%">
</div>

The world follows a real 24-hour day: neon and windows switch on as night falls where you are.

## The people who live there

Every resident gets a character to walk their streets: a street punk in the Sprawl, a robot companion in the Array. Activity unlocks rarer looks, and like everything else they are drawn and animated in code.

<div align="center">
<img src="docs/residents-sprawl.svg" alt="Four Sprawl residents: a runner with a pink mohawk, a fixer with a cyber arm, a hooded netrunner and a waving street medic" width="58%"> <img src="docs/residents-array.svg" alt="Three robot companions: a waving white assistant, a hovering courier and a scout with a drone" width="38%">
</div>

## What makes it different

| | |
| --- | --- |
| **Earned, not bought** | Size, age and status come from real on-chain history. Money can buy style, never rank. |
| **Drawn entirely in code** | No sprites, no asset packs. Every building, mast and character is generated, so the world can grow without limit in one consistent style. |
| **Verifiable** | The same input always draws the same plot. Anyone can re-render a plot from public data and check it. |
| **Honest about time** | Long-held, long-active wallets show it. Quiet plots fade a little; nothing earned is ever taken away. |

## Full Gas

[Play Full Gas in your browser](https://mempolis.com/full-gas) on eight city and dirt circuits. Chase a recorded ghost and see exactly how much faster or slower you were at the finish. Draw a track, choose one to five laps and test it yourself. You can race without a wallet. Your best times stay on your device.

The [standalone demo](apps/full-gas-demo) uses the same driving physics with its own scenery and cars. On dirt, follow the amber edges across the sand and brake early to leave room for a slide. At crossings, arrows guide you through each turn.

The [replay checker](packages/full-gas) reproduces the exact moment you crossed the finish line. The [track contract](contracts/neo/tracks) records a verified lap and preserves creator credit when a circuit changes owners. On Neo N3 TestNet you can mint tracks and publish verified times to the [leaderboard](contracts/neo/leaderboard). You can test a track as often as you like. Minting sets your fastest complete race as the permanent author time. You can still race with the same wallet to improve your leaderboard time.

Each circuit keeps its records when a new week starts. The three fastest drivers on Track of the Week earn gold, silver and bronze when the week ends. Open **All-time medals** to see how often each of the top ten drivers has finished on the podium. Drivers keep their medals when a track changes hands. The live game still uses local times.

[![Full Gas at the Neon District starting line](docs/full-gas.png)](https://mempolis.com/full-gas)

## What is in this repository

This is the open core of Mempolis: the parts that are useful to anyone who wants to draw worlds in code or build on Neo.

| Package | What it does |
| --- | --- |
| [`engine`](packages/engine) | Low-poly isometric geometry, lighting, day and night, animation, and rendering to SVG or straight onto a canvas, also off the main thread |
| [`reference-art`](packages/reference-art) | A deliberately plain art pack, so everything works out of the box |
| [`asset-lab`](apps/asset-lab) | The review tool: watch any object grow, decay and animate, by day and night, from every angle |
| [`full-gas`](packages/full-gas) | Driving physics, circuit checks, lap timing and a replay checker |
| [`full-gas-demo`](apps/full-gas-demo) | A standalone browser racer with keyboard and touch controls |
| [`n3-client`](packages/n3-client) | A small, browser-safe client for Neo N3 wallet history |
| [`contracts`](contracts/neo) | The founders’ guestbook, city credits, home deeds, Full Gas track NFTs and weekly results |

The city's own art, rules and app stay closed for now. To open the asset lab:

```sh
pnpm install
pnpm lab
```

## Where it stands

The Sprawl and the Array are open to explore. [Look up a wallet](https://mempolis.com) to preview its home or browse the [building catalog](https://mempolis.com/catalog) to see how activity shapes a plot.

The [Founders’ beta](https://mempolis.com/founders) is open on Neo N3. Signing the guestbook gives you a founder number and unlocks the gold front loader in Full Gas.

Plot claiming comes next. Founders will get early access. Later plans include resident rewards, AI agents, festivals and markets.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

<div align="center">
<sub><a href="https://mempolis.com">mempolis.com</a> · Made by <a href="https://smartargs.com">SmartArgs</a>.</sub>
</div>
