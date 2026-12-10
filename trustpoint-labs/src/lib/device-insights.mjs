// Build-time analytics; classifications are explicit data, not runtime heuristics.
export const deviceCategory = record => record.deviceCategory || "Unclassified";
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const strong = new Set(['native','documented']);
export const conditional = new Set(['limited','managed','optional','component','implementable','candidate','access_only']);
export function insights(data) {
 const keys=Object.keys(data.methods), records=data.records.map(r=>{
  const a=new Set(), b=new Set();
  for(const s of r.scopes) for(const c of s.capabilities) {if(strong.has(c.status)) a.add(c.method);else if(conditional.has(c.status)) b.add(c.method);}
  for(const k of a)b.delete(k);
  return {category:deviceCategory(r),vendor:r.vendorId,a,b,scopes:r.scopes.map(s=>new Set(s.capabilities.filter(c=>strong.has(c.status)).map(c=>c.method)))};
 });
 const categories=[...new Set(records.map(r=>r.category))].sort();
 const methods=keys.map(key=>({key,label:data.methods[key],documented:records.filter(r=>r.a.has(key)).length,conditional:records.filter(r=>r.b.has(key)).length,vendors:new Set(records.filter(r=>r.a.has(key)).map(r=>r.vendor)).size})).sort((a,b)=>b.documented-a.documented);
 const groups=[['Enrollment',['est','scep','cmp','acme']],['OPC UA GDS',['opcua_gds_push','opcua_gds_pull']],['Web UI',['web_ui']],['Vendor tools',['vendor_tool']],['APIs',['rest_api','vendor_api']],['File & shell',['file','ssh','sftp','scp']]];
 const links=categories.flatMap(category=>groups.map(([group,ks])=>({category,group,n:records.filter(r=>r.category===category&&ks.some(k=>r.a.has(k))).length}))).filter(x=>x.n);
 const overlaps=groups.flatMap(([group,ks],i)=>groups.slice(i+1).map(([other,os])=>({group,other,n:records.flatMap(r=>r.scopes).filter(s=>ks.some(k=>s.has(k))&&os.some(k=>s.has(k))).length}))).filter(x=>x.n);
 const stages=[['Enrollment protocols',['est','scep','cmp','acme']],['+ OPC UA GDS',['opcua_gds_push','opcua_gds_pull']],['+ Web UI',['web_ui']],['+ APIs',['rest_api','vendor_api']],['+ File & shell',['file','ssh','sftp','scp']],['+ Vendor tools',['vendor_tool']]];
 const seen=new Set(); const coverage=stages.map(([label,ks])=>{const before=seen.size;records.forEach((r,i)=>{if(ks.some(k=>r.a.has(k)))seen.add(i)});return {label,total:seen.size,added:seen.size-before};});
 const intersections=new Map(); for(const r of records)for(const s of r.scopes){const mask=groups.map(([,ks])=>ks.some(k=>s.has(k)));const key=mask.map(Number).join('');const item=intersections.get(key)??{mask,n:0};item.n++;intersections.set(key,item);}
 const recordMasks=new Map();
 for(const r of records){const mask=groups.map(([,ks])=>ks.some(k=>r.a.has(k)));const key=mask.map(Number).join('');const item=recordMasks.get(key)??{mask,n:0};item.n++;recordMasks.set(key,item);}
 const recordIntersections=[...recordMasks.values()].sort((a,b)=>b.n-a.n);
 const groupTotals=groups.map((_,i)=>recordIntersections.reduce((n,x)=>n+(x.mask[i]?x.n:0),0));
 const evidenceSplit=[{label:'Standard enrollment documented',n:0,color:'#004aad'},{label:'Other interfaces documented',n:0,color:'#528bc9'},{label:'Conditional evidence only',n:0,color:'#a6b9cf'},{label:'No interface established',n:0,color:'#e1e5eb'}];
 for(const r of records){const enrollment=groups[0][1].some(k=>r.a.has(k));const other=groups.slice(1).some(([,ks])=>ks.some(k=>r.a.has(k)));evidenceSplit[enrollment?0:other?1:r.b.size||r.a.size?2:3].n++;}
 return {recordIntersections,groupTotals,evidenceSplit,categories,methods,groups,links,overlaps,coverage,intersections:[...intersections.values()].sort((a,b)=>b.n-a.n),total:records.length,agent:records.filter(r=>r.a.has('agent_possible')||r.b.has('agent_possible')).length, categoryCounts:categories.map(label=>({label,n:records.filter(r=>r.category===label).length}))};
}
// Alluvial layout: ribbon width encodes record/group associations, not unique records.
export function renderSankey(a) {
 const W=1000,H=550,top=25,bottom=25,gap=12,x1=260,x2=760;
 const sum=(arr)=>arr.reduce((s,l)=>s+l.n,0), total=sum(a.links);
 if(!total)return '<p>No documented associations.</p>';
 const left=a.categories.filter(c=>a.links.some(l=>l.category===c)),right=a.groups.map(g=>g[0]).filter(g=>a.links.some(l=>l.group===g));
 const scale=(H-top-bottom-gap*(Math.max(left.length,right.length)-1))/total;
 function nodes(labels,field){let y=top;return new Map(labels.map(label=>{const h=sum(a.links.filter(l=>l[field]===label))*scale;const node={y,h,offset:y};y+=h+gap;return [label,node]}));}
 const L=nodes(left,'category'), R=nodes(right,'group');
 const palette=['#004aad','#3878ba','#6695c8','#62748a','#8296ad','#a4b4c7'];
 let ribbons='';for(const l of a.links){const s=L.get(l.category),t=R.get(l.group),h=l.n*scale,y=s.offset,z=t.offset;s.offset+=h;t.offset+=h;const color=palette[a.groups.findIndex(g=>g[0]===l.group)];ribbons+=`<a href="#directory" data-insight-category="${esc(l.category)}" data-insight-groups="${esc(l.group)}" aria-label="${esc(l.category)} / ${esc(l.group)}: ${l.n} records"><path class="insight-ribbon" d="M${x1} ${y} C${x1+170} ${y},${x2-170} ${z},${x2} ${z} L${x2} ${z+h} C${x2-170} ${z+h},${x1+170} ${y+h},${x1} ${y+h} Z" fill="${color}" fill-opacity=".35"><title>${esc(l.category)} / ${esc(l.group)}: ${l.n} records</title></path></a>`;}
 const labels=(map,x,side)=>[...map].map(([label,n])=>`<rect x="${x-4}" y="${n.y}" width="8" height="${n.h}" fill="#004aad"/><text x="${x+(side==='end'?-12:12)}" y="${n.y+n.h/2}" dominant-baseline="middle" text-anchor="${side}" font-size="14" fill="#111">${esc(label)}</text>`).join('');
 return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Documented integration groups by device category">${ribbons}${labels(L,x1,'end')}${labels(R,x2,'start')}</svg>`;
}
// Chord diagram of pairwise co-occurrence, distinct from the category Sankey.
export function renderCircos(a) {
 const total=a.overlaps.reduce((s,l)=>s+l.n,0);if(!total)return '<p>No documented group overlaps.</p>';
 const R=168,cx=370,cy=245,gap=.075;
 const point=(angle,r=R)=>[cx+r*Math.cos(angle),cy+r*Math.sin(angle)].join(' ');
 const palette=['#004aad','#3878ba','#6695c8','#62748a','#8296ad','#a4b4c7'];
 const active=a.groups.map(g=>g[0]).filter(g=>a.overlaps.some(l=>l.group===g||l.other===g));
 const scale=(2*Math.PI-gap*active.length)/(2*total);let pos=-Math.PI/2;
 const nodes=new Map(active.map(label=>{const width=a.overlaps.filter(l=>l.group===label||l.other===label).reduce((s,l)=>s+l.n,0)*scale;const n={start:pos,end:pos+width,offset:pos};pos+=width+gap;return [label,n]}));
 const arc=(start,end,r)=>`A${r} ${r} 0 ${end-start>Math.PI?1:0} 1 ${point(end,r)}`;
 let ribbons='';for(const l of a.overlaps){const s=nodes.get(l.group),t=nodes.get(l.other),p=s.offset,q=t.offset,p2=p+l.n*scale,q2=q+l.n*scale;s.offset=p2;t.offset=q2;ribbons+=`<a href="#directory" data-insight-groups="${esc(l.group)}|${esc(l.other)}" aria-label="${esc(l.group)} and ${esc(l.other)}: ${l.n} scopes"><path class="insight-ribbon" d="M${point(p)} ${arc(p,p2,R)} Q${cx} ${cy} ${point(q)} ${arc(q,q2,R)} Q${cx} ${cy} ${point(p)} Z" fill="${palette[a.groups.findIndex(g=>g[0]===l.group)]}" fill-opacity=".32"><title>${esc(l.group)} + ${esc(l.other)}: ${l.n} scopes</title></path></a>`;}
 const arcs=[...nodes].map(([label,n])=>{const mid=(n.start+n.end)/2;const [x,y]=point(mid,R+25).split(' ');const anchor=Math.cos(mid)>.15?'start':Math.cos(mid)<-.15?'end':'middle';return `<path d="M${point(n.start,R+8)} ${arc(n.start,n.end,R+8)}" stroke="${palette[a.groups.findIndex(g=>g[0]===label)]}" stroke-width="10" fill="none"/><text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="middle" font-size="14" font-weight="600" fill="#111">${esc(label)}</text>`;}).join('');
 return `<svg viewBox="0 0 740 490" role="group" aria-label="Pairwise co-occurrence of documented integration groups">${ribbons}${arcs}</svg>`;
}
