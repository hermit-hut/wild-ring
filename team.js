import { T, V, scene, camera, renderer, group } from './core.js'
import { draw, updateArena } from './arena.js'
import { createFighter, pose } from './animal.js'
import { make } from './combat.js'
let logo = document.querySelector('#identity')
document.querySelectorAll('body > *:not(#world)').forEach((e) => (e.hidden = true))
document.body.append(logo)
let style = document.createElement('style')
style.textContent = `
#identity{position:absolute;top:auto;left:50%;bottom:3.65%;transform:translateX(-50%) skewX(-6deg);color:#fff6e0;font-size:4.86vw;line-height:1;filter:drop-shadow(1px 3px 7px #120b05);gap:.31em;letter-spacing:.04em}
#identity small{font-size:.238em;letter-spacing:.564em;padding-left:.27em;line-height:1.24;color:#ffb65a}
#identity svg{width:1.14em;height:1.14em;color:#ff8f37}
body:before{content:'';position:absolute;inset:0;z-index:0;background:linear-gradient(transparent 49%,#0c071500 59%,#050610c7 90%,#020206f8),radial-gradient(ellipse at 50% 30%,transparent 54%,#050c1a80 99%);pointer-events:none}
#world{z-index:-2}
`
document.head.append(style)
let actors = group(scene),
  models = [1, 0, 2, 3].map(createFighter)
for (let f of models) actors.add(f.root)
renderer.setPixelRatio(1.32)
window.shot = (
  X = [-3.61, -1.14, 1.466, 4.08],
  Z = [-1.49, 0.165, -0.046, -0.55],
  yaw = [0.787, 0.18, -0.355, -0.872],
  ts = [0.696, 0.491, 0.342, 0.702],
  H = 1.576,
  D = 9.79,
  F = 34.88,
) => {
  for (let [i, m] of models.entries()) {
    let f = make(false, m)
    f.pos.set(X[i], 0, Z[i])
    f.yaw = yaw[i]
    pose(f, ts[i], true)
  }
  camera.position.set(0, 1.372, D)
  camera.lookAt(0, H, 0)
  camera.fov = F
  camera.updateProjectionMatrix()
  updateArena(1, camera.position, false)
  draw(false, actors)
}
shot()
