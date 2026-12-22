# UI patterns for browser games

Small, framework-free sketches. Adapt names to the game; draw frames and buttons with the pack's 9-slice art, not CSS boxes.

## Sharp canvas

```js
function fitCanvas(canvas, ctx) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const { clientWidth: w, clientHeight: h } = canvas;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);   // draw in CSS pixels from here on
  ctx.imageSmoothingEnabled = false;          // pixel art; leave true for painted art
}
addEventListener('resize', () => fitCanvas(canvas, ctx));
```

Fonts: `ctx.font = '600 16px "PackFont", sans-serif'` after `await document.fonts.load('16px "PackFont"')`, so the first frame does not flash the fallback font.

## Game states

```js
const screens = { title, tutorial, play, pause, over, clear };
let screen = 'title';
function go(next) { screens[screen].exit?.(); screen = next; screens[next].enter?.(); }
addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && screen === 'play') go('pause');
  else if ((e.code === 'Escape' || e.code === 'KeyP') && screen === 'pause') go('play');
  if (e.code === 'KeyM') audio.toggleMute();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') go('pause'); });
```

Only `play` advances gameplay time. Retry resets the state object and calls `go('play')`; it never reloads the page.

## Coachmark layer

```js
// steps: [{card: {img, text}}, {target: () => rectOf(machine), allow: (e) => e.code === 'Space', done: () => state.used}]
function drawCoachmark(ctx, step, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  if (step.target) {
    const r = step.target();
    ctx.roundRect(r.x - 8, r.y - 8, r.w + 16, r.h + 16, 10); // hole
  }
  ctx.fill('evenodd');
  ctx.restore();
  if (step.target) drawArrowTo(step.target(), t);           // bobbing arrow from the pack
  if (step.card) drawCard(step.card);                       // 9-slice frame + picture + one line + confirm
}
function tutorialInput(e, step) {
  if (step.card) return e.code === 'Enter' || e.code === 'Space' || isClickOn(e, confirmButton);
  return step.allow(e);                                     // everything else is swallowed
}
```

Route every input through `tutorialInput` while the tutorial runs; game time is paused during card steps and runs during do steps. Save `mygame:tutorialSeen` under the game's own key prefix.

## Intro cards and tooltips

Keep one data table for names and descriptions, used by the first-appearance card, the hover tooltip and the help screen:

```js
export const ELEMENTS = {
  magnet: { name: 'Magnet', what: 'Pulls coins within 3 tiles toward you.', press: 'Press E to switch it on for 5 seconds.', icon: 'icons/magnet.png' },
};
```

Show the card the first time the element enters the screen (pause, dim, picture, the three lines). The tooltip shows the same `name`, `what` and `press`.

## Off-screen goal arrow

```js
function edgeArrow(goal, cam) {
  const sx = goal.x - cam.x, sy = goal.y - cam.y;               // screen space, center origin
  if (Math.abs(sx) < W / 2 - 20 && Math.abs(sy) < H / 2 - 20) return null;
  const a = Math.atan2(sy, sx), m = 28;
  const k = Math.min((W / 2 - m) / Math.abs(Math.cos(a)), (H / 2 - m) / Math.abs(Math.sin(a)));
  return { x: W / 2 + Math.cos(a) * k, y: H / 2 + Math.sin(a) * k, angle: a };
}
```

## Failure reasons

```js
function tryPlace(tile) {
  const why = canPlace(tile);                // returns null or a reason key
  if (why) { showMarker(tile, REASONS[why]); sfx.play('deny'); return; }
  place(tile);
}
const REASONS = { blocked: { icon: 'icons/cross.png', text: 'Something is already here.' } };
```

Draw the same reason as a red outline while hovering, before the click.
