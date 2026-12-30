// 하이일드 OAS, VIX, 순유동성을 FRED에서 받아 extra.json에 쓴다. 실행: node tools/fetch-fred.mjs
// 한 지표를 못 받으면 그 지표의 지난 값을 그대로 둔다. 모두 실패하면 오류로 끝난다.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const F=new URL('../extra.json',import.meta.url),out=existsSync(F)?JSON.parse(readFileSync(F,'utf8')):{};
const since=new Date(Date.now()-45*864e5).toISOString().slice(0,10);
async function get(id){
  for(let i=1;;i++)try{
    const r=await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${since}`,{signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw Error(`HTTP ${r.status}`);
    const rows=(await r.text()).trim().split(/\r?\n/).slice(1).map(l=>l.trim().split(',')).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x[0])&&x[1]&&x[1]!=='.'&&Number.isFinite(+x[1])).map(x=>({date:x[0],value:+x[1]}));
    if(!rows.length)throw Error('데이터 없음');
    return rows.sort((a,b)=>a.date<b.date?-1:1);
  }catch(e){if(i===3)throw Error(`${id}: ${e.message}`);await new Promise(r=>setTimeout(r,3000*i))}
}
const day=d=>d.slice(5).replace('-','.');
const latest=async(id,unit,max)=>{const p=await get(id),a=p.at(-1),b=p.at(-2);if(!(a.value>0&&a.value<max))throw Error(`${id}: 범위 밖 ${a.value}`);return{...a,note:b?`직전 ${b.value.toFixed(2)}${unit} (${day(b.date)})`:'FRED'}};
const jobs={
  hy:()=>latest('BAMLH0A0HYM2','%p',50),
  vix:()=>latest('VIXCLS','',200),
  // WALCL, WDTGAL은 백만 달러, RRPONTSYD는 십억 달러. 세 값이 모두 있는 수요일만 쓴다. 결과는 조 달러.
  liq:async()=>{
    const [a,t,r]=await Promise.all(['WALCL','WDTGAL','RRPONTSYD'].map(get)),at=(s,d)=>s.find(x=>x.date===d)?.value;
    const p=a.map(x=>({date:x.date,value:(x.value-at(t,x.date)-1000*at(r,x.date))/1e6})).filter(x=>Number.isFinite(x.value)),c=p.at(-1),b=p.at(-2);
    if(!c||!(c.value>0&&c.value<20))throw Error('순유동성: 같은 날짜 값이 없거나 범위 밖');
    return{date:c.date,value:+c.value.toFixed(6),note:b?`직전 ${b.value.toFixed(3)}조 (${day(b.date)})`:'동일 수요일 FRED 관측값'};
  }
};
let ok=0;
await Promise.all(Object.entries(jobs).map(async([k,f])=>{try{const v=await f();if(!out[k]||v.date>=out[k].date)out[k]=v;ok++;console.log(k,JSON.stringify(v))}catch(e){console.log(`::warning::${k} 갱신 실패, 지난 값 유지 (${e.message})`)}}));
if(!ok)throw Error('모든 지표 조회 실패');
writeFileSync(F,JSON.stringify({hy:out.hy,liq:out.liq,vix:out.vix},null,1)+'\n');
