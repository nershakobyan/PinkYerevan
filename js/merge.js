// Several shapes into one, so they are drawn in one go. Part of the game, because the Windows program loads nothing from other sites.
// All shapes need the same attributes, and all or none of them an index.
import * as T from 'three';
export function mergeGeometries(gs){const out=new T.BufferGeometry(),names=Object.keys(gs[0].attributes),ix=!!gs[0].index;
  for(const g of gs)if(!!g.index!==ix||Object.keys(g.attributes).length!==names.length||names.some(n=>!g.attributes[n]))throw Error('mergeGeometries: the shapes do not match');
  for(const n of names){const a0=gs[0].attributes[n],a=new a0.array.constructor(gs.reduce((s,g)=>s+g.attributes[n].array.length,0));let o=0;for(const g of gs){a.set(g.attributes[n].array,o);o+=g.attributes[n].array.length}out.setAttribute(n,new T.BufferAttribute(a,a0.itemSize,a0.normalized))}
  if(ix){const l=[];let o=0;for(const g of gs){for(const i of g.index.array)l.push(i+o);o+=g.attributes.position.count}out.setIndex(l)}
  return out}
