'use strict';
const $=id=>document.getElementById(id);
const COB='#12399a',INK='#0d2461',LEM='#f7c81e',GLZ='#fafcf7',LEAF='#2c8a57',ORA='#d9540b';
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE=matchMedia('(hover:hover) and (pointer:fine)').matches;
const FONT='"Hoefler Text","Palatino Linotype",Palatino,"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';

/* ---------- words ---------- */
const TX={
ja:{back:'一覧',title:'消えた星の予言',info:'史実とのちがい',info2:'史実とのちがい',close:'とじる',go:'予言する',again:'軌道を直す',restart:'最初から',
 feb:'2/11',jan:'1/1',bn:'2月11日の玉を近づける',bf:'2月11日の玉を遠ざける',an:'1月1日の玉を近づける',af:'1月1日の玉を遠ざける',snd:'音',
 log:'1801年の元日、シチリア島。星をぜんぶタップして、位置を書きとめよう',
 al0:'次の夜。黄色い輪は、きのうの記録。ドラッグして星に重ねよう',
 odd:'輪から外れた星が1つある。それをタップ！',
 al1:'21日目。雲ごしに、もう一度。輪を重ねて、動いた星をタップ',
 al2:'42日目。夕焼けにのまれる前の、最後の1回',
 same:'その星は記録どおり。動いた星は別にある',mis:'まだ輪が星に重なっていない。全体をずらして合わせよう',
 f0:'星が動いた！ 恒星なら、こんなことは起きない',f1:'また動いている。やはり、ただの星ではない',f2:'このあと星は太陽の方向に入り、見えなくなった',
 orb:'2つの玉を糸にそって動かし、望遠鏡の●を中央の星に重ねよう',
 orbh:'オレンジの玉で左右を、青い玉で上下を合わせよう',
 orbk:'（オレンジは←→キー、青は↑↓キー）',
 hit:'41日間の記録と、ぴたり合った。この軌道で予言しよう！',
 fly:'きみの軌道で、星の10か月後を計算中…',sweep:'予言した場所から、望遠鏡で探していく…',
 end0:'いた！',end1:'見つからない…',
 d:['1月1日','1月2日','1月21日','2月11日'],dend:'12月31日',prev:'前の記録',
 tel:'望遠鏡で見た1月21日',whole:'軌道の全体',yr:'1周 {n}年',com:'二度と戻らない軌道',long:'1周 100年以上',sun:'太陽',earth:'地球',jup:'木星',
 here:'予言',real:'本物',
 r3:'予言どおり！',r2:'おしい、見つかった',r1:'見つからなかった',
 s3:'10か月後の空で、予言した場所のすぐそばに星がいた。',s2:'予言から離れていたので、何夜もかけて探し出した。',s1:'予言した場所のまわりに、あの星はいなかった。',
 you:'きみの予言',circ:'円と決めつけた場合',deg:'{n}°',off:'空でのずれ（満月の幅が約0.5°）',
 p:'わずか41日の記録から、きみが出した答えは「{o}」。実際のケレスは、太陽を約4.6年で1周する。',
 q1:'観測の輪がずれていた分も、予言のずれになった。',
 q2:'望遠鏡の●を中央の星にもっと近づけると、予言は当たる。'},
en:{back:'All',title:'The Lost Star',info:'Fact and fiction',info2:'Fact and fiction',close:'Close',go:'Predict',again:'Fix the orbit',restart:'Start over',
 feb:'Feb 11',jan:'Jan 1',bn:'Move the February 11 bead closer',bf:'Move the February 11 bead farther',an:'Move the January 1 bead closer',af:'Move the January 1 bead farther',snd:'Sound',
 log:'New Year’s Day 1801, Sicily. Tap every star to note down where it is',
 al0:'The next night. Drag last night’s notes (yellow rings) onto the stars',
 odd:'One star has slipped out of its ring. Tap it!',
 al1:'Day 21, through cloud. Line up the rings, then tap the star that moved',
 al2:'Day 42. One last look before twilight swallows it',
 same:'That star is where you noted it. Another one has moved',mis:'The rings aren’t on the stars yet. Slide the whole sheet',
 f0:'It moved! Ordinary stars don’t do that',f1:'It has moved again. This is no ordinary star',f2:'After this it slid toward the Sun and was lost from view',
 orb:'Slide the two beads along their threads to bring the dot ● onto the star in the telescope',
 orbh:'The orange bead shifts the dot sideways, the blue one up and down',
 orbk:' (orange: ← → keys, blue: ↑ ↓ keys)',
 hit:'It fits everything you saw. Make your prediction with this orbit!',
 fly:'Following your orbit ten months ahead…',sweep:'Searching outward from the spot you predicted…',
 end0:'There it is!',end1:'Nothing there…',
 d:['January 1','January 2','January 21','February 11'],dend:'December 31',prev:'Earlier notes',
 tel:'Telescope, January 21',whole:'The whole orbit',yr:'{n} years per lap',com:'Never comes back',long:'Over 100 years per lap',sun:'Sun',earth:'Earth',jup:'Jupiter',
 here:'Predicted',real:'Actual',
 r3:'Right where you said!',r2:'Close: found in the end',r1:'Not found',
 s3:'Ten months later, the star was waiting right beside your predicted spot.',s2:'It was some way off, so finding it took many nights of searching.',s1:'The star was nowhere near the place you predicted.',
 you:'Your prediction',circ:'Assuming a circle',deg:'{n}°',off:'Miss on the sky (a full Moon is about 0.5° wide)',
 p:'From just 41 days of motion, your answer was “{o}”. The real Ceres circles the Sun in about 4.6 years.',
 q1:'Rings left out of line while observing added to the miss.',
 q2:'Bring the dot closer to the star in the telescope and the prediction will land.'}};
