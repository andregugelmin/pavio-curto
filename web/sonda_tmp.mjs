import { readFileSync } from 'node:fs';
import { Sim, H, Z, ITEM_IDS, ARSENAL, KIND, STATE, EVENT } from './sim.mjs';
import { look, pickCard, strategies, chance } from './robo.mjs';
import { ACHIEVEMENTS, CHARACTERS, UPGRADES } from './meta/data.mjs';
import * as S from './meta/rules.mjs';
const src = readFileSync(new URL('./smoke.mjs', import.meta.url),'utf8');
const mod = await WebAssembly.compile(readFileSync(new URL('./zumbis.wasm', import.meta.url)));
const kn = Object.fromEntries(Object.entries(KIND).map(([k,v])=>[v,k])), sn = Object.fromEntries(Object.entries(STATE).map(([k,v])=>[v,k]));
const { buildConfig } = S;
const deck = process.argv[2].split('+');
const tally = {}, st = {}, when = {}; let total=0;
for (const seed of process.argv[3].split(',').map(Number)) {
  const prog = { ...S.newProgress(), threat: 10, achievements: ACHIEVEMENTS.map(a=>a.id) };
  const cfg = buildConfig(prog, process.argv[4] ?? 'sapador', 1); if(deck[0]!=='-') cfg.pool = deck;
  const sim = await Sim.create(mod, seed, cfg), key = process.argv[5] ?? 'c', think = strategies[key].make(), roll = chance(seed);
  {const h=CHARACTERS[cfg.character].items.map(id=>ITEM_IDS.indexOf(id)); sim.w[H.fireItem]=h[0]; sim.w[H.prepItem]=h[1];} let act;
  for (let i=0;i<1080*60 && !sim.w[H.over];i++){
    while(sim.choosing) sim.choose(deck[0]==='-'?pickCard(sim,{...strategies[key],first:-1},roll):Math.floor(roll()*3));
    if(i%6===0) act=think(look(sim),sim.w);
    const hp=sim.w[H.hp]; sim.step(act); const lost=hp-sim.w[H.hp];
    if(lost>0){ const {w,z,ZS}=sim; const t=[]; for(let k=0;k<w[H.nz];k++){const o=k*ZS; if(Math.hypot(z[o]-w[H.px],z[o+1]-w[H.py])<sim.radius(z[o+Z.kind])*(z[o+Z.elite]?2.2:1)+8) t.push(o);}
      const m=Math.floor(w[H.time]/60); when[m]=(when[m]??0)+lost; total+=lost;
      if(!t.length){tally['outro']=(tally['outro']??0)+lost;} for(const o of t){const k=(z[o+Z.elite]?'elite ':'')+kn[z[o+Z.kind]]; tally[k]=(tally[k]??0)+lost/t.length; const s=sn[z[o+Z.state]]; st[s]=(st[s]??0)+lost/t.length;} }
  }
  let near={}; {const {w,z,ZS}=sim; for(let k=0;k<w[H.nz];k++){const o=k*ZS; if(Math.hypot(z[o]-w[H.px],z[o+1]-w[H.py])<300){const n=kn[z[o+Z.kind]];near[n]=(near[n]??0)+1}}}
  console.log(seed, (sim.w[H.time]/60).toFixed(1), sim.w[H.won]?'venceu':'morreu', JSON.stringify(near), ITEM_IDS.map((id,k)=>sim.level(k)?id+sim.level(k)+(sim.evolved(k)?'*':''):'').filter(Boolean).join(' '));
}
const f=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,9).map(([k,v])=>`${k} ${(100*v/total).toFixed(0)}%`).join(', ');
console.log('por inimigo:',f(tally)); console.log('por estado:',f(st)); console.log('por minuto:',f(when));
