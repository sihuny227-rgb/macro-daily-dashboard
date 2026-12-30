'use strict';
// 시장 종합 판정 모델. 입력: metrics {id:{value,date}}, hist {id:[[날짜,값],...]}, refs {id:{lo,hi}} (수집 스크립트가 계산한 5년 40%·80% 경계)
// 지표마다 우호 +1 / 중립 0 / 부담 -1 → 5개 분야에서 평균 → 분야 평균의 평균 × 100. +33 이상 우호, -33 이하 부담.
const MODEL=(()=>{
const DAY=864e5,iso=d=>d.length===7?d+'-01':d,ms=d=>Date.parse(iso(d));
const GROUPS=['밸류에이션','금리·정책','신용·유동성','투자 심리','실물·이익'];
const sg=(x,d)=>(x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(d),n2=u=>x=>x.toFixed(2)+u,s2=u=>x=>sg(x,2)+u;
const back=(p,i,days,tol)=>{const t=ms(p[i][0])-days*DAY;for(let j=i;j>=0;j--){const k=ms(p[j][0]);if(k<=t)return t-k<=tol*DAY?j:-1}return -1};
const level=(p,i)=>p[i][1];
const change=days=>(p,i)=>{const j=back(p,i,days,14);return j<0?NaN:p[i][1]-p[j][1]};
const growth=(days,tol)=>(p,i)=>{const j=back(p,i,days,tol);return j<0?NaN:(p[i][1]/p[j][1]-1)*100};
const avg4=(p,i)=>i<3?NaN:(p[i][1]+p[i-1][1]+p[i-2][1]+p[i-3][1])/4;
const growth4=days=>(p,i)=>{const j=back(p,i,days,14);return j<0?NaN:(avg4(p,i)/avg4(p,j)-1)*100};
// good/bad는 우호·부담 경계, max는 판정에 쓸 수 있는 관측값의 최대 나이(일)
// 10년–2년 금리차: 수준이 아니라 최근 3개월에 왜 움직였는지로 판정한다.
// 확대·축소는 0.15%p 이상일 때만 보고, 10년물과 2년물 중 금리차를 더 많이 움직인 쪽을 원인으로 본다.
const MOVE=.15,p2=x=>sg(x,2)+'%p';
function curveCause({value,hist,now,econ}){
 const T=new Map(hist.us2y||[]),both=(hist.us10y||[]).filter(x=>T.has(x[0])).map(x=>[x[0],x[1],T.get(x[0])]),i=both.length-1;
 const inv=value<0,j=i<0||(now-ms(both[i][0]))/DAY>14?-1:back(both,i,91,14);
 if(j<0)return{score:inv?-1:0,cause:inv?'역전 상태':'원인 확인 불가',detail:'10년물·2년물 과거 값이 부족해 역전 여부만 봤습니다'};
 const d10=both[i][1]-both[j][1],d2=both[i][2]-both[j][2],d=d10-d2,nums=`3개월간 금리차 ${p2(d)} (10년물 ${p2(d10)}, 2년물 ${p2(d2)})`;
 const tp=hist.tp||[],k=tp.length-1,l=k<0?-1:back(tp,k,91,14),dtp=l<0?NaN:tp[k][1]-tp[l][1];
 const wasInv=(hist.curve||[]).some(x=>x[1]<0&&now-ms(x[0])<=365*DAY),out=(score,cause,why)=>({score:inv?-1:score,cause:inv?'역전 상태, '+cause:cause,detail:nums+'. '+why});
 if(Math.abs(d)<MOVE-1e-9)return out(0,'큰 변화 없음','변화가 0.15%p보다 작아 한쪽으로 판정하지 않습니다');
 if(d>0&&d10>=-d2){
  if(dtp>=d10/2)return out(-1,'장기금리 상승이 이끈 확대',`기간 프리미엄이 ${p2(dtp)} 올라 물가·재정·채권 수급 부담일 가능성이 있습니다`);
  if(econ==='strong')return out(1,'장기금리 상승이 이끈 확대','기간 프리미엄보다 금리 전망이 올린 몫이 크고 이익·신용 여건이 좋아, 경기 회복에 따른 정상화일 가능성이 있습니다');
  return out(econ==='weak'?-1:0,'장기금리 상승이 이끈 확대',econ==='weak'?'이익이나 신용 여건이 나빠 금리 상승이 부담일 가능성이 있습니다':'회복 때문인지 물가·수급 부담 때문인지 뚜렷하지 않습니다');
 }
 if(d>0){
  if(econ==='weak')return out(-1,'단기금리 하락이 이끈 확대','이익이나 신용 여건이 나빠, 경기 악화를 반영한 움직임일 가능성이 있습니다');
  if(wasInv)return out(-1,'역전 해소 뒤의 확대','최근 1년 안에 역전됐다가 단기금리 하락으로 풀려, 경기 위험 신호일 수 있습니다');
  if(econ==='strong')return out(1,'단기금리 하락이 이끈 확대','이익·신용 여건이 좋아 통화 완화의 효과일 가능성이 있습니다');
  return out(0,'단기금리 하락이 이끈 확대','통화 완화인지 경기 악화인지 뚜렷하지 않습니다');
 }
 if(d2>=-d10)return out(-1,'단기금리 상승이 이끈 축소','긴축 부담이 커지는 쪽입니다');
 return out(econ==='weak'?-1:0,'장기금리 하락이 이끈 축소',econ==='weak'?'이익이나 신용 여건도 나빠 성장 둔화 우려일 가능성이 있습니다':'성장 둔화 우려인지 물가·수급 부담 완화인지 뚜렷하지 않습니다');
}
// 금리차 해석에 쓰는 경기 여건: 하이일드 OAS와 선행 EPS
function economy(items){const v=id=>items.find(i=>i.id===id),hy=v('hy'),c=v('hychg'),e=v('eps');
 if([hy,c,e].some(i=>i?.score===-1))return'weak';return hy?.score===1&&c?.score===1&&e?.score===1?'strong':'mixed'}
const SPECS=[
 {id:'per',g:0,name:'S&P 500 선행 PER',x:level,f:n2('배'),max:14,ref:(r,m)=>Number.isFinite(m.mean)&&m.sd>0?{good:m.mean-m.sd,bad:m.mean+m.sd}:null,rule:'5년 평균 ±1σ'},
 {id:'nasdaq',g:0,name:'Nasdaq 100 선행 PER',x:level,f:n2('배'),max:75,good:22.22,bad:27.32,rule:'5년 평균 ±1σ (2026.12 고정)'},
 {id:'spread',g:0,name:'이익수익률 스프레드',x:level,f:s2('%p'),max:14,good:.97,bad:.30,rule:'5년 60%·20% 경계 (2026.12 고정)'},
 {id:'real2',g:1,name:'2년물 실질금리',x:level,f:n2('%'),max:21,ref:r=>r&&{good:r.lo,bad:r.hi},rule:'5년 40%·80% 경계'},
 {id:'real',g:1,name:'10년물 실질금리',x:level,f:n2('%'),max:14,ref:r=>r&&{good:r.lo,bad:r.hi},rule:'5년 40%·80% 경계'},
 {id:'tp',g:1,name:'10년물 기간 프리미엄',x:level,f:n2('%'),max:21,ref:r=>r&&{good:r.lo,bad:r.hi},rule:'5년 40%·80% 경계'},
 {id:'curve',g:1,name:'10년–2년 금리차',x:level,f:s2('%p'),max:14,good:NaN,bad:0,cause:true,rule:'3개월간 0.15%p 이상 움직인 원인과 경기 여건으로 판정, 역전이면 부담'},
 {id:'hy',g:2,name:'하이일드 OAS',x:level,f:n2('%p'),max:14,good:4,bad:5,rule:'수준 4%p / 5%p'},
 {id:'hychg',src:'hy',g:2,name:'하이일드 OAS 3개월 변화',x:change(91),f:s2('%p'),max:14,good:.25,bad:.75,rule:'+0.25%p / +0.75%p'},
 {id:'liq',g:2,name:'순유동성 3개월 증감',x:growth4(91),f:s2('%'),max:21,good:1,bad:-1,rule:'4주 평균끼리 비교, ±1%'},
 {id:'cnn',g:3,name:'CNN 공포·탐욕',x:level,f:x=>x.toFixed(0),max:14,good:25,bad:75,rule:'25 / 75 (공포를 우호로 봄)'},
 {id:'mm',g:3,name:'MacroMicro 미국 심리',x:level,f:x=>x.toFixed(1),max:14,good:20,bad:80,rule:'20 / 80 (공포를 우호로 봄)'},
 {id:'vix',g:3,name:'VIX',x:level,f:x=>x.toFixed(1),max:14,good:30,bad:13,rule:'30 / 13 (공포를 우호로 봄)'},
 {id:'eps',g:4,name:'S&P 500 선행 EPS 6개월 증감',x:growth(182,35),f:s2('%'),max:14,good:3,bad:0,rule:'+3% / 0%'},
 {id:'gscpi',g:4,name:'공급망 압력 지수',x:level,f:s2('σ'),max:100,good:0,bad:1,rule:'0σ / +1σ'}
];
const LABEL={1:'우호',0:'중립','-1':'부담'};
const scoreOf=(x,b)=>b.good<b.bad?(x<=b.good?1:x>=b.bad?-1:0):(x>=b.good?1:x<=b.bad?-1:0);
function assess({metrics,hist={},refs={},today}){
 const now=ms(today),items=[],skipped=[];
 for(const s of SPECS){
  const src=s.src||s.id,m=metrics[src]||{},skip=why=>skipped.push({id:s.id,name:s.name,why});
  if(!Number.isFinite(m.value)||!m.date){skip('값 없음');continue}
  if((now-ms(m.date))/DAY>s.max){skip('관측값이 오래됨');continue}
  const b=s.ref?s.ref(refs[src],m):{good:s.good,bad:s.bad};if(!b||!Number.isFinite(b.good)&&!s.cause||!Number.isFinite(b.bad)){skip('기준 없음');continue}
  const end=iso(m.date),p=[...(hist[src]||[]).filter(q=>q[0]<end),[end,m.value]],x=s.x(p,p.length-1);if(!Number.isFinite(x)){skip('과거 값 부족');continue}
  // 최근 1년의 28일 변화 폭으로 경계까지의 거리를 잰다
  const xs=p.map((_,i)=>s.x(p,i)),mv=p.map((_,i)=>{const j=back(p,i,28,14);return j<0?NaN:xs[i]-xs[j]}),ok=mv.filter(Number.isFinite),typical=ok.length>=5?Math.sqrt(ok.reduce((a,v)=>a+v*v,0)/ok.length):NaN;
  items.push({id:s.id,src,g:s.g,name:s.name,x,text:s.f(x),f:s.f,rule:s.rule,...b,score:s.cause?0:scoreOf(x,b),cause:s.cause,typical,month:mv.at(-1),date:m.date});
 }
 const cv=items.find(i=>i.cause);if(cv)Object.assign(cv,curveCause({value:cv.x,hist,now,econ:economy(items)}));
 const groups=GROUPS.map((name,g)=>{const l=items.filter(i=>i.g===g);return{name,items:l,avg:l.length?l.reduce((a,i)=>a+i.score,0)/l.length:null}}),live=groups.filter(g=>g.avg!==null);
 const score=live.length>=4?Math.round(live.reduce((a,g)=>a+g.avg,0)/live.length*100):null,verdict=score===null?'판정 보류':score>=33?'우호적':score<=-33?'부담':'중립';
 const tone=a=>a===null?null:a>=1/3-1e-9?1:a<=-1/3+1e-9?-1:0;groups.forEach(g=>g.tone=tone(g.avg));
 const up=groups.filter(g=>g.tone===1).map(g=>g.name).join(', '),down=groups.filter(g=>g.tone===-1).map(g=>g.name).join(', ');
 const headline=score===null?'판정에 필요한 자료가 부족합니다':up&&down?`${up} 쪽은 우호적이지만, ${down} 쪽이 부담입니다`:up?`${up} 쪽이 우호적이고, 뚜렷한 부담은 없습니다`:down?`${down} 쪽이 부담이고, 이를 덜어 줄 분야는 없습니다`:'어느 분야도 한쪽으로 뚜렷하게 기울지 않았습니다';
 return{score,verdict,groups,items,skipped,headline,watch:watch(items)};
}
// 분야마다 판정이 바뀌는 경계에 가장 가까운 지표를 하나씩, 가까운 순서로 4개
function watch(items){
 const c=items.flatMap(i=>{if(!(i.typical>0))return[];
  const opts=i.id==='curve'?(i.x>0&&i.score>=0?[[0,-1]]:[]):i.score===0?[[i.good,1],[i.bad,-1]]:[[i.score===1?i.good:i.bad,0]];
  return opts.map(([b,to])=>({i,b,to,dist:Math.abs(i.x-b)/i.typical}))}).sort((a,b)=>a.dist-b.dist);
 const seen=new Set(),out=[];for(const w of c)if(!seen.has(w.i.g)){seen.add(w.i.g);out.push(w)}
 return out.slice(0,4).map(({i,b,to,dist})=>({id:i.id,dist,text:`${i.name}: 지금 ${i.text}. ${i.f(b)} ${b>i.x?'위로 오르면':'아래로 내려가면'} ${LABEL[i.score]}에서 ${LABEL[to]}으로 바뀝니다`.replace('우호으로','우호로'),note:Number.isFinite(i.month)?`최근 한 달 ${i.month>0?'+':i.month<0?'−':''}${i.f(Math.abs(i.month)).replace(/^[+−]/,'')}`:''}));
}
return{curveCause,assess,SPECS,GROUPS,LABEL,scoreOf};
})();
if(typeof module!=='undefined')module.exports=MODEL;