const ABOUT={
ja:`<h2>この日に起きたこと</h2><p>1801年1月1日、シチリア島パレルモの天文台で、ジュゼッペ・ピアッツィが見慣れない天体を見つけました。のちにケレスと呼ばれる、最初に見つかった小惑星です（現在は準惑星にも分類されます）。</p>
<p>次の夜、位置が記録と合わず、ピアッツィはまず自分の書き間違いを疑いました。4日の観測で、動いていると確信します。観測は2月11日まで続きましたが、その後ケレスは太陽に近づいて見えなくなりました。</p>
<p>当時24歳のガウスは、軌道を円と決めつけず、少ない観測から軌道を求める方法を編み出しました。初めに使った観測は、1月1日、21日、2月11日の3つです。予言した場所のすぐ近くで、同じ年の12月7日にツァッハが、31日にはオルバースもケレスを見つけました。</p>
<h2>史実とのちがい</h2><ul>
<li>望遠鏡の中の星の並びは創作です。一晩で動く幅も、実際よりずっと大きくしています。</li>
<li>ピアッツィは記録の紙を空に重ねたのではなく、星の位置を数値で測って比べました。</li>
<li>観測は、資料により19回から24回とされます。遊びでは4夜だけにしました。</li>
<li>2つの距離を玉で動かす操作は、ガウスの考え方をもとにした創作です。本人は長い手計算で求めました。</li>
<li>軌道と空の位置は、ケレスに近い軌道を使ってその場で計算しています。ほかの惑星の引力は省いた近似です。</li>
<li>「円と決めつけた場合」のずれは、このアプリの計算による値で、当時の誰かの予報ではありません。</li>
<li>再発見の日は、遊びでは12月31日だけにしています。成績の区切りと「何夜も探した」は創作です。</li></ul>`,
en:`<h2>What happened on this day</h2><p>On January 1, 1801, at the observatory in Palermo, Sicily, Giuseppe Piazzi came across an unfamiliar object. It was Ceres, the first asteroid ever found, now also classed as a dwarf planet.</p>
<p>The next night its position didn’t match his notes, and at first he suspected his own mistake. By January 4 he was sure it was moving. He followed it until February 11, after which Ceres drew too close to the Sun to be seen.</p>
<p>Carl Friedrich Gauss, aged 24, worked out how to find an orbit from very few observations without assuming it was a circle. He began with just three: January 1, January 21 and February 11. Close to where he predicted, von Zach found Ceres on December 7 that year, and Olbers found it on December 31.</p>
<h2>Fact and fiction</h2><ul>
<li>The star patterns in the telescope are invented, and the nightly motion is greatly exaggerated.</li>
<li>Piazzi didn’t lay a sheet over the sky. He measured star positions as numbers and compared them.</li>
<li>Sources put the number of observations between 19 and 24. The game uses four nights.</li>
<li>Sliding beads to set two distances is our invention, based on Gauss’s idea. He did it through long calculation by hand.</li>
<li>Orbits and sky positions are calculated live from an orbit close to that of Ceres, leaving out the pull of other planets.</li>
<li>The “assuming a circle” figure comes from this app’s own calculation, not from any forecast made at the time.</li>
<li>The game uses only December 31 for the rediscovery. The rating limits and the “many nights of searching” are invented.</li></ul>`};
let L=(navigator.language||'en').toLowerCase().startsWith('ja')?'ja':'en';
const t=k=>TX[L][k];

/* ---------- orbital mechanics (AU, days) ---------- */
const D=Math.PI/180,K=0.01720209895;
const EL={a:2.767,e:.0825,i:10.616*D,O:81.01*D,w:65.45*D,M0:-68.85*D};
function kep(M,e){let E=M;for(let i=0;i<20;i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));return E}
function ceres(T){const E=kep(EL.M0+K/Math.pow(EL.a,1.5)*T,EL.e),x=EL.a*(Math.cos(E)-EL.e),y=EL.a*Math.sqrt(1-EL.e**2)*Math.sin(E),
 c=Math.cos,s=Math.sin,u=x*c(EL.w)-y*s(EL.w),v=x*s(EL.w)+y*c(EL.w);
 return[u*c(EL.O)-v*c(EL.i)*s(EL.O),u*s(EL.O)+v*c(EL.i)*c(EL.O),v*s(EL.i)]}
function earth(T){const e=.0168,E=kep((-.5+T*.9856)*D,e),l=99.5*D,x=Math.cos(E)-e,y=Math.sqrt(1-e*e)*Math.sin(E);
 return[x*Math.cos(l)-y*Math.sin(l),x*Math.sin(l)+y*Math.cos(l),0]}
const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.sqrt(dot(a,a)),mul=(a,k)=>a.map(x=>x*k),unit=a=>mul(a,1/len(a)),
 cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function C(z){return z>1e-6?(1-Math.cos(Math.sqrt(z)))/z:z<-1e-6?(Math.cosh(Math.sqrt(-z))-1)/-z:.5-z/24}
function S(z){if(z>1e-6){const s=Math.sqrt(z);return(s-Math.sin(s))/s**3}if(z<-1e-6){const s=Math.sqrt(-z);return(Math.sinh(s)-s)/s**3}return 1/6-z/120}
// velocity at r1 for the orbit that goes r1 -> r2 in T days
function lambert(r1,r2,T){const a=len(r1),b=len(r2),A=Math.sqrt(a*b*(1+dot(r1,r2)/a/b));let lo=-60,hi=39;
 const Y=z=>a+b+A*(z*S(z)-1)/Math.sqrt(C(z));
 for(let i=0;i<60;i++){const z=(lo+hi)/2,y=Y(z);let f=-1;if(y>=0){const x=Math.sqrt(y/C(z));f=(x**3*S(z)+A*Math.sqrt(y))/K-T}f>0?hi=z:lo=z}
 const y=Y((lo+hi)/2);return mul(add(r2,r1,-(1-y/a)),K/(A*Math.sqrt(y)))}
function prop(r,v,T){const r0=len(r),vr=dot(r,v)/r0,al=2/r0-dot(v,v)/K/K;let lo=0,hi=60;
 for(let i=0;i<60;i++){const x=(lo+hi)/2,z=al*x*x;r0*vr/K*x*x*C(z)+(1-al*r0)*x**3*S(z)+r0*x-K*T>0?hi=x:lo=x}
 const x=(lo+hi)/2,z=al*x*x;return add(mul(r,1-x*x/r0*C(z)),v,T-x**3*S(z)/K)}
