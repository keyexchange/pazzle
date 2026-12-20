import {it, expect} from 'vitest';
import {sameRoute} from '../../src/core/rehearsal.ts';
import {SCENE_CATALOG} from '../../src/scenes/catalog.ts';

it('preserves all original IDs and keeps character identity tied to its room',()=>{
  for(const scene of SCENE_CATALOG) {
    expect(new Set(scene.nodes.map(n=>n.name)).size).toBe(24);
    scene.nodes.forEach((node,i)=>{
      expect(node.index).toBe(i);
      expect(node.cluster).toBe(Math.floor(i/6));
      expect(node.formerName).toBeTruthy();
    });
  }
  expect(SCENE_CATALOG[5]?.nodes[23]).toMatchObject({name:'Spellbook',formerName:'Botanic Star'});
});
it('matches play order and optional rhythm but not dwell time',()=>{
  const move = {node:1,verb:1,sector:2,harmonic:3,cadence:1};
  const study = {sceneId:3,useCadence:true,durationMs:21000,moves:[move,{...move,node:3}]};
  expect(sameRoute(study,{...study,durationMs:3200})).toBe(true);
  expect(sameRoute(study,{...study,sceneId:2})).toBe(false);
  expect(sameRoute(study,{...study,useCadence:false})).toBe(false);
  expect(sameRoute(study,{...study,moves:[...study.moves].reverse()})).toBe(false);
  for(const k of ['verb','sector','harmonic','cadence']) {
    expect(sameRoute(study,{...study,moves:[move,{...study.moves[1]!,[k]:0}]})).toBe(false);
  }
});
