// 공개 자료를 받아 extra.json(최신값)과 history.json(최근 약 1년)을 쓴다. 실행: node tools/fetch-data.mjs
// 한 자료를 못 받으면 그 지표의 지난 값을 그대로 둔다. 모두 실패하면 오류로 끝난다.
// per, cnn, mm은 daily-indicators의 그날 값을 하루 한 점씩 이어 붙인다. nasdaq은 자동 출처가 없어 저장된 점만 쓴다.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const file=n=>new URL('../'+n,import.meta.url),load=n=>existsSync(file(n))?JSON.parse(readFileSync(file(n),'utf8')):{};
const extra=load('extra.json'),hist=load('history.json');
const ago=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10),since=ago(400),five=ago(1826);
const isDay=s=>/^\d{4}-\d\d-\d\d$/.test(s),r=(x,d=3)=>+x.toFixed(d),day=d=>d.slice(5).replace('-','.');
async function text(url,ms=20000){
  for(let i=1;;i++)try{const q=await fetch(url,{signal:AbortSignal.timeout(ms)});if(!q.ok)throw Error(`HTTP ${q.status}`);return await q.text()}
  catch(e){if(i===3)throw Error(`${url.split('/').at(-1)}: ${e.message}`);await new Promise(f=>setTimeout(f,3000*i))}
}
const clean=(rows,lo,hi,name,from=since)=>{const p=rows.filter(x=>isDay(x[0])&&x[0]>=from&&Number.isFinite(x[1])).sort((a,b)=>a[0]<b[0]?-1:1);
  if(p.length<2)throw Error(name+': 데이터 없음');const bad=p.find(x=>x[1]<lo||x[1]>hi);if(bad)throw Error(`${name}: 범위 밖 ${bad}`);return p};