const wrap=d=>d-360*Math.round(d/360);
const sky=(r,T)=>{const u=unit(add(r,earth(T),-1));return[Math.atan2(u[1],u[0])/D,Math.asin(u[2])/D]};
const TM=20,T3=41,TE=364,E0=earth(0),E3=earth(T3);
const U0=unit(add(ceres(0),E0,-1)),U3=unit(add(ceres(T3),E3,-1)),OM=sky(ceres(TM),TM),OE=sky(ceres(TE),TE);
function solve(p,q,nx=0,ny=0){const r=add(E0,U0,p),r3=add(E3,U3,q),v=lambert(r,r3,T3),m=sky(prop(r,v,TM),TM),f=sky(prop(r,v,TE),TE),al=2/len(r)-dot(v,v)/K/K;
 const h=cross(r,v),ev=add(mul(cross(v,h),1/K/K),unit(r),-1),e=len(ev),P=e>1e-6?mul(ev,1/e):unit(r),Q=unit(cross(h,P));
 const ex=wrap(f[0]-OE[0])*Math.cos(OE[1]*D),ey=f[1]-OE[1];
 return{r,r3,v,al,e,P,Q,p:dot(h,h)/K/K,dx:(m[0]-OM[0])*60-nx,dy:(m[1]-OM[1])*60-ny,ex,ey,err:Math.hypot(ex,ey),yrs:al>0?Math.pow(1/al,1.5):Infinity}}
// best orbit when both distances from the Sun are forced to be equal
const CIRC=(()=>{let b=null;for(let R=2.3;R<3.2;R+=.005){const f=(e,u)=>{const k=dot(e,u);return-k+Math.sqrt(k*k-dot(e,e)+R*R)};const s=solve(f(E0,U0),f(E3,U3)),n=Math.hypot(s.dx,s.dy);if(!b||n<b.n)b={n,err:s.err}}return b.err})();

/* ---------- star fields: [x,y,size]; m = index of the mover, to = its new place ---------- */
const NIGHT=[
 {s:[[-.55,-.36,3.4],[-.16,-.64,2.4],[.36,-.52,2.9],[.66,.06,2.5],[.12,-.12,2.7],[-.42,.24,2.6],[.14,.5,3.6]],m:4,to:[.27,-.2],off:[-.3,.24]},
 {s:[[-.62,-.3,2.4],[-.3,-.6,3.3],[.14,-.7,2.1],[.5,-.42,2.7],[.7,.02,2],[.32,.02,2.5],[-.14,-.2,2.1],[-.5,.14,2.8],[-.2,.44,2.4],[.2,.62,2],[.55,.42,3.1]],m:8,to:[-.07,.36],off:[.3,.2]},
 {s:[[-.7,-.1,2.7],[-.46,-.5,2.1],[-.08,-.74,2.6],[.28,-.48,2],[.62,-.44,3],[.7,.1,2.1],[.36,.2,2.6],[.02,-.14,2.2],[-.36,-.12,2],[-.52,.32,3.2],[-.12,.3,2.1],[.12,.66,2.7],[.5,.56,2.1]],m:10,to:[.01,.4],off:[-.26,-.3]}];

/* ---------- state ---------- */
const G=window.__game={done:false,won:false,phase:'log',night:0,off:0,logged:0,miss:99,err:0};
let N,logged,ox,oy,sel,nights,noise,lock=0,msg='log',A=1.52,B=2.8,sol,trail=[],inRing=false,orbT=0,flash=[],phaseT=0,time=0,res=null,aligned=false,fade=1,evT=0;
function setMsg(k){if(msg!==k){msg=k;caption()}}
function caption(){let s=t(msg);if(FINE&&(msg==='orb'||msg==='orbh'))s+=t('orbk');$('cap').textContent=s}
function start(){G.done=G.won=false;G.logged=0;logged=new Set;nights=[];noise=[0,0];$('res').hidden=true;$('ctl').hidden=true;A=1.52;B=2.8;trail=[];setPhase('log');N=0;G.night=0;sel=-1;msg='';setMsg('log');fade=0;fit()}
function setPhase(p){G.phase=p;phaseT=0}
function beginNight(i){N=i;G.night=i;setPhase('align');const n=NIGHT[i];ox=n.off[0];oy=n.off[1];sel=-1;aligned=false;wrong=0;fade=0;setMsg('al'+i);upd()}
let wrong=0,view=null;
// measured in pixels of a phone-sized telescope, so big screens are no stricter
function upd(){G.off=Math.hypot(ox,oy)*Math.min(V.R,180)}
function pickStar(i){const n=NIGHT[N];
 if(G.phase==='log'){if(logged.has(i))return;logged.add(i);G.logged=logged.size;scratch();pluck(5+logged.size);flash.push([n.s[i][0],n.s[i][1],0]);
  if(logged.size===n.s.length){lock=.9;later(()=>beginNight(0),.9)}return}
 upd();
 if(G.off>26){wrong++;setMsg('mis');thud();return}
 if(i!==n.m){wrong++;setMsg('same');thud();return}
 const over=Math.max(0,G.off-7)/19*.55+Math.min(wrong*.06,.2),a=Math.atan2(oy,ox)||0;nights.push([Math.cos(a)*over,Math.sin(a)*over]);
 flash.push([n.to[0],n.to[1],0]);chord([12,16,19]);setPhase('found');setMsg('f'+N);
 later(()=>{if(N<2)beginNight(N+1);else beginOrbit()},RM?1.8:2.3)}
