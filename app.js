'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
const KEY='macro-daily-v2-';
const KST=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dateLabel=(d)=>d?d.length===7?d.slice(0,4)+'.'+d.slice(5)+' (월)':d.slice(0,10).replaceAll('-','.'):'미확인';
const sign=(x,d=1)=>Number.isFinite(x)?(x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(d):'—';
const pct=(x,d=2)=>Number.isFinite(x)?x.toFixed(d)+'%':'—';
const FRED=id=>'https://fred.stlouisfed.org/series/'+id;
const defs=[
 {id:'per',name:'S&P 500 선행 PER',cat:'밸류에이션',freq:'일간',unit:'배',url:'https://en.macromicro.me/series/20052/sp500-forward-pe-ratio',src:'MacroMicro',raw:'per',item:0,desc:'향후 이익 대비 주가 수준'},
 {id:'spread',name:'선행 이익수익률 스프레드',cat:'밸류에이션',freq:'일간',unit:'%p',url:'https://yardeni.com/charts/us-stock-market/stock-market-valuation/feds-stock-valuation-model',src:'Yardeni',desc:'100 / PER − 미국 10년물 금리'},
 {id:'nasdaq',name:'Nasdaq 100 선행 PER',cat:'밸류에이션',freq:'월간',unit:'배',url:'https://en.macromicro.me/series/23955/nasdaq-100-pe',src:'MacroMicro',manual:true,desc:'기술주·성장주 밸류에이션'},
 {id:'eps',name:'S&P 500 선행 EPS (역산)',cat:'밸류에이션',freq:'주간',unit:'달러',url:'https://yardeni.com/charts/us-stock-market/stock-market-sectors/stock-index-forward-earnings',src:'Yardeni',manual:true,desc:'가격 / Forward PER; 실제 EPS 전망은 원문 참조'},
 {id:'real2',name:'미국 2년물 실질금리',cat:'금리·정책',freq:'주간',unit:'%',url:'https://www.federalreserve.gov/data/yield-curve-tables/feds200805_1.html',src:'Fed GSW',manual:true,desc:'TIPSPY02, 일별 관측·주 1회 갱신'},
 {id:'real',name:'미국 10년물 실질금리',cat:'금리·정책',freq:'일간',unit:'%',url:FRED('DFII10'),src:'FRED',raw:'real',item:1,desc:'TIPS 실질금리'},
 {id:'curve',name:'10년–2년 금리차',cat:'금리·정책',freq:'일간',unit:'%p',url:FRED('T10Y2Y'),src:'FRED',raw:'curve',item:3,desc:'장단기 금리 역전 및 정상화'},
 {id:'tp',name:'미국 10년물 기간 프리미엄',cat:'금리·정책',freq:'일간',unit:'%',url:FRED('THREEFYTP10'),src:'FRED',raw:'tp',item:2,desc:'Kim–Wright 모형 추정치'},
 {id:'us10y',name:'미국 10년물 국채금리',cat:'금리·정책',freq:'일간',unit:'%',url:FRED('DGS10'),src:'FRED',raw:'us10y',desc:'명목 장기 금리'},
 {id:'fedwatch',name:'FedWatch · 다음 FOMC 인하 확률',cat:'금리·정책',freq:'일간',unit:'%',url:'https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool',src:'CME',manual:true,desc:'다음 회의 인하 확률(수동 확인)'},
 {id:'hy',name:'미국 하이일드 OAS',cat:'신용·유동성',freq:'일간',unit:'%p',url:FRED('BAMLH0A0HYM2'),src:'FRED',manual:true,desc:'투기등급 회사채 위험 프리미엄'},
 {id:'liq',name:'미국 순유동성',cat:'신용·유동성',freq:'주간',unit:'조 달러',url:'https://en.macromicro.me/charts/93955/Fed-Net-Liquidity',src:'FRED·계산',manual:true,desc:'WALCL − WDTGAL − ON RRP'},
 {id:'cnn',name:'CNN 공포·탐욕 지수',cat:'투자 심리',freq:'일간',unit:'',url:'https://edition.cnn.com/markets/fear-and-greed',src:'CNN',raw:'cnn',item:4,desc:'미국 증시 투자 심리'},
 {id:'mm',name:'MacroMicro 미국 심리',cat:'투자 심리',freq:'일간',unit:'',url:'https://en.macromicro.me/charts/144294/global-major-countries-mm-fear-and-greed-index',src:'MacroMicro',raw:'mm',item:5,desc:'주요국·미국 투자 심리'},
 {id:'vix',name:'VIX 변동성 지수',cat:'투자 심리',freq:'일간',unit:'',url:FRED('VIXCLS'),src:'Cboe/FRED',manual:true,desc:'S&P 500 내재 변동성'},
 {id:'gscpi',name:'글로벌 공급망 압력 지수',cat:'실물 경기',freq:'월간',unit:'σ',url:'https://www.newyorkfed.org/research/policy/gscpi',src:'NY Fed',manual:true,desc:'공급망 병목의 역사적 표준편차'}
];
const extraSeed={
 real2:{value:3.018599987,date:'2026-12-24',note:'GSW par yield (TIPSPY02)',origin:'초기 확인값'},
 hy:{value:3.51,date:'2026-12-29',note:'직전 3.52%p; 3년 데이터 한도',origin:'초기 확인값'},
 vix:{value:15.55,date:'2026-12-29',note:'Cboe 지수 스냅샷',origin:'초기 확인값'},
 nasdaq:{value:20.15,date:'2026-12',note:'전월 20.09배',origin:'초기 확인값'},
 liq:{value:(6758063-872525-1415)/1e6,date:'2026-12-23',note:'동일 수요일 FRED 관측값',origin:'초기 계산값'},
 eps:{value:7393.40/17.52,date:'2026-12-29',note:'S&P 500 7,393.40 ÷ 선행 PER 17.52; 역산값',origin:'초기 계산값'},
 gscpi:{value:1.079,date:'2026-11',note:'전월 1.242σ (YCharts 재인용 NY Fed)',origin:'초기 확인값'}
};
const extra=Object.assign({},extraSeed,read(KEY+'extra',{}));
let hist={},refs=read(KEY+'refs',{}),loaded=false,assessment=null;
let manual=read(KEY+'manual',{}),base=null,filter='전체',period='일간',metrics=[],syncing=false,toastTimeout;
const checkData=[
 {id:'dons',name:'DONS 뉴스',cat:'뉴스·매크로',freq:'일간',url:'https://donsnews.com/#news',src:'월가 뉴스 요약 · 로그인 필요'},
 {id:'growth',name:'Growth Papa 레이더',cat:'뉴스·매크로',freq:'일간',url:'https://radar.growth-papa.com/#macro',src:'매크로 주요 화면'},
 {id:'curve',name:'10년–2년 금리차'},
 {id:'tp',name:'10년물 기간 프리미엄'},
 {id:'real',name:'10년물 실질금리'},
 {id:'cnn',name:'CNN 공포·탐욕'},
 {id:'mm',name:'주요국 공포·탐욕'},
 {id:'per',name:'S&P 500 선행 PER'},
 {id:'market',name:'관심 주요 시장 지표',cat:'뉴스·매크로',freq:'일간',url:'https://kr.investing.com/portfolio/?portfolioID=ZGcxamc2NmlmMjswbj5lYg%3D%3D',src:'Investing.com · 로그인 필요'},
 ...['real2','hy','spread','vix','nasdaq','fedwatch','gscpi','eps','liq'].map(id=>({id}))
].map(x=>{const d=defs.find(y=>y.id===x.id);return d?{...d,...x,src:d.desc}:x});
const scoreState=x=>x===1?{text:'우호',cl:'good'}:x===-1?{text:'부담',cl:'bad'}:x===0?{text:'중립',cl:'neutral'}:{text:'참고',cl:'unscored'};
const statuses=(m)=>{if(m.score!==undefined&&m.score!==null)return scoreState(m.score);if(!Number.isFinite(m.value))return {text:'미확인',cl:'watch'};return {text:'참고',cl:'unscored'}};
function fmt(m){if(!Number.isFinite(m.value))return '—';const x=m.value;if(m.id==='cnn')return x.toFixed(0);if(['curve','spread'].includes(m.id))return sign(x,2)+m.unit;if(m.id==='liq')return x.toFixed(3)+' 조';if(m.id==='eps')return '$'+x.toFixed(2);if(m.id==='gscpi')return sign(x,2)+'σ';return x.toFixed(2)+(m.unit?m.unit:'')}
function buildMetrics(){if(!base)return;const raw=base.raw;
 metrics=defs.map(d=>{
  let v={};
  if(d.raw){v={...raw[d.raw],origin:'기존 사이트 JSON'};const i=base.items?.[d.item];if(i?.note)v.note=i.note}
  else if(d.id==='spread'){const p=raw.per,u=raw.us10y;v={value:Number.isFinite(p?.value)&&p.value>0&&Number.isFinite(u?.value)?100/p.value-u.value:undefined,date:p?.date&&u?.date?[p.date,u.date].sort()[0]:undefined,note:'PER '+dateLabel(p?.date)+' / 국채 '+dateLabel(u?.date),origin:'역산'}}
  else{v=extra[d.id]||{};if(manual[d.id]&&(!v.date||manual[d.id].date.slice(0,7)>=v.date.slice(0,7)&& (v.date.length===7||manual[d.id].date>=v.date)))v={...manual[d.id],origin:'수동 입력'};}
  return {...d,...v};});
 assessment=MODEL.assess({metrics:Object.fromEntries(metrics.map(m=>[m.id,m])),hist,refs,today:KST()});
 if(loaded)for(const i of assessment.items)if(i.id===i.src){const m=find(i.id);m.score=i.score;if(i.detail)m.note=i.cause+'. '+i.detail.split('. ')[0]}
}
const find=id=>metrics.find(m=>m.id===id)||{};
function stale(m){if(!m.date)return '';const ds=m.date.length===7?m.date+'-01':m.date;const now=new Date(KST()+'T00:00:00Z'),d=new Date(ds+'T00:00:00Z');if(!Number.isFinite(+d))return '';if(m.freq==='월간'){const [y,mo]=m.date.split('-').map(Number),[ny,nm]=KST().split('-').map(Number);return (ny-y)*12+nm-mo>2?'오래된 관측값':''}const age=(now-d)/864e5;return age>(m.freq==='주간'?12:4)?age.toFixed(0)+'일 전':''}
function render(){
 if(!base)return;buildMetrics();
  const A=assessment,ready=loaded&&A.score!==null,s=ready?A.score:0;
 $('reportDate').textContent='판정 기준 '+(A.items.length?dateLabel(A.items.map(i=>fullDay(i.date)).sort().at(-1)):'미확인');
 $('score').textContent=ready?sign(s,0):'—';$('verdict').textContent=loaded?A.verdict:'계산 중';$('verdict').className='verdict '+(s>=33?'good':s<=-33?'bad':'neutral');
 $('gaugeMarker').style.left=((s+100)/2)+'%';$('modelTag').textContent=loaded?A.items.length+'개 항목 · 5개 분야':'5개 분야 모델';
 $('headline').textContent=loaded?A.headline:'판정에 쓸 자료를 불러오는 중입니다.';
 $('briefBody').innerHTML=!loaded?'':'<ul class="group-list">'+A.groups.map(g=>{const st=g.tone===null?{text:'자료 없음',cl:'watch'}:scoreState(g.tone);return '<li><span class="group-name">'+esc(g.name)+'</span><span class="group-track" aria-hidden="true">'+(g.avg===null?'':'<i style="left:'+((g.avg+1)*50)+'%"></i>')+'</span><span class="group-val">'+(g.avg===null?'—':esc(sign(g.avg*100,0)))+'</span><span class="status '+st.cl+'">'+st.text+'</span></li>'}).join('')+'</ul>';
 $('calcBody').innerHTML=!loaded?'':A.groups.filter(g=>g.items.length).map(g=>'<h4>'+esc(g.name)+'</h4><ul class="calc-list">'+g.items.map(i=>{const st=scoreState(i.score);return '<li><span>'+esc(i.name)+' <strong>'+esc(i.text)+'</strong><small>'+(i.detail?esc(i.cause+'. '+i.detail):'우호 '+esc(i.f(i.good))+(i.good<i.bad?' 이하':' 이상')+' · 부담 '+esc(i.f(i.bad))+(i.good<i.bad?' 이상':' 이하'))+'</small></span><span class="status '+st.cl+'">'+st.text+'</span></li>'}).join('')+'</ul>').join('')+(A.skipped.length?'<p>이번 계산에서 뺀 항목: '+esc(A.skipped.map(x=>x.name+' ('+x.why+')').join(', '))+'</p>':'');
 $('fullBody').innerHTML='<p><strong>'+esc(base.verdict)+' '+esc(sign(Number(base.score)||0,0))+' / ±6점 ('+esc(dateLabel(base.date))+')</strong> — '+esc(base.headline)+'</p>'+(Array.isArray(base.body)?base.body:[]).map(x=>'<p>'+esc(x)+'</p>').join('');
 $('watchList').innerHTML=!loaded?'':A.watch.map((w,i)=>'<div class="watch-item"><div class="watch-num">'+(i+1)+'</div><div>'+esc(w.text)+(w.note?'<small>'+esc(w.note)+'</small>':'')+'</div></div>').join('')||'<p>기준에 가까운 지표를 계산할 자료가 부족합니다.</p>';
 $('kpiGrid').innerHTML=['per','real','hy','liq'].map(id=>{const m=find(id),st=statuses(m);return '<article class="card kpi"><div class="kpi-top"><span class="kpi-name">'+esc(m.name)+'</span><span class="status '+st.cl+'">'+st.text+'</span></div><div class="kpi-val">'+esc(fmt(m))+'</div><div class="kpi-foot">'+esc(m.note||m.desc)+'<br>'+esc(dateLabel(m.date))+'</div></article>'}).join('');
 const p=base.raw.per||{};
 $('perCurrent').textContent=Number.isFinite(p.value)?p.value.toFixed(2)+'배':'—';$('perMean').textContent=Number.isFinite(p.mean)?p.mean.toFixed(2)+'배':'—';$('perSd').textContent=Number.isFinite(p.sd)?p.sd.toFixed(2):'—';$('zTag').textContent=Number.isFinite(p.z)?sign(p.z,2)+'σ':'—';
 if(Number.isFinite(p.mean)&&Number.isFinite(p.sd)&&Number.isFinite(p.z)){
  const pos=z=>(Math.max(-2.8,Math.min(2.8,z))+3)/6*100;
  $('perChart').innerHTML='<div class="sigma-track"></div><div class="sigma-mark" style="left:'+pos(p.z)+'%"><strong>'+esc(sign(p.z,2))+'σ</strong></div>'+[-2,-1,0,1,2].map(z=>'<div class="sigma-tick" style="left:'+pos(z)+'%">'+(z===0?'평균':sign(z,0)+'σ')+'<b>'+(p.mean+z*p.sd).toFixed(1)+'</b></div>').join('');
  $('perNote').textContent='MacroMicro 공개 차트 '+(p.n||'—')+'개 표본 기반 기존 모델. 5년 일별 분포가 아닌 표본 시그마입니다.';
 }else{$('perChart').textContent='표본 데이터 없음'}
 const u=base.raw.us10y,sp=find('spread'),ey=100/p.value,bond=u?.value;
 if(Number.isFinite(ey)&&Number.isFinite(bond)){
  const max=Math.max(ey,bond,1)*1.07;
  $('spreadChart').innerHTML='<div class="yield-line"><span>S&P 500 선행 이익수익률</span><strong>'+pct(ey)+'</strong></div><div class="yield-bar"><div class="yield-equity" style="width:'+Math.max(0,ey/max*100)+'%"></div></div><div class="yield-line"><span>미국 10년물 국채금리</span><strong>'+pct(bond)+'</strong></div><div class="yield-bar"><div class="yield-bond" style="width:'+Math.max(0,bond/max*100)+'%"></div></div><div class="spread-result"><span>이익수익률 스프레드</span><strong>'+esc(fmt(sp))+'</strong></div><p class="micro">PER '+esc(dateLabel(p.date))+' · 국채 '+esc(dateLabel(u.date))+'</p>';
 }else{$('spreadChart').innerHTML='<p>필요 데이터 없음</p>'}
 renderTable();
}
const fullDay=d=>d.length===7?d+'-01':d;
const shiftMonths=(d,n)=>{const [y,m,dd]=d.split('-').map(Number),last=new Date(Date.UTC(y,m-n,0)).getUTCDate();return new Date(Date.UTC(y,m-1-n,Math.min(dd,last))).toISOString().slice(0,10)};
// 최근 1년의 점들. 마지막 점은 표의 현재 값과 같게 맞춘다.
function series(m){if(!m.date||!Number.isFinite(m.value))return [];const end=fullDay(m.date),from=shiftMonths(end,12);
 const p=(hist[m.id]||[]).filter(x=>x[0]<end);return [...p.filter(x=>Date.parse(from)-Date.parse(x[0])<=10*864e5),[end,m.value]]}
// n개월 전 값: 목표일 또는 직전 10일 안의 값, 없으면 45일 안에서 가장 가까운 값.
function agoPoint(m,n){if(!m.date)return null;const t=Date.parse(shiftMonths(fullDay(m.date),n)),p=(hist[m.id]||[]).map(x=>[x[0],x[1],Date.parse(x[0])-t]);
 const before=p.filter(x=>x[2]<=0&&x[2]>=-10*864e5).at(-1);if(before)return before;
 return p.filter(x=>Math.abs(x[2])<=45*864e5).sort((a,b)=>Math.abs(a[2])-Math.abs(b[2]))[0]||null}
const histDate=(m,d)=>m.freq==='월간'?d.slice(0,7).replace('-','.'):dateLabel(d);
const agoCell=(m,n)=>{const x=agoPoint(m,n);return '<td class="num past">'+(x?esc(fmt({...m,value:x[1]}))+'<small>'+esc(histDate(m,x[0]))+'</small>':'—')+'</td>'};
const SW=112,SH=32;
function sparkXY(p){const t=p.map(x=>Date.parse(x[0])),v=p.map(x=>x[1]),t0=t[0],t1=t.at(-1),lo=Math.min(...v),hi=Math.max(...v);return p.map((x,i)=>[4+(t[i]-t0)/(t1-t0||1)*(SW-9),hi===lo?SH/2:SH-5-(v[i]-lo)/(hi-lo)*(SH-10)])}
function spark(m){const p=series(m);if(p.length<3)return '<span class="metric-date">—</span>';const xy=sparkXY(p),e=xy.at(-1),s=[...p].sort((a,b)=>a[1]-b[1]),f=x=>fmt({...m,value:x[1]})+' ('+histDate(m,x[0])+')';
 return '<svg class="spark" data-spark="'+esc(m.id)+'" viewBox="0 0 '+SW+' '+SH+'" width="'+SW+'" height="'+SH+'" role="img" aria-label="'+esc(m.name+' 1년 추이. 최저 '+f(s[0])+', 최고 '+f(s.at(-1))+', 현재 '+fmt(m))+'"><polyline points="'+xy.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')+'"/><circle cx="'+e[0].toFixed(1)+'" cy="'+e[1].toFixed(1)+'" r="3.5"/></svg>'}
function sparkHover(e){const g=e.target.closest?.('svg[data-spark]'),tip=$('sparkTip');document.querySelectorAll('.spark circle.at').forEach(c=>c.remove());if(!g){tip.hidden=true;return}
 const m=find(g.dataset.spark),p=series(m),xy=sparkXY(p),b=g.getBoundingClientRect(),x=(e.clientX-b.left)/b.width*SW;let k=0;xy.forEach((q,i)=>{if(Math.abs(q[0]-x)<Math.abs(xy[k][0]-x))k=i});
 const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('class','at');c.setAttribute('r','3.5');c.setAttribute('cx',xy[k][0]);c.setAttribute('cy',xy[k][1]);g.append(c);
 tip.innerHTML='<strong>'+esc(fmt({...m,value:p[k][1]}))+'</strong> '+esc(histDate(m,p[k][0]));tip.hidden=false;
 tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,b.left+xy[k][0]/SW*b.width-tip.offsetWidth/2))+'px';tip.style.top=(b.top-tip.offsetHeight-6)+'px'}
