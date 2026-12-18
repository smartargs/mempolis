# Full Gas demo

![Full Gas starting line on Neon District](../../docs/full-gas.png)

Drive any of eight circuits with a canvas-drawn car on asphalt or dirt. Every circuit has a fixed time of day and a recorded reference lap. The demo runs locally without a wallet, remote art or a backend.

From the repository root with Node.js 24 and pnpm 10, run

```sh
pnpm install --frozen-lockfile
pnpm full-gas:demo
```

Open the URL Vite prints. Choose a circuit with the arrows around the map and press **Start race** or **S**. Steer with the left and right arrows or touch either half of the screen. Press both directions to brake. Use **R** to restart, **G** to switch ghosts and **M** to mute sound. The back arrow returns to circuit selection.

To share the reference ghost, send the address of the selected circuit with `&ghost=author` appended to its track query. To verify your own time, choose **Save best replay** after a finish and follow the [replay instructions](../../packages/full-gas#check-a-lap).

Build the standalone site with `pnpm --filter @mempolis/full-gas-demo build`. Vite writes it to `apps/full-gas-demo/dist/`.