let jobs=[];function later(f,s){jobs.push([time+s,f])}
function beginOrbit(){noise=[0,1].map(k=>nights.reduce((s,n)=>s+n[k],0)/Math.max(1,nights.length)*2);setPhase('orbit');orbT=0;inRing=false;$('ctl').hidden=false;$('res').hidden=true;G.done=G.won=false;fade=0;msg='';setMsg('orb');trail=[];fit();calc()}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const RING=.36;
function calc(mid){A=clamp(A,1.1,2.9);B=clamp(B,1.5,3.3);sol=solve(A,B,noise[0],noise[1]);const n=Math.hypot(sol.dx,sol.dy);G.miss=n;G.a=A;G.b=B;G.dx=sol.dx;G.dy=sol.dy;
 if(mid)return;trail.push([sol.dx,sol.dy]);if(trail.length>26)trail.shift();
 const r=n<RING;if(r!==inRing){inRing=r;$('go').classList.toggle('hot',r);if(r){chord([7,12,16]);setMsg('hit')}else setMsg('orbh')}}
// moves in small steps so that fast and slow drags of the same length end at the same place
function moveBead(w,d){const o=w==='a'?A:B,k=Math.max(1,Math.ceil(Math.abs(d)/.004));for(let i=0;i<k;i++){const f=G.miss<3?.4:1;if(w==='a')A+=d/k*f;else B+=d/k*f;calc(i<k-1)}const n=w==='a'?A:B;if(Math.floor(o*14)!==Math.floor(n*14))pluck(Math.round(24-n*7),.05)}
function predict(){if(G.phase!=='orbit')return;$('ctl').hidden=true;setPhase('fly');setMsg('fly');res=sol;view=null;fit();chord([0,7])}
function finish(){setPhase('end');const e=res.err,g=e<=4.2?3:e<=14?2:1;G.err=e;G.won=g===3;setMsg(g>1?'end0':'end1');res.g=g;if(g===3)chord([12,16,19,24]);else if(g===2)chord([9,12,16]);else thud();later(()=>{showRes();G.done=true},RM?.4:1)}
function orbName(){return sol.al<=0?t('com'):sol.yrs>100?t('long'):t('yr').replace('{n}',sol.yrs.toFixed(1))}
function showRes(){const g=res.g;$('rt').textContent=t('r'+g);$('rs').textContent=t('s'+g);
 const f=x=>x>=99?'99°+':t('deg').replace('{n}',x.toFixed(1)),w=x=>Math.min(100,Math.max(2,x/20*100));
 $('bars').innerHTML=`<p>${t('off')}</p><div class="bar you"><span>${t('you')}</span><i style="width:${w(res.err)}%"></i><b>${f(res.err)}</b></div><div class="bar"><span>${t('circ')}</span><i style="width:${w(CIRC)}%"></i><b>${f(CIRC)}</b></div>`;
 $('rp').textContent=t('p').replace('{o}',orbName())+(g<3?(L==='en'?' ':'')+t(G.miss<RING?'q1':'q2'):'');
 // a good orbit spoiled by poor observations can only be improved by observing again
 const redo=g<3&&G.miss>=RING;$('again').hidden=!redo;$('restart').classList.toggle('main',!redo);$('res').hidden=false}

/* ---------- layout ---------- */
const cv=$('c'),x=cv.getContext('2d');let W=0,H=0;const V={R:100,cx:0,cy:0};let tile;
function fit(){const b=$('stage').getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);W=b.width;H=b.height;cv.width=W*d;cv.height=H*d;x.setTransform(d,0,0,d,0,0);
 V.R=Math.min(W*.46,H*.44,330);V.cx=W/2;V.cy=H/2+(H>W*1.25?6:0);
 const wide=W>H*1.15,m=12;
 if(wide){const rw=Math.min(W*.36,H*.9);V.plan=[m,m,W-rw-m*3,H-m*2];const h=(H-m*3)*.6;V.eye=[W-rw-m,m,rw,h];V.mini=[W-rw-m,m*2+h,rw,H-m*3-h]}
 else{const eh=clamp(H*.36,150,250);V.plan=[m,m,W-m*2,H-eh-m*3];const ew=(W-m*3)*.57;V.eye=[m,H-eh-m,ew,eh];V.mini=[m*2+ew,H-eh-m,W-m*3-ew,eh]}
 tile=mkTile(d);upd()}
function mkTile(d){const s=64,c=document.createElement('canvas');c.width=c.height=s*d;const g=c.getContext('2d');g.scale(d,d);g.fillStyle=GLZ;g.fillRect(0,0,s,s);
 g.fillStyle=COB;for(const[a,b]of[[0,0],[s,0],[0,s],[s,s]]){g.beginPath();g.arc(a,b,22,0,7);g.fill()}
 g.fillStyle=LEM;for(const[a,b]of[[0,0],[s,0],[0,s],[s,s]]){g.beginPath();g.arc(a,b,10,0,7);g.fill()}
 g.translate(s/2,s/2);for(let i=0;i<4;i++){g.rotate(Math.PI/2);g.fillStyle=i%2?COB:LEAF;g.beginPath();g.moveTo(0,-4);g.quadraticCurveTo(11,-15,0,-28);g.quadraticCurveTo(-11,-15,0,-4);g.fill()}
 g.fillStyle=ORA;g.beginPath();g.arc(0,0,5,0,7);g.fill();g.setTransform(d,0,0,d,0,0);g.strokeStyle='#0d246133';g.strokeRect(.5,.5,s-1,s-1);
 const p=x.createPattern(c,'repeat');p.setTransform(new DOMMatrix().scale(1/d));return p}
