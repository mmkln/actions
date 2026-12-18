import { createContextIsland } from '../context-region-geometry.js';

const tau = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

// Use local distances instead of allocating a raster across unbounded empty space.
function nearby(a, b) {
  const x = Math.max(0, a.x - b.x - b.width, b.x - a.x - a.width);
  const y = Math.max(0, a.y - b.y - b.height, b.y - a.y - a.height);
  return Math.hypot(x, y) <= 265;
}

export function buildMembraneRegions(members, edges) {
  const pending = new Set(members);
  const islands = [];
  for (const first of pending) {
    pending.delete(first);
    const group = [first];
    for (const node of group) {
      for (const next of pending) {
        if (nearby(node, next)) {
          pending.delete(next);
          group.push(next);
        }
      }
    }
    const ids = new Set(group.map(n => n.id));
    const cloud = [];
    for (const n of group) {
      for (let i = 0; i < 12; i++) {
        const a = i * tau / 12;
        cloud.push({
          x: n.x + n.width / 2 * (1 + Math.cos(a)),
          y: n.y + n.height / 2 * (1 + Math.sin(a)),
        });
      }
    }
    for (const edge of edges) {
      if (ids.has(edge.sourceId) && ids.has(edge.targetId)) cloud.push(...edge.geometry.samples);
    }
    islands.push(createContextIsland(group, envelope(cloud)));
  }
  return islands.sort((a, b) => b.area - a.area);
}

// Sample soft support points, then smooth at constant arc length.
function envelope(cloud) {
  const hull=[];
  for(let i=0;i<48;i++){
    const t=i*tau/48,u=Math.cos(t),v=Math.sin(t);
    const dots=cloud.map(p=>p.x*u+p.y*v),max=dots.reduce((a,b)=>Math.max(a,b));
    let x=0,y=0,total=0;
    for(let j=0;j<cloud.length;j++){
      const weight=Math.exp((dots[j]-max)/39);
      x+=weight*cloud[j].x;y+=weight*cloud[j].y;total+=weight;
    }
    const pad=158+26*Math.sin(5*t+.9)+16*Math.cos(3*t-.6);
    hull.push({x:x/total+pad*u,y:y/total+pad*v});
  }
  // Resample by arc length: a long upper run gets the same curvature as
  // a side with several closely spaced nodes.
  const length=[0];
  for(let i=0;i<hull.length;i++){
    const p=hull[i],q=hull[(i+1)%hull.length];
    length.push(length[i]+Math.hypot(p.x-q.x,p.y-q.y));
  }
  const perimeter=length.at(-1),count=160;
  const points=[];
  let edge=0;
  for(let i=0;i<count;i++){
    const d=i*perimeter/count;
    while(length[edge+1]<d)edge++;
    const p=hull[edge],q=hull[(edge+1)%hull.length];
    const f=(d-length[edge])/(length[edge+1]-length[edge]);
    points.push({x:mix(p.x,q.x,f),y:mix(p.y,q.y,f)});
  }
  // Relax sharp shoulders then let the contour swell between the supports.
  for(let pass=0;pass<4;pass++){
    const copy=points.slice();
    copy.forEach((p,i)=>{
      const left=copy.at(i-1),right=copy[(i+1)%count];
      points[i]={x:(left.x+2*p.x+right.x)/4,y:(left.y+2*p.y+right.y)/4};
    });
  }
  const smooth=points.slice();
  smooth.forEach((p,i)=>{
    const a=smooth.at(i-1),b=smooth[(i+1)%count],t=i*tau/count;
    const dx=b.x-a.x,dy=b.y-a.y;
    const wave=26*Math.cos(t*6-.35)+21*Math.sin(t*4+.6)+10*Math.sin(t*9);
    const amplitude=wave/Math.max(1,Math.hypot(dx,dy));
    points[i]={x:p.x+dy*amplitude,y:p.y-dx*amplitude};
  });
  // One polygon for the renderer, membership hit test, Fit and minimap.
  return points;
}