const cats=['전체','금리·정책','밸류에이션','신용·유동성','투자 심리','실물 경기'];
function makeChips(el,choices,onClick,selected){el.innerHTML=choices.map(x=>'<button class="chip'+(x===selected?' active':'')+'" type="button" aria-pressed="'+(x===selected)+'" data-choice="'+esc(x)+'">'+esc(x)+'</button>').join('');el.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>onClick(b.dataset.choice)))}
function renderTable(){
 makeChips($('filterChips'),cats,x=>{filter=x;renderTable()},filter);
 const q=$('search').value.toLowerCase().trim();
 const list=metrics.filter(m=>(filter==='전체'||m.cat===filter)&&(!q||[m.name,m.cat,m.src,m.desc].some(x=>x.toLowerCase().includes(q))));
 $('indicatorRows').innerHTML=list.map(m=>{const st=statuses(m),old=stale(m);return '<tr><td><div class="metric-name">'+esc(m.name)+'<small>'+esc(m.cat)+' · '+esc(m.freq)+'</small></div></td>'+agoCell(m,12)+agoCell(m,6)+'<td class="num"><span class="metric-val">'+esc(fmt(m))+'</span></td><td>'+spark(m)+'</td><td class="metric-date">'+esc(dateLabel(m.date))+(old?'<span class="stale">'+esc(old)+'</span>':'')+'</td><td class="metric-note">'+esc(m.note||m.desc)+(m.origin==='수동 입력'?'<br><span class="micro">수동 입력</span>':'')+'</td><td><span class="status '+st.cl+'">'+st.text+'</span></td><td><a href="'+esc(m.url)+'" class="icon-external" target="_blank" rel="noopener">'+esc(m.src)+'</a></td></tr>'}).join('')||'<tr><td colspan="9" class="metric-note">검색 결과가 없습니다.</td></tr>';
 const verified=metrics.filter(m=>Number.isFinite(m.value)).length;
 $('tableFoot').textContent='전체 '+metrics.length+'개 · 값 확인 '+verified+'개 · '+(metrics.length-verified)+'개 원문 확인 필요. 종합 판정에는 '+(loaded?assessment.items.length:'—')+'개 항목을 씁니다. 하이일드 OAS는 수준과 3개월 변화를 따로 봅니다.';
}
function periodKey(freq){
 const day=KST();if(freq==='일간')return day;if(freq==='월간')return day.slice(0,7);
 const d=new Date(day+'T00:00:00Z'),wd=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-wd);return d.toISOString().slice(0,10)
}
let checked=read(KEY+'checks',{});
function isChecked(t){return checked[t.freq]?.period===periodKey(t.freq)&&checked[t.freq].ids?.includes(t.id)}
function setChecked(t,on){const p=periodKey(t.freq);if(checked[t.freq]?.period!==p)checked[t.freq]={period:p,ids:[]};const ids=new Set(checked[t.freq].ids||[]);if(on)ids.add(t.id);else ids.delete(t.id);checked[t.freq].ids=[...ids];save(KEY+'checks',checked);renderChecks()}
function renderChecks(){
 const daily=checkData.filter(t=>t.freq==='일간'),dailyN=daily.filter(isChecked).length;
 $('sideCount').textContent=dailyN+' / '+daily.length;$('sideBar').style.width=(dailyN/daily.length*100)+'%';
 const list=period==='전체'?checkData:checkData.filter(t=>t.freq===period),n=list.filter(isChecked).length;
 $('taskCount').textContent=n+' / '+list.length;$('taskBar').style.width=(list.length?n/list.length*100:0)+'%';
 makeChips($('periodChips'),['일간','주간','월간','전체'],x=>{period=x;renderChecks()},period);
 const groups=[...new Set(list.map(m=>m.cat))];
 $('checkGroups').innerHTML=groups.map(cat=>'<article class="card check-card"><h3>'+esc(cat)+'</h3>'+list.filter(m=>m.cat===cat).map(m=>'<div class="check-item'+(isChecked(m)?' checked':'')+'"><a data-id="'+esc(m.id)+'" href="'+esc(m.url)+'" target="_blank" rel="noopener"><strong>'+esc(m.name)+'</strong><small>'+esc(m.src)+(period==='전체'?' · '+esc(m.freq):'')+'</small></a><input type="checkbox" data-check="'+esc(m.id)+'" aria-label="'+esc(m.name)+' 확인 완료" '+(isChecked(m)?'checked':'')+'></div>').join('')+'</article>').join('');
 $('checkGroups').querySelectorAll('a[data-id]').forEach(a=>a.addEventListener('click',()=>setChecked(checkData.find(t=>t.id===a.dataset.id),true)));
 $('checkGroups').querySelectorAll('input[data-check]').forEach(b=>b.addEventListener('change',()=>setChecked(checkData.find(t=>t.id===b.dataset.check),b.checked)));
}
function toast(msg){clearTimeout(toastTimeout);$('toast').textContent=msg;$('toast').hidden=false;toastTimeout=setTimeout(()=>$('toast').hidden=true,3200)}
function setAlert(msg){$('alert').hidden=!msg;$('alert').textContent=msg||''}
function validBase(data){return data&&/^\d{4}-\d{2}-\d{2}$/.test(data.date)&&data.raw&&['per','real','tp','curve','cnn','mm','us10y'].every(k=>Number.isFinite(data.raw[k]?.value))&&Array.isArray(data.items)&&typeof data.headline==='string'}
async function fetchText(url,opts={}){const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(8500),...opts});if(!r.ok)throw Error('HTTP '+r.status);return r.text()}
function replaceExtra(id,v){if(!extra[id]?.date||v.date>=extra[id].date){extra[id]={...v,origin:'자동 갱신'};return true}return false}
async function refreshNetwork(full){
 if(syncing)return;syncing=true;$('refresh').disabled=true;$('syncStatus').textContent='데이터 확인 중';$('syncStatus').classList.remove('ok');
 const failed=[],ok=[];
 const jobs=[(async()=>{try{const d=JSON.parse(await fetchText('https://sihuny227-rgb.github.io/daily-indicators/data.json?t='+Date.now()));if(!validBase(d))throw Error('형식 오류');if(!base||d.date>=base.date){base=d;save(KEY+'base',d)}ok.push('기존 브리핑')}catch{failed.push('기존 사이트 지표')}})()];
 jobs.push((async()=>{const names={hy:'하이일드 OAS',liq:'순유동성',vix:'VIX',real2:'2년물 실질금리',gscpi:'공급망 지수',eps:'선행 EPS'};let d={};try{d=JSON.parse(await fetchText('extra.json?t='+Date.now()))||{}}catch{}
  if(d.refs&&typeof d.refs==='object'){refs=d.refs;save(KEY+'refs',refs)}
  for(const [k,name] of Object.entries(names)){const v=d[k];if(Number.isFinite(v?.value)&&/^\d{4}-\d{2}(-\d{2})?$/.test(v.date)){replaceExtra(k,{value:v.value,date:v.date,note:String(v.note??'')});ok.push(name)}else failed.push(name)}
 })());
 jobs.push((async()=>{try{const h=JSON.parse(await fetchText('history.json?t='+Date.now())),n={};for(const [k,p] of Object.entries(h))if(Array.isArray(p))n[k]=p.filter(x=>Array.isArray(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x[0])&&Number.isFinite(x[1]));hist=n;ok.push('과거 값')}catch{failed.push('과거 값')}})());
 await Promise.allSettled(jobs);save(KEY+'extra',extra);loaded=true;render();
 if(failed.length){$('syncStatus').textContent=ok.length?'일부 갱신 완료':'스냅샷 표시 중';setAlert(failed.join(', ')+' 조회 실패 — 마지막 확인값을 유지했습니다. 각 지표의 관측일을 확인하세요.');if(full)toast(ok.length?'일부 데이터가 갱신되었습니다.':'조회 실패: 마지막 확인값을 유지합니다.')}
 else{$('syncStatus').textContent='원본 데이터 연결 완료';$('syncStatus').classList.add('ok');setAlert('');if(full)toast('연결된 데이터 조회를 완료했습니다.')}
 syncing=false;$('refresh').disabled=false;
}
function openEditor(){
 const select=$('editMetric');select.innerHTML=defs.filter(m=>m.manual).map(m=>'<option value="'+m.id+'">'+esc(m.name)+'</option>').join('');
 $('editDate').max=KST();$('editError').textContent='';fillEditor();$('editDialog').showModal();
}
function fillEditor(){
 const id=$('editMetric').value,d=defs.find(x=>x.id===id),m=find(id);$('editUnit').textContent=d?.unit?'('+d.unit+')':'';$('editNumber').value=Number.isFinite(m.value)?m.value:'';$('editDate').value=m.date?.length===10?m.date:KST();$('editNote').value=manual[id]?.note||'';$('editSource').href=d.url;$('clearValue').disabled=!manual[id]
}
$('editMetric').addEventListener('change',fillEditor);$('editValue').addEventListener('click',openEditor);
['closeDialog','cancelDialog'].forEach(id=>$(id).addEventListener('click',()=>$('editDialog').close()));
$('editForm').addEventListener('submit',e=>{e.preventDefault();const id=$('editMetric').value,v=$('editNumber').valueAsNumber,date=$('editDate').value,d=defs.find(x=>x.id===id);
 if(!Number.isFinite(v)||!date||date>KST()||(['fedwatch'].includes(id)&&(v<0||v>100))||(['hy','nasdaq','eps','liq','vix'].includes(id)&&v<0)){$('editError').textContent='값의 범위와 관측일을 확인하세요.';return}
 manual[id]={value:v,date:d.freq==='월간'?date.slice(0,7):date,note:$('editNote').value.trim()||'원문 확인 후 수동 입력'};save(KEY+'manual',manual);render();$('editDialog').close();toast('수동 확인값을 저장했습니다.')});