function text(s,X,Y,size,col,al='center',w='700'){x.font=`${w} ${size}px ${FONT}`;x.fillStyle=col;x.textAlign=al;x.textBaseline='middle';x.fillText(s,X,Y)}
function halo(s,X,Y,size,col,bg,al){x.font=`700 ${size}px ${FONT}`;x.textAlign=al||'center';x.textBaseline='middle';x.lineWidth=5;x.lineJoin='round';x.strokeStyle=bg;x.strokeText(s,X,Y);x.fillStyle=col;x.fillText(s,X,Y)}
function plaque(s,X,Y){x.font=`700 20px ${FONT}`;const w=x.measureText(s).width+30;x.fillStyle=GLZ;x.fillRect(X-w/2,Y-19,w,38);x.strokeStyle=COB;x.lineWidth=3;x.strokeRect(X-w/2,Y-19,w,38);x.strokeStyle=LEM;x.lineWidth=2;x.strokeRect(X-w/2+4,Y-15,w-8,30);text(s,X,Y+1,20,INK)}
function panel(r){x.fillStyle=GLZ;x.fillRect(...r);x.strokeStyle=COB;x.lineWidth=3;x.strokeRect(...r)}
function circ(X,Y,r){x.beginPath();x.arc(X,Y,Math.max(0,r),0,7)}
function star(X,Y,r,col='#fffbe6',a=1){x.globalAlpha=a*.22;x.fillStyle=col;circ(X,Y,r*2.6);x.fill();x.globalAlpha=a;circ(X,Y,r);x.fill();x.globalAlpha=1}
function lens(cx,cy,R,sky1,sky2){circ(cx,cy,R+11);x.fillStyle='#8a5b12';x.fill();circ(cx,cy,R+8);x.fillStyle='#d9a63a';x.fill();circ(cx,cy,R+3);x.fillStyle='#5c3b0a';x.fill();
 const g=x.createLinearGradient(0,cy-R,0,cy+R);g.addColorStop(0,sky1);g.addColorStop(1,sky2);circ(cx,cy,R);x.fillStyle=g;x.fill()}

/* ---------- drawing ---------- */
function drawSky(){const{cx,cy,R}=V,n=NIGHT[N],late=N===2;lens(cx,cy,R,'#0a1a4a',late?'#a8492f':'#152c6e');
 x.save();circ(cx,cy,R);x.clip();x.strokeStyle='#ffffff20';x.lineWidth=1;for(const k of[-.66,-.33,0,.33,.66]){x.beginPath();x.moveTo(cx+k*R,cy-R);x.lineTo(cx+k*R,cy+R);x.stroke()}x.beginPath();x.moveTo(cx-R,cy);x.lineTo(cx+R,cy);x.stroke();
 const al=G.phase!=='log',a=fade;
 n.s.forEach((s,i)=>{const p=al&&i===n.m?n.to:s,tw=RM?1:.88+.12*Math.sin(time*3+i*2);star(cx+p[0]*R,cy+p[1]*R,(s[2]+.6)*(R>240?1.6:1.3),'#fffbe6',a*tw);
  if(G.phase==='log'&&!logged.has(i)){x.globalAlpha=.35+.3*(RM?.5:Math.sin(time*4+i));x.strokeStyle='#fff';x.lineWidth=1.5;x.setLineDash([3,5]);circ(cx+p[0]*R,cy+p[1]*R,17);x.stroke();x.setLineDash([]);x.globalAlpha=1}
  if(sel===i){x.strokeStyle='#fff';x.lineWidth=2;x.strokeRect(cx+p[0]*R-19,cy+p[1]*R-19,38,38)}});
 if(N===1)for(let k=0;k<4;k++){const q=((k*.31+(RM?0:time*.035))%1.3)-.15,X=cx-R*1.3+q*R*2.6,Y=cy+(k%2?.35:-.3)*R+k*9,g=x.createRadialGradient(X,Y,0,X,Y,R*.42);g.addColorStop(0,'#5d6c9ccc');g.addColorStop(1,'#5d6c9c00');x.fillStyle=g;x.fillRect(X-R,Y-R,R*2,R*2)}
 // the sheet of notes
 const sx=al?cx+ox*R:cx,sy=al?cy+oy*R:cy;
 if(al&&G.phase==='align'){x.fillStyle='#f7c81e14';x.strokeStyle='#f7c81e88';x.lineWidth=1.5;x.beginPath();x.rect(sx-R*.8,sy-R*.84,R*1.6,R*1.68);x.fill();x.stroke()}
 n.s.forEach((s,i)=>{if(!al&&!logged.has(i))return;const X=sx+s[0]*R,Y=sy+s[1]*R;const real=al&&i===n.m?n.to:s,hit=al&&Math.hypot(X-cx-real[0]*R,Y-cy-real[1]*R)<9*Math.max(1,R/180);
  x.strokeStyle=LEM;x.lineWidth=hit?3.5:2;circ(X,Y,12*Math.max(1,R/180));x.stroke();if(hit){x.fillStyle='#f7c81e44';x.fill()}});
 if(G.phase==='found'){const p=n.s[n.m],q=n.to;x.strokeStyle='#ff9a4d';x.lineWidth=3;x.setLineDash([5,4]);x.beginPath();x.moveTo(cx+p[0]*R,cy+p[1]*R);x.lineTo(cx+q[0]*R,cy+q[1]*R);x.stroke();x.setLineDash([]);circ(cx+q[0]*R,cy+q[1]*R,16+(RM?0:3*Math.sin(time*7)));x.stroke()}
 flash=flash.filter(f=>(f[2]+=dt*1.8)<1);for(const f of flash){x.strokeStyle='#fff';x.globalAlpha=1-f[2];x.lineWidth=3;circ(cx+f[0]*R,cy+f[1]*R,12+f[2]*40);x.stroke();x.globalAlpha=1}
 x.restore();
 plaque(t('d')[G.phase==='log'?0:N+1],cx,Math.max(24,cy-R-26))}
