// stroke features for the bond/letter classifier (prototype)
const root=require('path').join(__dirname,'..','..');
const Recognize=require(root+'/src/recognize.js');
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function segDist(p,a,b){const vx=b[0]-a[0],vy=b[1]-a[1],l=vx*vx+vy*vy||1e-9;let t=((p[0]-a[0])*vx+(p[1]-a[1])*vy)/l;t=Math.max(0,Math.min(1,t));return Math.hypot(p[0]-a[0]-t*vx,p[1]-a[1]-t*vy);}
function ptStroke(p,s){let m=Infinity;for(let i=1;i<s.length;i++)m=Math.min(m,segDist(p,s[i-1],s[i]));if(s.length===1)m=d(p,s[0]);return m;}
function strokeDist(a,b){let m=Infinity;const sa=a.length>12?a.filter((_,i)=>i%Math.ceil(a.length/12)===0||i===a.length-1):a;for(const p of sa)m=Math.min(m,ptStroke(p,b));const sb=b.length>12?b.filter((_,i)=>i%Math.ceil(b.length/12)===0||i===b.length-1):b;for(const p of sb)m=Math.min(m,ptStroke(p,a));return m;}
function features(strokes){ // strokes [[[x,y]..]..]
  let L=null;try{L=Recognize.recognize(strokes.map(s=>s.map(p=>({x:p[0],y:p[1]}))),{nominal:1.5,labels:[]}).L;}catch(e){}
  if(!L)L=1.5;
  const n=strokes.length;
  const info=strokes.map(s=>{const xs=s.map(p=>p[0]),ys=s.map(p=>p[1]);const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
    let path=0;for(let i=1;i<s.length;i++)path+=d(s[i],s[i-1]);const chord=d(s[0],s[s.length-1]);
    return {w,h,diag:Math.hypot(w,h),path,chord,cx:(Math.max(...xs)+Math.min(...xs))/2,cy:(Math.max(...ys)+Math.min(...ys))/2};});
  const D=[];for(let i=0;i<n;i++){D.push([]);for(let j=0;j<n;j++)D[i].push(i===j?0:(j<i?D[j][i]:strokeDist(strokes[i],strokes[j])));}
  return strokes.map((s,i)=>{const f=info[i];const A=s[0],B=s[s.length-1];
    const others=[...Array(n).keys()].filter(j=>j!==i);
    const endA=Math.min(Infinity,...others.map(j=>ptStroke(A,strokes[j]))),endB=Math.min(Infinity,...others.map(j=>ptStroke(B,strokes[j])));
    const near=others.filter(j=>D[i][j]<0.25*L);
    const nearShort=near.filter(j=>info[j].diag<0.75*L).length;
    const nearLong=near.filter(j=>info[j].diag>=0.75*L).length;
    const nearCurved=near.filter(j=>info[j].path>1.25*info[j].chord+1e-9).length;
    const mid=s[Math.floor(s.length/2)];
    // strokes ending on this one's interior (not near its ends)
    let onInside=0;for(const j of others)for(const p of [strokes[j][0],strokes[j][strokes[j].length-1]]){if(ptStroke(p,s)<0.12*L&&d(p,A)>0.2*f.chord&&d(p,B)>0.2*f.chord)onInside++;}
    const vert=f.chord>1e-9?Math.abs(B[1]-A[1])/f.chord:0;
    const c=(v)=>Math.min(v,3);
    return [c(f.chord/L),c(f.path/L),c(f.diag/L),f.path>1e-9?f.chord/f.path:1,c(Math.min(endA,endB)/L),c(Math.max(endA,endB)/L),near.length,nearShort,nearLong,nearCurved,onInside,vert,c(f.w/L),c(f.h/L),
      c((nearShort?Math.min(...near.filter(j=>info[j].diag<0.75*L).map(j=>info[j].diag)):3*L)/L), n];});
}
module.exports={features,strokeDist};
if(require.main===module){const fs=require('fs');const X=[];
  for(const f of fs.readdirSync(root+'/test/fixtures').filter(f=>/^letters_/.test(f)).sort()){for(const e of JSON.parse(fs.readFileSync(root+'/test/fixtures/'+f)).letters){
    const F=features(e.strokes);F.forEach((x,i)=>X.push({file:f,n:e.n,i,y:(i>=e.letter.start&&i<e.letter.start+e.letter.length)?1:0,x}));}}
  const rows=JSON.parse(fs.readFileSync(root+'/test/fixtures/draw_2026-12-11.json')).entries;const T=[];
  for(const e of rows){features(e.strokes).forEach((x,i)=>T.push({n:e.n,i,x}));}
  fs.writeFileSync(__dirname+'/train.json',JSON.stringify(X));fs.writeFileSync(__dirname+'/test.json',JSON.stringify(T));
  console.log(X.length,'strokes',X.filter(r=>r.y).length,'letter;',T.length,'strokes of recorded drawings');}