$('clearValue').addEventListener('click',()=>{delete manual[$('editMetric').value];save(KEY+'manual',manual);render();fillEditor();toast('수동값을 지웠습니다.')});
$('resetChecks').addEventListener('click',()=>{for(const p of period==='전체'?['일간','주간','월간']:[period])checked[p]={period:periodKey(p),ids:[]};save(KEY+'checks',checked);renderChecks();toast('선택한 주기의 체크를 초기화했습니다.')});
$('search').addEventListener('input',renderTable);
$('indicatorRows').addEventListener('pointermove',sparkHover);$('indicatorRows').addEventListener('pointerdown',sparkHover);$('indicatorRows').addEventListener('pointerleave',sparkHover);addEventListener('scroll',()=>{$('sparkTip').hidden=true},{passive:true,capture:true});$('refresh').addEventListener('click',()=>refreshNetwork(true));
const theme=read(KEY+'theme','light');function applyTheme(t){document.documentElement.dataset.theme=t;save(KEY+'theme',t);$('theme').querySelector('span').textContent=t==='dark'?'라이트 모드':'다크 모드';$('theme').setAttribute('aria-label',t==='dark'?'라이트 모드로 전환':'다크 모드로 전환')}
applyTheme(theme);$('theme').addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
const nav=[...document.querySelectorAll('.nav-link')];nav.forEach(l=>l.addEventListener('click',()=>nav.forEach(x=>x.classList.toggle('active',x===l))));
function updateDate(){ $('todayDate').textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',weekday:'short'}).format(new Date());}
$('ruleList').innerHTML=MODEL.SPECS.map(s=>'<li>'+esc(MODEL.GROUPS[s.g]+' · '+s.name)+': '+esc(s.rule)+'</li>').join('');
updateDate();renderChecks();
let lastDay=KST();setInterval(()=>{if(lastDay!==KST()){lastDay=KST();updateDate();renderChecks();render()}},60000);
window.addEventListener('storage',e=>{if(e.key===KEY+'checks'){checked=read(KEY+'checks',{});renderChecks()}});
(async()=>{try{const d=await (await fetch('data.json',{cache:'no-store'})).json();if(!validBase(d))throw Error('invalid');const cache=read(KEY+'base',null);base=validBase(cache)&&cache.date>=d.date?cache:d;render();$('syncStatus').textContent='확인된 스냅샷';await refreshNetwork(false)}catch{const cache=read(KEY+'base',null);if(validBase(cache)){base=cache;render()}setAlert('초기 데이터 로딩 중 문제가 발생했습니다. 새로고침 또는 데이터 갱신을 시도하세요.');$('syncStatus').textContent='확인 필요'}})();