// plan view: rotated so the two sight lines point up
const RO=(90-55)*D,rx=(p)=>[p[0]*Math.cos(RO)-p[1]*Math.sin(RO),p[0]*Math.sin(RO)+p[1]*Math.cos(RO)];
function orbitPath(o,m,cap){x.beginPath();let pen=false;for(let i=0;i<=180;i++){const f=-Math.PI+i/180*2*Math.PI,q=1+o.e*Math.cos(f),r=o.p/q;if(q<=.02||r>cap){pen=false;continue}const P=m(add(mul(o.P,r*Math.cos(f)),o.Q,r*Math.sin(f)));pen?x.lineTo(...P):x.moveTo(...P);pen=true}x.stroke()}
function bead(P,col,lab,side){x.fillStyle='#0d246130';circ(P[0]+2,P[1]+3,12);x.fill();x.fillStyle=col;circ(...P,12);x.fill();x.strokeStyle='#fff';x.lineWidth=2.5;circ(...P,8);x.stroke();halo(lab,P[0]+side*20,P[1],15,col,GLZ,side<0?'right':'left')}
function sunAt(P,r){x.fillStyle=LEM;for(let i=0;i<12;i++){x.save();x.translate(...P);x.rotate(i*Math.PI/6);x.beginPath();x.moveTo(-r*.3,r);x.lineTo(0,r*1.75);x.lineTo(r*.3,r);x.fill();x.restore()}circ(...P,r);x.fill();x.strokeStyle=ORA;x.lineWidth=2;x.stroke()}
function planMap(){const[X,Y,w,h]=V.plan,s=(h-66)/3.72,ox=X+w/2+s*.5,oy=Y+h-30;return{s,f:p=>{const q=rx(p);return[ox+q[0]*s,oy-q[1]*s]}}}
function drawPlan(){const{s,f}=planMap(),r=V.plan;panel(r);x.save();x.beginPath();x.rect(r[0]+2,r[1]+2,r[2]-4,r[3]-4);x.clip();
 const S0=f([0,0,0]);x.strokeStyle='#12399a22';x.lineWidth=1;for(let k=1;k<=4;k+=.5){circ(...S0,k*s);x.stroke()}
 x.strokeStyle=LEAF;x.lineWidth=2;circ(...S0,s);x.stroke();
 for(const[e,u,c,l]of[[E0,U0,COB,2.9],[E3,U3,ORA,3.3]]){x.strokeStyle=c;x.lineWidth=2;x.beginPath();x.moveTo(...f(e));x.lineTo(...f(add(e,u,l+.1)));x.stroke()}
 x.strokeStyle=inRing?LEAF:INK;x.lineWidth=inRing?5:3;orbitPath(sol,f,14);
 sunAt(S0,11);halo(t('sun'),S0[0]+24,S0[1],14,INK,GLZ,'left');
 for(const e of[E0,E3]){x.fillStyle=LEAF;circ(...f(e),7);x.fill()}
 const e3=f(E3);halo(t('earth'),e3[0]-12,e3[1]+3,14,LEAF,GLZ,'right');
 const m=f(prop(sol.r,sol.v,TM));x.fillStyle=INK;circ(...m,5);x.fill();
 bead(f(sol.r3),ORA,t('feb'),-1);bead(f(sol.r),COB,t('jan'),1);x.restore()}
function drawEye(){const[X,Y,w,h]=V.eye;panel(V.eye);const R=Math.min(w/2-15,(h-30)/2-13),cx=X+w/2,cy=Y+h/2+12;text(t('tel'),cx,Y+15,w>260?16:13,INK);
 lens(cx,cy,R,'#0a1a4a','#152c6e');x.save();circ(cx,cy,R);x.clip();const k=R*.92/Math.asinh(40/.36),m=(a,b)=>{const n=Math.hypot(a,b)||1e-9,q=k*Math.asinh(n/.36)/n;return[cx-a*q,cy-b*q]};
 x.strokeStyle='#ffffff2a';x.lineWidth=1;x.beginPath();x.moveTo(cx-R,cy);x.lineTo(cx+R,cy);x.moveTo(cx,cy-R);x.lineTo(cx,cy+R);x.stroke();
 x.strokeStyle=LEM;x.lineWidth=2.5;circ(cx,cy,k*Math.asinh(1));if(inRing){x.fillStyle='#f7c81e66';x.fill()}x.stroke();star(cx,cy,4);
 trail.forEach((p,i)=>{x.globalAlpha=i/trail.length*.45;x.fillStyle='#ff9a4d';circ(...m(...p),2.2);x.fill()});x.globalAlpha=1;
 const P=m(sol.dx,sol.dy);x.strokeStyle='#ff9a4d77';x.lineWidth=1.5;x.setLineDash([3,4]);x.beginPath();x.moveTo(cx,cy);x.lineTo(...P);x.stroke();x.setLineDash([]);x.fillStyle='#ff7a1f';circ(...P,7);x.fill();x.strokeStyle='#fff';x.lineWidth=2;x.stroke();x.restore()}
function drawWhole(r,T){panel(r);const[X,Y,w,h]=r,big=T!==undefined,top=big?0:28,bot=big?0:26,s=Math.min(w,h-top-bot)/2/(big?6:5.7),cx=X+w/2,cy=Y+top+(h-top-bot)/2,f=p=>{const q=rx(p);return[cx+q[0]*s,cy-q[1]*s]};
 x.save();x.beginPath();x.rect(X+2,Y+2,w-4,h-4);x.clip();x.lineWidth=1.5;x.strokeStyle='#12399a55';circ(cx,cy,5.2*s);x.stroke();x.strokeStyle=LEAF;circ(cx,cy,s);x.stroke();
 x.strokeStyle=ORA;x.lineWidth=big?4:2.5;orbitPath(sol,f,14);sunAt([cx,cy],big?9:4);
 if(big){const c=f(earth(T)),p=f(prop(sol.r,sol.v,T));x.strokeStyle='#0d246155';x.lineWidth=1.5;x.setLineDash([4,5]);x.beginPath();x.moveTo(...c);x.lineTo(...p);x.stroke();x.setLineDash([]);x.fillStyle=LEAF;circ(...c,7);x.fill();x.fillStyle=ORA;circ(...p,10);x.fill();x.strokeStyle='#fff';x.lineWidth=2;circ(...p,6);x.stroke();
  halo(t('earth'),c[0],c[1]+18,14,LEAF,GLZ);halo(t('jup'),cx,cy+5.2*s-16,14,COB,GLZ)}
 x.restore();if(!big){text(t('whole'),cx,Y+15,w>260?16:13,INK);let z=w>260?18:15;const o=orbName();x.font=`700 ${z}px ${FONT}`;while(x.measureText(o).width>w-10&&z>10)x.font=`700 ${--z}px ${FONT}`;text(o,cx,Y+h-15,z,ORA)}}
