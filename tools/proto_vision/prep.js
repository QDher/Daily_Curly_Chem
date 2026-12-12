// all drawings of the three draw fixtures: status by the page of today, features of the structure asked, one image each (no answer)
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..','..');
const Recognize=require(root+'/src/recognize.js'),Scene=require(root+'/src/scene.js'),Letters=require(root+'/src/letters.js');
const {chromium}=require('playwright');
(async()=>{
const R=await require('@rdkit/rdkit')({locateFile:f=>path.join(path.dirname(require.resolve('@rdkit/rdkit')),f)});
const T=JSON.parse(fs.readFileSync(root+'/data/letter_templates.json')).templates;const symbol=Letters.own(T,Recognize);
const all=[];
for(const f of ['draw_2026-12-11.json','draw_2026-12-11b.json','draw_2026-12-12.json'])for(const e of JSON.parse(fs.readFileSync(root+'/test/fixtures/'+f)).entries){
 if(!e.asked)continue;const st=e.strokes.map(s=>s.map(p=>({x:p[0],y:p[1]})));const want=Scene.canonicalSmiles(R,e.asked);
 let got=null;try{const r=Letters.readDrawing(Recognize,st,{nominal:1.5,labels:[],symbol});got=r.scene.atoms.length?Scene.canonical(R,r.scene):null;}catch(x){}
 const m=R.get_mol(e.asked);const d=JSON.parse(m.get_descriptors());const j=JSON.parse(m.get_json());m.delete();
 const atoms=j.molecules[0].atoms.map(a=>({z:a.z===undefined?6:a.z,chg:a.chg||0}));
 const SY={5:'B',7:'N',8:'O',9:'F',14:'Si',15:'P',16:'S',17:'Cl',35:'Br',53:'I'};
 const het=[...new Set(atoms.filter(a=>a.z!==6).map(a=>SY[a.z]||a.z))];
 all.push({fix:f,n:e.n,asked:e.asked,want,got,ok:got===want,flagged:!!e.flagged,pageOk:!!(e.read&&Scene.canonicalSmiles(R,e.read)===want),het,nhet:atoms.filter(a=>a.z!==6).length,charged:atoms.some(a=>a.chg),heavy:atoms.length,rings:d.NumRings,strokes:e.strokes.length,st:e.strokes});
}
// shuffled image ids
let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
const order=all.map((_,i)=>i);for(let i=order.length-1;i>0;i--){const k=Math.floor(rnd()*(i+1));[order[i],order[k]]=[order[k],order[i]];}
order.forEach((ix,k)=>all[ix].img='d'+String(k+1).padStart(3,'0'));
fs.mkdirSync(__dirname+'/work/img',{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:900,height:640}});
for(const e of all){const xs=e.st.flat().map(q=>q[0]),ys=e.st.flat().map(q=>q[1]);const x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0;
 const sc=Math.min(800/(w||1),540/(h||1),60);const ox=(900-w*sc)/2,oy=(640-h*sc)/2;
 const pl=e.st.map(s=>s.length<2?`<circle cx="${ox+(s[0][0]-x0)*sc}" cy="${oy+(s[0][1]-y0)*sc}" r="2"/>`:`<polyline fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${s.map(q=>(ox+(q[0]-x0)*sc).toFixed(1)+','+(oy+(q[1]-y0)*sc).toFixed(1)).join(' ')}"/>`).join('');
 await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="900" height="640" style="background:#fff">${pl}</svg>`);await p.screenshot({path:__dirname+'/work/img/'+e.img+'.png'});}
await b.close();
fs.writeFileSync(__dirname+'/work/key.json',JSON.stringify(all.map(e=>{const o=Object.assign({},e);delete o.st;return o;})));
// comparison
const grp=(name,fn)=>{const m={};for(const e of all){for(const k of [].concat(fn(e))){m[k]=m[k]||[0,0];m[k][0]++;if(e.ok)m[k][1]++;}}console.log(name+': '+Object.keys(m).sort().map(k=>k+' '+m[k][1]+'/'+m[k][0]).join(', '));};
console.log('all',all.filter(e=>e.ok).length+'/'+all.length,'flagged',all.filter(e=>e.flagged).length,'flagged&ok-now',all.filter(e=>e.flagged&&e.ok).length,'pageOk',all.filter(e=>e.pageOk).length,'pageOk&flagged',all.filter(e=>e.pageOk&&e.flagged).length,'notPageOk&notFlagged',all.filter(e=>!e.pageOk&&!e.flagged).length);
grp('element present',e=>e.het.length?e.het:['none']);grp('kinds of heteroatom',e=>e.het.length);grp('heteroatoms',e=>Math.min(e.nhet,4)+(e.nhet>=4?'+':''));grp('charged',e=>e.charged?'yes':'no');grp('rings',e=>Math.min(e.rings,2));
grp('heavy atoms',e=>e.heavy<=6?'<=6':e.heavy<=9?'7-9':'10+');grp('strokes',e=>e.strokes<=8?'<=8':e.strokes<=14?'9-14':'15+');
const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[Math.floor(a.length/2)];};
for(const k of ['heavy','nhet','strokes'])console.log('median',k,'read',med(all.filter(e=>e.ok).map(e=>e[k])),'not read',med(all.filter(e=>!e.ok).map(e=>e[k])));
console.log('distinct structures',new Set(all.map(e=>e.want)).size);
})();
