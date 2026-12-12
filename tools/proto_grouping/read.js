const fs=require('fs'),path=require('path');
const root=require('path').join(__dirname,'..','..');
const Recognize=require(root+'/src/recognize.js'),Scene=require(root+'/src/scene.js'),Letters=require(root+'/src/letters.js');
const {strokeDist}=require('./feat.js');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i<0?d:+process.argv[i+1];};
const TH=arg('--p',0.5),MAXD=arg('--d',0.19),LINK=arg('--link',0.3),V=process.argv.includes('-v');
(async()=>{
const R=await require(root+'/node_modules/@rdkit/rdkit')({locateFile:f=>path.join(root,'node_modules/@rdkit/rdkit/dist',f)});
const templates=JSON.parse(fs.readFileSync(root+'/data/letter_templates.json')).templates;
const hook=Letters.own(templates,Recognize);
// FIX=<draw fixture>: another fixture; the classifier (A) has predictions for the fixture of 2026-12-11 only
const FIX=process.env.FIX||'draw_2026-12-11.json';
const rows=JSON.parse(fs.readFileSync(root+'/test/fixtures/'+FIX)).entries;
const pred={};if(FIX==='draw_2026-12-11.json')for(const r of JSON.parse(fs.readFileSync(__dirname+'/pred.json')))(pred[r.n]=pred[r.n]||[])[r.i]=r.p;
const obj=s=>s.map(p=>({x:p[0],y:p[1]}));
const tpl=(ss)=>Letters.read(templates,Letters.normalize(ss));
function readWith(strokes,groups){ // groups: [{idx:[..],el}] forced letters
  const used=new Set([].concat(...groups.map(g=>g.idx)));
  const rest=strokes.filter((_,i)=>!used.has(i));
  const labels=groups.map(g=>{const pts=[].concat(...g.idx.map(i=>strokes[i]));const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);return {el:g.el,q:0,x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2};});
  try{const r=Recognize.recognize(rest.map(obj),{nominal:1.5,labels,symbol:hook});
    const sm=r.scene.atoms.length?Scene.canonical(R,r.scene):null;
    return {sm,unknown:r.unknown.length,charges:r.scene.atoms.filter(a=>a.q).length,frags:sm?sm.split('.').length:9,r};}catch(e){return {sm:null,unknown:9,charges:9,frags:9};}
}
const res={base:0,A:0,B:0,oracle:0,AB:0,n:0};const gain={A:[],B:[],AB:[]},lost={A:[],B:[],AB:[]};
for(const e of rows){
  const S=e.strokes,n=S.length,want=Scene.canonicalSmiles(R,e.asked);res.n++;
  const base=readWith(S,[]);const L=(base.r&&base.r.L)||1.5;
  // ---- A: classifier decides the letter strokes; clusters by proximity; templates name them
  const p=pred[e.n]||S.map(()=>0.5);const isL=p.map(v=>v>=TH);
  const Dm=[];for(let i=0;i<n;i++){Dm.push([]);for(let j=0;j<n;j++)Dm[i].push(i===j?0:(j<i?Dm[j][i]:strokeDist(S[i],S[j])));}
  const comp=new Array(n).fill(-1);let nc=0;
  for(let i=0;i<n;i++){if(!isL[i]||comp[i]>=0)continue;const q=[i];comp[i]=nc;while(q.length){const a=q.pop();for(let b=0;b<n;b++)if(isL[b]&&comp[b]<0&&Dm[a][b]<LINK*L){comp[b]=nc;q.push(b);}}nc++;}
  const groupsA=[];for(let c=0;c<nc;c++){const idx=[...Array(n).keys()].filter(i=>comp[i]===c);const t=tpl(idx.map(i=>S[i]));if(t)groupsA.push({idx,el:t.el,d:t.d});}
  const a=readWith(S,groupsA);
  // ---- B: search. candidates: groups of 1..4 neighbouring strokes, compact, near a template
  const baseInk=new Set((base.r?base.r.labels:[]).map(l=>(l.ink||[]).slice().sort().join(',')));
  const cands=[];const seen=new Set();
  const grow=(idx)=>{const key=idx.slice().sort((x,y)=>x-y).join(',');if(seen.has(key))return;seen.add(key);
    const pts=[].concat(...idx.map(i=>S[i]));const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);const diag=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
    if(diag>1.0*L)return;
    const t=tpl(idx.map(i=>S[i]));if(t&&t.d<=MAXD&&!(idx.length===1&&t.el==='I'))cands.push({idx:idx.slice(),el:t.el,d:t.d,p:idx.reduce((s,i)=>s+p[i],0)/idx.length});
    if(idx.length<4)for(let j=0;j<n;j++)if(!idx.includes(j)&&idx.some(i=>Dm[i][j]<LINK*L))grow(idx.concat(j));};
  for(let i=0;i<n;i++)grow([i]);
  const hyps=[{g:[],r:base}];
  for(const c of cands)hyps.push({g:[c],r:readWith(S,[c])});
  const top=cands.slice().sort((x,y)=>x.d-y.d).slice(0,14);
  for(let i=0;i<top.length;i++)for(let j=i+1;j<top.length;j++){if(top[i].idx.some(k=>top[j].idx.includes(k)))continue;hyps.push({g:[top[i],top[j]],r:readWith(S,[top[i],top[j]])});}
  const score=(h,useP)=>[h.r.sm?0:1,h.r.frags,h.r.unknown,h.r.charges,h.g.length?(useP?-(h.g.reduce((s,c)=>s+c.p,0)/h.g.length)+0.5:0)+h.g.reduce((s,c)=>s+c.d,0)/h.g.length:0.12];
  const cmp=(x,y)=>{for(let k=0;k<x.length;k++)if(x[k]!==y[k])return x[k]-y[k];return 0;};
  const best=(useP)=>hyps.slice().sort((x,y)=>cmp(score(x,useP),score(y,useP)))[0];
  const b=best(false),ab=best(true);
  const ok=(x)=>x===want;
  if(ok(base.sm))res.base++;if(ok(a.sm))res.A++;if(ok(b.r.sm))res.B++;if(ok(ab.r.sm))res.AB++;if(hyps.some(h=>ok(h.r.sm)))res.oracle++;
  for(const [k,x] of [['A',a.sm],['B',b.r.sm],['AB',ab.r.sm]]){if(!ok(base.sm)&&ok(x))gain[k].push(e.n);if(ok(base.sm)&&!ok(x))lost[k].push(e.n);}
  if(V)console.log(e.n,e.flagged?'W':'-',e.asked,'| base',ok(base.sm)?'OK':base.sm,'| A',ok(a.sm)?'OK':a.sm,groupsA.map(g=>g.el+':'+g.idx.join(',')).join(' '),'| B',ok(b.r.sm)?'OK':b.r.sm,b.g.map(g=>g.el+':'+g.idx.join(',')).join(' '),'| oracle',hyps.some(h=>ok(h.r.sm)),'cands',cands.length,'hyps',hyps.length);
}
console.log(JSON.stringify(res));for(const k of ['A','B','AB'])console.log(k,'gained',gain[k].join(','),'lost',lost[k].join(','));
})();