function drawSweep(){const m=12,hh=H-(G.done?0:0);x.fillStyle='#0a1a4a';x.fillRect(m,m,W-m*2,hh-m*2);x.strokeStyle='#d9a63a';x.lineWidth=5;x.strokeRect(m,m,W-m*2,hh-m*2);
 x.save();x.beginPath();x.rect(m+3,m+3,W-m*2-6,hh-m*2-6);x.clip();const land=W>H,top=land?H*.36:Math.min(H*.3,W*.5),cx=W/2;
 // once the result card is up, slide the view into the part of the sky still visible
 const want=$('res').hidden?top:Math.min(top,($('res').offsetTop-$('stage').offsetTop)/2+4);view=view===null||RM?want:view+(want-view)*Math.min(1,dt*6);
 const cy=view,s=Math.min(W*.44,top*.8)/14;
 for(let i=0;i<70;i++){const a=Math.sin(i*127.1)*43758.5,b=Math.sin(i*311.7)*24634.6;star(m+(a-Math.floor(a))*(W-m*2),m+(b-Math.floor(b))*(H-m*2),.7+(i%4)*.35,'#cfd9ff',.7)}
 x.strokeStyle='#ffffff22';x.lineWidth=1;for(let k=5;k<40;k+=5){circ(cx,cy,k*s);x.stroke()}
 const dur=RM?.6:1.2+Math.min(res.err,14)*.16,q=G.phase==='sweep'?Math.min(1,phaseT/dur):1,lim=Math.min(res.err,14.5),rr=lim*q,a0=Math.atan2(res.ey,res.ex),turn=Math.max(1,Math.round(lim/2.2))*2*Math.PI,ang=a0-turn*(1-q),px=cx+Math.cos(ang)*rr*s,py=cy+Math.sin(ang)*rr*s;
 x.strokeStyle='#f7c81e66';x.lineWidth=2;x.beginPath();for(let i=0;i<=360;i++){const u=q*i/360,g=a0-turn*(1-u);x.lineTo(cx+Math.cos(g)*lim*u*s,cy+Math.sin(g)*lim*u*s)}x.stroke();
 x.strokeStyle='#ff9a4d';x.lineWidth=3;x.beginPath();x.moveTo(cx-9,cy);x.lineTo(cx+9,cy);x.moveTo(cx,cy-9);x.lineTo(cx,cy+9);x.stroke();
 circ(px,py,22);x.fillStyle='#ffffff18';x.fill();x.strokeStyle='#d9a63a';x.lineWidth=4;x.stroke();
 const below=Math.sin(a0)<0;halo(t('here'),cx,cy+(below?34:-34),15,'#ffb27a','#0a1a4a');
 if(q>=1&&res.g>1){star(px,py,6,LEM);halo(t('real'),px,py+(below?-36:36),15,LEM,'#0a1a4a')}
 x.restore();if(!G.done)plaque(t('dend'),W/2,H-46);if(q>=1&&G.phase==='sweep')finish()}
function dateOf(T){const d=new Date(Date.UTC(1801,0,1+Math.round(T)));return L==='ja'?`${d.getUTCMonth()+1}月${d.getUTCDate()}日`:d.toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'})}

/* ---------- loop ---------- */
let last=0,dt=0;const held={};
function frame(now){dt=Math.min(.05,(now-last)/1000||0);last=now;time+=dt;phaseT+=dt;fade=Math.min(1,fade+dt*(RM?9:1.8));if(lock>0)lock-=dt;
 const due=jobs.filter(j=>j[0]<=time);jobs=jobs.filter(j=>j[0]>time);due.forEach(j=>j[1]());
 const kx=(held.ArrowRight?1:0)-(held.ArrowLeft?1:0),ky=(held.ArrowDown?1:0)-(held.ArrowUp?1:0);
 if(G.phase==='align'){if(kx||ky){const v=95*dt/V.R;moveSheet(kx*v,ky*v)}
  const al=G.off<8;if(al&&!aligned){aligned=true;chord([5,9,12]);setMsg('odd')}else if(!al&&aligned&&G.off>13){aligned=false;setMsg('al'+N)}}
 if(G.phase==='orbit'){orbT+=dt;if(kx)moveBead('b',kx*.35*dt);if(ky)moveBead('a',-ky*.35*dt);for(const k of['a-','a+','b-','b+'])if(held[k]){held[k]+=dt;if(held[k]>1.35)moveBead(k[0],(k[1]==='+'?1:-1)*.35*dt)}
  if(orbT>9&&msg==='orb')setMsg('orbh')}
 if(G.phase==='fly'&&phaseT>(RM?.8:4.2)){setPhase('sweep');setMsg('sweep')}
 draw();requestAnimationFrame(frame)}
function draw(){x.fillStyle=tile;x.fillRect(0,0,W,H);const p=G.phase;
 if(p==='log'||p==='align'||p==='found')drawSky();
 else if(p==='orbit'){drawPlan();drawEye();drawWhole(V.mini)}
 else if(p==='fly'){const q=Math.min(1,phaseT/(RM?.6:3.6)),T=T3+(TE-T3)*(q*q*(3-2*q));drawWhole([12,12,W-24,H-24],T);plaque(dateOf(T),W/2,44)}
 else drawSweep()}
function moveSheet(a,b){ox=clamp(ox+a,-.7,.7);oy=clamp(oy+b,-.7,.7);upd()}

/* ---------- input ---------- */
let ptr=null;
const pos=e=>{const b=cv.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
cv.addEventListener('pointerdown',e=>{if(ptr)return;audio();const p=pos(e);ptr={id:e.pointerId,p,s:p,moved:false};try{cv.setPointerCapture(e.pointerId)}catch(_){}
 if(G.phase==='orbit'){const[X,Y,w,h]=V.plan;if(p[0]<X||p[0]>X+w||p[1]<Y||p[1]>Y+h){ptr.w=null;return}const f=planMap().f,a=f(sol.r),b=f(sol.r3);
  // whichever thread is nearer sideways; the threads never cross
  ptr.w=Math.abs(p[0]-a[0])<Math.abs(p[0]-b[0])?'a':'b'}});
cv.addEventListener('pointermove',e=>{const p=pos(e);if(!ptr){if(FINE)cv.style.cursor=G.phase==='align'?'grab':G.phase==='orbit'?'ns-resize':'pointer';return}if(e.pointerId!==ptr.id)return;
 if(Math.hypot(p[0]-ptr.s[0],p[1]-ptr.s[1])>7)ptr.moved=true;
 if(ptr.moved){const a=p[0]-ptr.p[0],b=p[1]-ptr.p[1];if(G.phase==='align')moveSheet(a/V.R,b/V.R);if(G.phase==='orbit'&&ptr.w)moveBead(ptr.w,-b/planMap().s*.8);ptr.p=p}});
function up(e){if(!ptr||e.pointerId!==ptr.id)return;const q=ptr;ptr=null;if(e.type==='pointercancel'||q.moved||lock>0)return;
 if(G.phase==='log'||G.phase==='align'){const n=NIGHT[N];let b=-1,bd=30;n.s.forEach((s,i)=>{const P=G.phase==='align'&&i===n.m?n.to:s,d=Math.hypot(V.cx+P[0]*V.R-q.s[0],V.cy+P[1]*V.R-q.s[1]);if(d<bd&&!(G.phase==='log'&&logged.has(i))){bd=d;b=i}});if(b>=0)pickStar(b)}}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
addEventListener('keydown',e=>{if($('dlg').open||e.ctrlKey||e.metaKey||e.altKey)return;const btn=document.activeElement&&/^(BUTTON|A)$/.test(document.activeElement.tagName);
 if(e.key.startsWith('Arrow')){held[e.key]=1;audio();e.preventDefault();return}
 if(btn||e.repeat)return;
 if(e.key===' '||e.key==='Enter'){audio();e.preventDefault();if(lock>0)return;
  if(G.phase==='log'){const i=NIGHT[0].s.findIndex((_,i)=>!logged.has(i));if(i>=0)pickStar(i)}
  else if(G.phase==='align'){if(e.key===' ')sel=(sel+1)%NIGHT[N].s.length;else if(sel>=0)pickStar(sel)}
  else if(G.phase==='orbit'&&e.key==='Enter')predict()}});
addEventListener('keyup',e=>{delete held[e.key]});addEventListener('blur',()=>{for(const k in held)delete held[k]});
for(const k of['a-','a+','b-','b+']){const b=$(k),st=(k[1]==='+'?1:-1)*.012;
 b.addEventListener('pointerdown',e=>{audio();if(G.phase!=='orbit')return;held[k]=1;moveBead(k[0],st);try{b.setPointerCapture(e.pointerId)}catch(_){}});
 for(const ev of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{delete held[k];b.blur()});
 b.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&G.phase==='orbit'){e.preventDefault();e.stopPropagation();audio();moveBead(k[0],st)}});b.addEventListener('contextmenu',e=>e.preventDefault())}