const num=s=>s===undefined||s===''||s==='.'||s==='NA'||s==='#N/A'?NaN:+s;
const cache={},fred=(id,lo,hi,from=since)=>cache[id]??=text(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${from}`).then(t=>clean(t.trim().split(/\r?\n/).slice(1).map(l=>l.trim().split(',')).map(x=>[x[0],num(x[1])]),lo,hi,id,from));
// 판정 모델(model.js)이 쓰는 최근 5년의 40%·80% 경계
const refs=extra.refs||{},year=p=>p.filter(x=>x[0]>=since);
const ref=(k,p)=>{const v=p.filter(x=>x[0]>=five).map(x=>x[1]).sort((a,b)=>a-b);if(v.length<1000)throw Error(`${k}: 5년 표본 ${v.length}`);const q=t=>r(v[Math.floor(t*v.length)]);refs[k]={lo:q(.4),hi:q(.8),date:p.at(-1)[0]}};
const put=(k,p,note,date)=>{const [d,v]=p.at(-1),x={date:date||d,value:v,note};if(!extra[k]||x.date>=extra[k].date)extra[k]=x};
const prev=(p,f)=>`직전 ${f(p.at(-2)[1])} (${day(p.at(-2)[0])})`;
const merge=(k,rows)=>{const m=new Map(hist[k]||[]);for(const [d,v] of rows)m.set(d,v);hist[k]=[...m].filter(x=>x[0]>=since).sort((a,b)=>a[0]<b[0]?-1:1)};
const jobs={
  real:async()=>{const p=await fred('DFII10',-5,15,five);ref('real',p);hist.real=year(p)},
  curve:async()=>{hist.curve=await fred('T10Y2Y',-5,10)},
  tp:async()=>{const p=await fred('THREEFYTP10',-5,10,five);ref('tp',p);hist.tp=year(p).map(([d,v])=>[d,r(v)])},
  us10y:async()=>{hist.us10y=await fred('DGS10',0,20)},
  us2y:async()=>{hist.us2y=await fred('DGS2',0,20)},
  hy:async()=>{const p=hist.hy=await fred('BAMLH0A0HYM2',0,50);put('hy',p,prev(p,v=>v.toFixed(2)+'%p'))},
  vix:async()=>{const p=hist.vix=await fred('VIXCLS',0,200);put('vix',p,prev(p,v=>v.toFixed(2)))},
  // WALCL, WDTGAL은 백만 달러, RRPONTSYD는 십억 달러. 세 값이 모두 있는 수요일만 쓴다. 결과는 조 달러.
  liq:async()=>{const [a,t,o]=await Promise.all([fred('WALCL',1e6,2e7),fred('WDTGAL',0,5e6),fred('RRPONTSYD',0,5e3)]),T=new Map(t),O=new Map(o);
    const p=hist.liq=clean(a.filter(x=>T.has(x[0])&&O.has(x[0])).map(([d,v])=>[d,r((v-T.get(d)-1000*O.get(d))/1e6,6)]),0,20,'순유동성');put('liq',p,prev(p,v=>v.toFixed(3)+'조'))},
  // 연준 파일은 약 15MB이고 주 1회 바뀌므로, 가진 값이 일주일 안이면 건너뛴다.
  real2:async()=>{if(refs.real2&&hist.real2?.length&&hist.real2.at(-1)[0]>ago(7))return;
    const l=(await text('https://www.federalreserve.gov/data/yield-curve-tables/feds200805.csv',90000)).split(/\r?\n/),h=l.findIndex(x=>x.startsWith('Date,')),c=l[h]?.split(',').indexOf('TIPSPY02');
    if(h<0||c<1)throw Error('TIPSPY02 열 없음');
    const a=clean(l.slice(h+1).map(x=>x.split(',')).map(x=>[x[0],r(num(x[c]))]),-10,15,'TIPSPY02',five);ref('real2',a);const p=hist.real2=year(a);put('real2',p,prev(p,v=>v.toFixed(2)+'%')+', GSW par yield')},
  // 행은 월, 열은 발표 시점이다. 마지막 열이 가장 최근 발표분이다.
  gscpi:async()=>{const M={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
    const rows=(await text('https://www.newyorkfed.org/medialibrary/research/interactives/data/gscpi/gscpi_interactive_data.csv')).trim().split(/\r?\n/).slice(1).map(x=>x.trim().split(',')).map(x=>{const m=/^\d+-(\w{3})-(\d\d)$/.exec(x[0]);return m?[`${+m[2]>=90?19:20}${m[2]}-${M[m[1]]}-01`,r(num(x.at(-1)))]:['',NaN]});
    const p=hist.gscpi=clean(rows,-10,15,'GSCPI');put('gscpi',p,`전월 ${p.at(-2)[1]>0?'+':''}${p.at(-2)[1].toFixed(2)}σ`.replace('-','−'),p.at(-1)[0].slice(0,7))},
  daily:async()=>{const {raw}=JSON.parse(await text('https://sihuny227-rgb.github.io/daily-indicators/data.json'));
    for(const [k,lo,hi] of [['per',5,50],['cnn',0,100],['mm',0,100]]){const x=raw[k];if(isDay(x?.date)&&x.value>=lo&&x.value<=hi)merge(k,[[x.date,x.value]])}}
};
let ok=0;
const run=async(k,f)=>{try{await f();ok++;console.log(k,'완료')}catch(e){console.log(`::warning::${k} 갱신 실패, 지난 값 유지 (${e.message})`)}};
await Promise.all(Object.entries(jobs).map(([k,f])=>run(k,f)));
if(!ok)throw Error('모든 자료 조회 실패');
// 다른 자료로 계산하는 지표: 그날 또는 직전 10일 안의 가장 가까운 값을 쓴다.
const at=(p,d)=>{const x=(p||[]).filter(x=>x[0]<=d).at(-1);return x&&new Date(d)-new Date(x[0])<=10*864e5?x[1]:undefined};
const derive=f=>(hist.per||[]).map(([d,v])=>[d,f(d,v)]).filter(x=>Number.isFinite(x[1]));
hist.spread=derive((d,v)=>r(100/v-at(hist.us10y,d)));
await run('eps',async()=>{const s=await fred('SP500',500,50000);hist.eps=derive((d,v)=>r(at(s,d)/v,2));
  const [d,v]=hist.per.at(-1);if(hist.eps.at(-1)?.[0]===d)put('eps',hist.eps,`S&P 500 ${at(s,d).toLocaleString('en-US',{minimumFractionDigits:2})} ÷ 선행 PER ${v.toFixed(2)}; 역산값`)});
const pick=(o,ks)=>Object.fromEntries(ks.filter(k=>o[k]).map(k=>[k,o[k]]));
writeFileSync(file('extra.json'),JSON.stringify({...pick(extra,['hy','liq','vix','real2','gscpi','eps']),refs:pick(refs,['real','tp','real2'])},null,1)+'\n');
const H=pick(hist,['per','spread','nasdaq','eps','real2','real','curve','tp','us10y','us2y','hy','liq','cnn','mm','vix','gscpi']);
writeFileSync(file('history.json'),'{\n'+Object.entries(H).map(([k,v])=>`"${k}":${JSON.stringify(v)}`).join(',\n')+'\n}\n');