$('go').onclick=()=>{audio();$('go').blur();predict()};
$('again').onclick=()=>{$('again').blur();const a=A,b=B;beginOrbit();A=a;B=b;trail=[];calc()};
$('restart').onclick=()=>{$('restart').blur();start()};
const openInfo=()=>{$('dtext').innerHTML=ABOUT[L];$('dlg').showModal();$('dlg').scrollTop=0};$('info').onclick=$('info2').onclick=openInfo;$('close').onclick=()=>$('dlg').close();
$('lang').onclick=()=>{L=L==='ja'?'en':'ja';words();$('lang').blur()};
$('snd').onclick=()=>{muted=!muted;audio();if(master)master.gain.value=muted?0:.5;words();$('snd').blur()};
function words(){document.documentElement.lang=L;document.title=t('title');document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));document.querySelectorAll('[data-a]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.a)));
 $('lang').textContent=L==='ja'?'EN':'日本語';$('snd').setAttribute('aria-label',t('snd'));$('snd').setAttribute('aria-pressed',!muted);
 $('snd').innerHTML='<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/>'+(muted?'<path d="M16 9l6 6M22 9l-6 6"/>':'<path d="M17 8q3 4 0 8M20 5q5 7 0 14"/>')+'</svg>';
 caption();if($('dlg').open)$('dtext').innerHTML=ABOUT[L];if(!$('res').hidden)showRes()}

/* ---------- sound: plucked strings and pencil ---------- */
let ac=null,master=null,muted=false;
function audio(){if(!ac){const X=window.AudioContext||window.webkitAudioContext;if(!X)return;ac=new X;master=ac.createGain();master.gain.value=muted?0:.5;master.connect(ac.destination)}if(ac.state==='suspended')ac.resume()}
const SC=[0,2,4,5,7,9,11];
function tone(f,v=.16,d=1,at=0){if(!ac)return;const T=ac.currentTime+at;for(const[m,g]of[[1,1],[2,.35],[3,.14]]){const o=ac.createOscillator(),q=ac.createGain();o.type='triangle';o.frequency.value=f*m;q.gain.setValueAtTime(0,T);q.gain.linearRampToValueAtTime(v*g,T+.006);q.gain.exponentialRampToValueAtTime(.0004,T+d/m);o.connect(q).connect(master);o.start(T);o.stop(T+d)}}
function pluck(n,v=.14){const o=Math.floor(n/7);tone(220*Math.pow(2,(SC[((n%7)+7)%7]+12*o)/12),v,.9)}
function chord(a){a.forEach((n,i)=>tone(293.7*Math.pow(2,n/12),.13,1.7,i*.07))}
function thud(){tone(98,.25,.35)}
function scratch(){if(!ac)return;const n=ac.sampleRate*.12|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.sin(i/n*Math.PI);const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=3800;g.gain.value=.25;s.connect(f).connect(g).connect(master);s.start()}

new ResizeObserver(()=>{const b=$('stage').getBoundingClientRect();if(Math.abs(b.width-W)>.5||Math.abs(b.height-H)>.5){fit();draw()}}).observe($('stage'));
fit();start();words();requestAnimationFrame(frame);
