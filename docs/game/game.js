{
'use strict';
const $=i=>document.getElementById(i),TAU=Math.PI*2,{abs,min,max,hypot,sin,cos,round,floor,random,sign}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),pick=a=>a[floor(random()*a.length)],baht=n=>(n<0?'-':'')+'฿'+abs(round(n)).toLocaleString('en-US');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const angd=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d};

/* ---------- ข้อมูลเกม (ปรับสมดุลได้ที่นี่) ---------- */
// range = กม. ต่อเต็มถัง, full = ราคาเติมเต็ม, food/ride/taxi = ตัวคูณค่าแรง (0 = รับงานนี้ไม่ได้)
const CARS={
 old:{n:'มอไซค์เก่า 110',k:'bike',en:'gas',price:1500,range:45,full:90,top:270,acc:200,food:1,ride:.9,taxi:0,c:'#c0392b'},
 scoot:{n:'สกู๊ตเตอร์ 125',k:'bike',en:'gas',price:3900,range:60,full:110,top:305,acc:240,food:1.2,ride:1.15,taxi:0,c:'#2f7fd1'},
 evb:{n:'สกู๊ตเตอร์ไฟฟ้า',k:'bike',en:'ev',price:7500,range:50,full:25,top:315,acc:340,food:1.4,ride:1.3,taxi:0,c:'#12b5a6'},
 big:{n:'บิ๊กไบค์ 650',k:'bike',en:'gas',price:19000,range:75,full:280,top:430,acc:390,food:1.5,ride:2,taxi:0,c:'#262330'},
 eco:{n:'อีโคคาร์ 1.2',k:'car',en:'gas',price:26000,range:90,full:420,top:330,acc:200,food:1.3,ride:2.2,taxi:0,c:'#f4f1ea'},
 taxi:{n:'แท็กซี่ชมพู',k:'car',en:'gas',price:42000,range:110,full:380,top:345,acc:220,food:0,ride:2,taxi:2.8,c:'#ff4f9a',taxiSign:1},
 suv:{n:'เอสยูวีไฟฟ้า',k:'car',en:'ev',price:78000,range:120,full:130,top:390,acc:380,food:1.6,ride:3.2,taxi:0,c:'#3fa7c9'},
 evt:{n:'แท็กซี่ไฟฟ้า',k:'car',en:'ev',price:98000,range:120,full:130,top:380,acc:350,food:0,ride:2.8,taxi:4,c:'#ffd21f',taxiSign:1},
 van:{n:'รถตู้วีไอพี',k:'car',en:'gas',price:125000,range:120,full:650,top:340,acc:210,food:0,ride:4.4,taxi:0,c:'#8b8794',l:66,w:28},
 lux:{n:'ลีมูซีนไฟฟ้า',k:'car',en:'ev',price:220000,range:150,full:180,top:450,acc:460,food:0,ride:6,taxi:0,c:'#1d1b2b',l:64}
};
const HOMES=[
 {n:'ห้องเช่ารายวัน',price:0,day:150,slots:2,rest:80,at:[1,1],d:'ค่าเช่าวันละ ฿150 นอนฟื้นแรงได้ถึง 80%'},
 {n:'คอนโดสตูดิโอ',price:30000,day:40,slots:3,rest:100,at:[5,1],d:'ไม่ต้องจ่ายค่าเช่าอีก นอนเต็มอิ่ม'},
 {n:'ทาวน์เฮาส์',price:85000,day:60,slots:4,rest:100,ch:1,at:[0,3],d:'มีที่ชาร์จรถไฟฟ้า ชาร์จฟรีตอนนอน'},
 {n:'บ้านเดี่ยว',price:220000,day:100,slots:6,rest:100,ch:1,meal:1,at:[8,2],d:'ชาร์จฟรี มีครัว ตื่นมาอิ่มทุกเช้า'},
 {n:'คฤหาสน์ริมคลอง',price:650000,day:300,slots:10,rest:100,ch:1,meal:1,at:[3,6],d:'เป้าหมายสูงสุดของไรเดอร์ทุกคน'}
];
const MENU=[['หมูปิ้งข้าวเหนียว',25,18,5],['ก๋วยเตี๋ยวเรือ',45,32,10],['ข้าวกะเพราไข่ดาว',60,48,12],['ส้มตำ ไก่ย่าง ข้าวเหนียว',120,75,25],['หมูกระทะบุฟเฟต์',249,100,60],['กาแฟเย็น',35,4,3,18]];
const JT={food:{n:'ส่งอาหาร',base:55,km:18,c:'#0c7a55'},ride:{n:'ส่งผู้โดยสาร',base:60,km:20,c:'#d81b6a'},taxi:{n:'แท็กซี่มิเตอร์',base:70,km:22,c:'#c77700'}};
const DISH=['ข้าวมันไก่','ชานมไข่มุก','ผัดไทยกุ้งสด','ต้มยำกุ้ง','พิซซ่าถาดใหญ่','ข้าวขาหมู','ส้มตำปูปลาร้า','ไก่ทอดหาดใหญ่','เค้กวันเกิด'];
const WHO=['คุณแนน','ลุงสมชาย','น้องพลอย','คุณบอย','ป้าแดง','พี่ต้น','คุณเมย์','เฮียเล้ง','น้องข้าวฟ่าง','คุณหมออ้อม'];
const GOALS=[['j1','ส่งงานแรกสำเร็จ',s=>s.jobs>=1,100],['j25','ส่งครบ 25 งาน',s=>s.jobs>=25,600],['v2','ซื้อรถคันที่สอง',s=>s.veh.length>=2,300],['dep','มีเงินฝากธนาคาร ฿5,000',s=>s.bank>=5000,300],['ev','เป็นเจ้าของรถไฟฟ้า',s=>s.veh.some(v=>CARS[v.m].en=='ev'),500],['car','เป็นเจ้าของรถยนต์',s=>s.veh.some(v=>CARS[v.m].k=='car'),1000],['home','มีบ้านเป็นของตัวเอง',s=>s.home>=1,1500],['r49','เรตติ้ง 4.9 หลังส่งครบ 30 งาน',s=>s.jobs>=30&&s.rating>=4.9,1000],['j100','ส่งครบ 100 งาน',s=>s.jobs>=100,3000],['win','ได้คฤหาสน์และไม่มีหนี้',s=>s.home>=4&&s.loan+s.shark<1,0]];

/* ---------- เมือง ---------- */
const P=440,RW=58,NX=9,NY=7,KM=700,LANE=27,CURB=45,STOP=86;
const MAP=['ESCFWOSGT','SRSBWCDSF','FCKSWHOES','SGSMWFTCO','TSHFWSGRS','CDSEWKSBF','SFSOWSMSC'];
const NAMES={S:['ตึกแถวเจริญสุข','ซอยร่มเย็น','ตลาดพลอยงาม','ซอยมะลิ','ตึกแถวรุ่งเรือง','ซอยลุงดำ'],C:['คอนโดฟ้าใส','คอนโดริมราง','คอนโดสุขใจ'],O:['ตึกสาทรวิว','อาคารรุ่งโรจน์','ออฟฟิศพระรามเก้า'],F:['ตลาดโต้รุ่ง','ครัวเจ๊หมวย','ศูนย์อาหารอิ่มดี'],M:['ห้างเมืองทอง'],T:['วัดบัวแก้ว'],K:['สวนร่มไม้'],G:['ปั๊มน้ำมัน'],E:['สถานีชาร์จ'],B:['ธนาคารออมทรัพย์สุข'],D:['โชว์รูมรถ'],H:['สำนักงานขายบ้าน'],R:['อู่ช่างเอก'],W:['คลอง']};
const POIN={G:'ปั๊มน้ำมัน',E:'สถานีชาร์จไฟ',B:'ธนาคาร',D:'โชว์รูมรถ',H:'ซื้อบ้าน',R:'อู่ซ่อมรถ',F:'ร้านข้าว'},POIC={G:'#e4572e',E:'#1687d9',B:'#6a3fc0',D:'#262330',H:'#0c7a55',R:'#a35a12',F:'#c77700'};
const cnt={},blocks=[],pois=[];
const rng=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const PASTEL=['#f2b6a0','#f6d58a','#a9d3cf','#e79bb0','#c9b6e4','#f1ede0','#9fc3e6','#e8c39e'];
for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){
 const t=MAP[j][i],x=i*P+RW,y=j*P+RW,z=P-2*RW,r=rng(i*97+j*1013+7),b={i,j,t,x,y,z,o:[]},c=cnt[t]=(cnt[t]||0)+1,nm=NAMES[t];
 b.n=nm[(c-1)%nm.length]+(c>nm.length?' '+(1+floor((c-1)/nm.length)):'');
 const add=(bx,by,w,h,H,col,st,tx)=>b.o.push({x:x+bx,y:y+by,w,h,H,c:col,s:st,tx,r:floor(r()*99)}),tree=(tx,ty,s=1)=>b.o.push({tree:1,x:x+tx,y:y+ty,w:0,h:0,H:.05,q:(13+r()*8)*s,r:floor(r()*3)});
 const row=(yy,n,h)=>{const w=276/n;for(let k=0;k<n;k++)add(24+k*w,yy,w-1,h,.05+r()*.07,PASTEL[floor(r()*8)],'flat')};
 if(t=='S'){row(26,5,84);row(120,r()>.5?4:5,70);row(214,5,84)}
 if(t=='C'){add(30,30,110,150,.2,'#f0e2d0','tower',b.n);add(184,130,110,160,.17,'#d9e4ea','tower');[[60,220],[110,250],[70,280],[230,60],[270,80]].forEach(p=>tree(...p))}
 if(t=='O'){add(34,34,150,130,.22,'#6fa8c9','glass',b.n);add(204,60,90,110,.14,'#8bc0c4','glass');add(60,196,210,96,.1,'#d9cfe6','flat')}
 if(t=='M'){add(26,26,272,210,.12,'#e8d7f1','mall','ห้างเมืองทอง');for(let k=0;k<6;k++)tree(40+k*48,274)}
 if(t=='T'){add(50,60,130,190,.09,'#e07a2f','temple');add(208,60,70,84,.05,'#e07a2f','temple');b.o.push({chedi:1,x:x+242,y:y+214,w:0,h:0,H:.1});[[30,30],[296,30],[30,290],[296,290],[200,290]].forEach(p=>tree(...p))}
 if(t=='K')for(let k=0;k<34;k++){const a=r()*TAU,d=95+r()*60;tree(clamp(162+cos(a)*d*1.1,34,290),clamp(162+sin(a)*d*1.1,34,290),1.15)}
 if(t=='G'){add(50,176,224,84,.06,'#e4572e','canopy','น้ำมัน');add(40,36,150,76,.05,'#f4f1ea','flat');add(210,36,80,70,.05,'#f6d58a','flat')}
 if(t=='E'){add(50,170,224,90,.06,'#1687d9','canopy','ชาร์จไฟ');add(60,40,120,70,.05,'#dff1fa','solar');tree(230,60);tree(270,90)}
 if(t=='B'){add(44,40,236,190,.12,'#6a3fc0','sign','ธนาคาร');tree(40,276);tree(284,276)}
 if(t=='D'){add(36,34,252,130,.07,'#f4f1ea','sign2','โชว์รูมรถ')}
 if(t=='H'){add(90,176,150,84,.06,'#0c7a55','sign','ซื้อบ้าน');[[40,40],[134,40],[228,40]].forEach(p=>add(p[0],p[1],62,70,.05,'#f1ede0','gable'));tree(60,220);tree(270,220)}
 if(t=='F'){for(let a=0;a<5;a++)for(let q=0;q<4;q++)add(30+a*54,30+q*48,42,36,.03,['#e4572e','#ffd21f','#12a594','#f4f1ea','#d81b6a','#2f7fd1'][floor(r()*6)],'tent');add(70,232,184,58,.05,'#c77700','sign',b.n.length>12?'ร้านข้าว':b.n)}
 if(t=='R'){add(36,40,252,150,.07,'#a35a12','saw','อู่ซ่อมรถ');add(50,210,90,70,.04,'#b9b3bd','flat')}
 blocks.push(b);
 if(POIN[t])pois.push({t,x:(i+.5)*P,y:(j+1)*P-CURB,n:b.n});
}
HOMES.forEach((h,k)=>{h.x=(h.at[0]+.5)*P;h.y=(h.at[1]+1)*P-CURB;const b=blocks[h.at[1]*NX+h.at[0]];b.home=k});
{const b=blocks[6*NX+3];b.o=[];const g=(x,y,w,h,H,c,s,tx)=>b.o.push({x:b.x+x,y:b.y+y,w,h,H,c,s,tx,r:3});g(50,50,224,110,.09,'#f1ede0','gable');g(110,160,104,50,.06,'#f1ede0','gable');[[34,34],[290,34],[34,290],[290,290],[60,230],[264,230]].forEach(p=>b.o.push({tree:1,x:b.x+p[0],y:b.y+p[1],w:0,h:0,H:.06,q:18,r:1}));b.n='หมู่บ้านริมคลอง';b.t='V'}

/* ---------- สถานะ ---------- */
const KEY='rider-krungthep-1';
const fresh=()=>({v:1,cash:500,bank:0,loan:0,shark:0,credit:600,missed:0,day:1,min:420,hunger:75,energy:100,rating:4.5,jobs:0,earned:0,veh:[{m:'old',fuel:.75,cond:85}],cur:0,home:0,x:HOMES[0].x+60,y:HOMES[0].y,a:0,done:{},log:[],inn:0,out:0,job:null,rain:0,rainT:900,over:0,easy:true});
let S=fresh(),playing=false,sheet=null,offers=[],nav=null,saved=false;
const load=o=>{const f=fresh();if(o&&o.v==1&&Array.isArray(o.veh)&&o.veh.length&&o.veh.every(v=>CARS[v.m])){S={...f,...o};S.cur=clamp(S.cur|0,0,S.veh.length-1);return true}return false};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const V=()=>S.veh[S.cur],C=()=>CARS[V().m],now=()=>(S.day-1)*1440+S.min;
const log=(n,t)=>{S.log.unshift([S.day,floor(S.min),t,round(n)]);S.log.length=min(S.log.length,40);if(n>0)S.inn+=n;else S.out-=n};
const gain=(n,t)=>{S.cash+=n;log(n,t)};
const spend=(n,t)=>{if(S.cash<n){toast('เงินสดไม่พอ ขาดอีก '+baht(n-S.cash),'bad');return false}S.cash-=n;log(-n,t);beep(300,.08);return true};
// ค่าใช้จ่ายบังคับ: หักเงินสดก่อน ขาดเท่าไรหักบัญชี ถ้ายังไม่พอเงินสดจะติดลบ
const force=(n,t)=>{const c=clamp(S.cash,0,n),b=min(S.bank,n-c);S.cash-=n-b;S.bank-=b;log(-n,t)};
const loanLimit=()=>max(0,round(((S.credit-400)*40+S.jobs*60+HOMES[S.home].price*.4)/100)*100);
const finLimit=()=>round((15000+S.earned*1.2)/100)*100;
function toast(t,c=''){const d=document.createElement('div');d.textContent=t;d.className=c;$('toast').append(d);while($('toast').children.length>3)$('toast').firstChild.remove();setTimeout(()=>d.remove(),3400)}

/* ---------- เวลา หนี้ ดอกเบี้ย ---------- */
function addTime(m,sleep){
 S.min+=m;
 if(!sleep){S.hunger=max(0,S.hunger-m*.11);S.energy=max(0,S.energy-m*.075)}
 while(S.min>=1440){S.min-=1440;S.day++;rollover()}
 if(now()>S.rainT){S.rain=S.rain?0:(random()<.55?1:0);S.rainT=now()+(S.rain?90+random()*150:200+random()*400);if(S.rain&&playing)toast('ฝนตกแล้ว ถนนลื่น แต่ค่างานขึ้น')}
}
function rollover(){
 const L=[],h=HOMES[S.home];force(h.day,S.home?'ค่าน้ำค่าไฟบ้าน':'ค่าเช่าห้อง');L.push([S.home?'ค่าน้ำค่าไฟบ้าน':'ค่าเช่าห้อง',-h.day]);
 if(S.bank>0){const i=S.bank*.003;S.bank+=i;L.push(['ดอกเบี้ยเงินฝาก 0.3%',i])}
 if(S.loan>0){
  const i=S.loan*.01;S.loan+=i;L.push(['ดอกเบี้ยเงินกู้ 1% (รวมในหนี้)',-i]);
  const due=min(S.loan,max(100,S.loan*.03));
  if(max(0,S.cash)+S.bank>=due){force(due,'ผ่อนธนาคาร');S.loan-=due;if(S.loan<1)S.loan=0;S.missed=0;S.credit=min(850,S.credit+6);L.push(['ผ่อนธนาคารอัตโนมัติ',-due])}
  else{S.missed++;S.credit=max(300,S.credit-30);S.loan*=1.02;L.push(['ค้างผ่อนงวดที่ '+S.missed+' โดนค่าปรับ 2%',-S.loan*.02]);if(S.missed>=3)seize(L)}
 }
 if(S.shark>0){const i=S.shark*.1;S.shark+=i;L.push(['ดอกเบี้ยเงินกู้นอกระบบ 10% (รวมในหนี้)',-i])}
 const sum={L,inn:S.inn,out:S.out};S.inn=S.out=0;save();
 if(playing)open('day',sum);
}
function seize(L){
 let k=-1;S.veh.forEach((v,i)=>{if(v.m!='old'&&(k<0||CARS[v.m].price>CARS[S.veh[k].m].price))k=i});S.missed=0;
 if(k>=0){const c=CARS[S.veh[k].m],g=c.price*.5;S.veh.splice(k,1);if(!S.veh.length)S.veh.push({m:'old',fuel:.5,cond:60});S.cur=k<S.cur?S.cur-1:min(S.cur,S.veh.length-1);if(S.job&&!C()[S.job.t])S.job=null;offers=[];settle(g);L.push(['ธนาคารยึด '+c.n+' ไปหักหนี้',0])}
 else if(S.home){const g=HOMES[S.home].price*.6;S.home=0;settle(g);L.push(['ธนาคารยึดบ้านไปหักหนี้',0])}
}
function settle(g){const p=min(S.loan,g);S.loan-=p;S.cash+=g-p}

/* ---------- งาน ---------- */
const spots=blocks.filter(b=>b.t!='W');
function spot(f){const b=pick(f?spots.filter(f):spots),o=(random()-.5)*150;return random()<.5?{x:(b.i+.5)*P+o,y:(b.j+1)*P-CURB,n:b.n}:{x:(b.i+1)*P-CURB,y:(b.j+.5)*P+o,n:b.n}}
const man=(a,b)=>abs(a.x-b.x)+abs(a.y-b.y);
const surge=()=>{const h=S.min/60;return((h>=7&&h<9)||(h>=11&&h<13)||(h>=17&&h<20)?1.35:h>=22||h<5?1.25:1)*(S.rain?1.3:1)};
function mkOffer(){
 const c=C(),ts=['food','ride','taxi'].filter(t=>c[t]),t=c.taxi&&random()<.7?'taxi':pick(ts);let a,b,q=0;
 do a=spot(t=='food'?b=>b.t=='F'||b.t=='M':0);while(man(a,S)>P*5&&q++<20);q=0;
 do b=spot();while((man(a,b)<P*1.8||man(a,b)>P*8)&&q++<40);
 const km=man(a,b)/KM,j=JT[t],pay=round((j.base+j.km*km)*c[t]*surge()*(.8+S.rating*.05)*(.92+random()*.2));
 return{t,a,b,km,pay,who:pick(WHO),it:t=='food'?pick(DISH):'',lim:round(26+(man(a,b)+man(a,S))/130*2),exp:now()+30+random()*50,st:0,bump:0,id:random().toString(36).slice(2)};
}
const tickOffers=()=>{offers=offers.filter(o=>o.exp>now());while(offers.length<4)offers.push(mkOffer())};
function accept(id){const o=offers.find(o=>o.id==id);if(!o||S.job)return;S.job={...o,due:now()+o.lim};offers=offers.filter(x=>x!=o);nav=null;beep(660,.1);beep(880,.12,.1);close();toast('รับงานแล้ว ไปรับที่ '+o.a.n)}
function failJob(t,d){if(!S.job)return;S.job=null;S.rating=max(1,S.rating-d);toast(t,'bad')}
let hold=0;
function jobStep(){
 const j=S.job;hold=0;
 if(!j.st){j.st=1;beep(520,.1);toast(j.t=='food'?'รับ'+j.it+'แล้ว ไปส่ง '+j.b.n:j.who+' ขึ้นรถแล้ว ไป '+j.b.n,'good');return}
 const late=max(0,now()-j.due);let st=5-min(3,late/10)-j.bump*.5-(V().cond<35?.5:0);st=clamp(round(st*2)/2,1,5);
 const tip=st>=5?round(j.pay*(.1+random()*.15)):st>=4?round(j.pay*.05):0;
 S.job=null;S.jobs++;S.earned+=j.pay+tip;S.rating=S.rating*.9+st*.1;gain(j.pay,JT[j.t].n+' ไป'+j.b.n);if(tip)gain(tip,'ทิปจาก'+j.who);
 beep(880,.1);beep(1175,.16,.1);toast('ได้ '+baht(j.pay)+(tip?' ทิปอีก '+baht(tip):'')+'  '+st+' ดาว','good');offers=[];tickOffers();goals();save();
}
function goals(){for(const[id,n,f,r]of GOALS)if(!S.done[id]&&f(S)){S.done[id]=S.day;if(r)gain(r,'รางวัล: '+n);toast('สำเร็จ: '+n+(r?' รับ '+baht(r):''),'good');if(id=='win')setTimeout(()=>open('win'),900)}}

/* ---------- เสียง ---------- */
let ac,eng,engG,muted=false;
function audio(){if(ac){ac.resume?.();return}try{ac=new(window.AudioContext||window.webkitAudioContext)();eng=ac.createOscillator();engG=ac.createGain();const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=420;engG.gain.value=0;eng.connect(f).connect(engG).connect(ac.destination);eng.start()}catch(e){ac=null}}
function beep(f,d,w=0,ty='triangle',g=.1){if(!ac||muted)return;const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+w;o.type=ty;o.frequency.value=f;v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d)}

/* ---------- รถบนถนน ---------- */
const DIR=[[1,0],[0,1],[-1,0],[0,-1]],left=d=>[DIR[d][1],-DIR[d][0]];
let clk=0;
const phase=(i,j)=>(clk+((i+j)%2?7:0))%14; // 0-6 แนวนอนเขียว, 7-13 แนวตั้งเขียว
const light=(i,j,d)=>{let p=phase(i,j);if(d%2)p=(p+7)%14;return p<5.6?0:p<7?1:2};
const NC=['#ff4f9a','#ffd21f','#f4f1ea','#8b8794','#2f7fd1','#262330','#e4572e','#12a594','#f4f1ea','#5c4a8a'];
const npc=[],inb=(i,j)=>i>=0&&j>=0&&i<=NX&&j<=NY;
const RE=RW+8;
function seg(n){const D=DIR[n.d],L=left(n.d);n.cv=0;n.t=0;n.p0=[n.i*P+D[0]*RE+L[0]*LANE,n.j*P+D[1]*RE+L[1]*LANE];n.ni=n.i+D[0];n.nj=n.j+D[1];n.p1=[n.ni*P-D[0]*RE+L[0]*LANE,n.nj*P-D[1]*RE+L[1]*LANE];n.len=P-2*RE}
function turn(n){const o=[n.d,(n.d+1)%4,(n.d+3)%4].filter(d=>inb(n.ni+DIR[d][0],n.nj+DIR[d][1])),e=o.includes(n.d)&&random()<.55?n.d:pick(o),D=DIR[e],L=left(e),K=left(n.d);n.i=n.ni;n.j=n.nj;n.cv=1;n.t=0;n.p0=n.p1;n.p1=[n.i*P+D[0]*RE+L[0]*LANE,n.j*P+D[1]*RE+L[1]*LANE];n.pc=e==n.d?[(n.p0[0]+n.p1[0])/2,(n.p0[1]+n.p1[1])/2]:[n.i*P+K[0]*LANE+L[0]*LANE,n.j*P+K[1]*LANE+L[1]*LANE];n.d=e;n.len=hypot(n.pc[0]-n.p0[0],n.pc[1]-n.p0[1])+hypot(n.p1[0]-n.pc[0],n.p1[1]-n.pc[1])}
for(let k=0;k<54;k++){const n={i:floor(random()*(NX+1)),j:floor(random()*(NY+1)),v:0,c:pick(NC),k:random()<.35?'bike':random()<.12?'tuk':'car',m:110+random()*60,x:0,y:0,a:0};do n.d=floor(random()*4);while(!inb(n.i+DIR[n.d][0],n.j+DIR[n.d][1]));n.sg=n.k=='car'&&(n.c=='#ff4f9a'||n.c=='#ffd21f');seg(n);n.t=random()*n.len;npc.push(n)}
function stepNpc(n,dt){
 const D=[cos(n.a),sin(n.a)];let want=n.m,red=0;
 // รถติดล็อกกันเองเกิน 3 วินาทีให้ค่อยๆ แทรกผ่านไป ไม่งั้นแยกจะตันสะสม
 if(n.go>0)n.go-=dt;else for(const o of npc){if(o==n)continue;const dx=o.x-n.x,dy=o.y-n.y;if(abs(dx)>90||abs(dy)>90)continue;const f=dx*D[0]+dy*D[1],s=abs(dx*D[1]-dy*D[0]);if(f>0&&f<78&&s<18&&cos(o.a-n.a)>.3)want=min(want,f<56?0:o.v)}
 if(!(n.go>0)){const dx=S.x-n.x,dy=S.y-n.y,f=dx*D[0]+dy*D[1],s=abs(dx*D[1]-dy*D[0]);if(f>0&&f<95&&s<26){want=0;if(n.v<5&&random()<dt*.12)beep(410,.18,0,'square',.025)}}
 if(!n.cv){const r=n.len-n.t;if(light(n.ni,n.nj,n.d)&&r<70&&r>2){red=1;want=min(want,r<14?0:r*1.6)}}
 n.w=n.v<4&&!red?(n.w||0)+dt:0;if(n.w>3){n.w=0;n.go=1.6}
 n.v+=clamp(want-n.v,-420*dt,120*dt);n.t+=n.v*dt;
 if(n.t>=n.len){const r=n.t-n.len;if(n.cv)seg(n);else turn(n);n.t=r}
 pose(n);
}
function pose(n){const u=clamp(n.t/n.len,0,1);let na;if(n.cv){const w=1-u;n.x=w*w*n.p0[0]+2*w*u*n.pc[0]+u*u*n.p1[0];n.y=w*w*n.p0[1]+2*w*u*n.pc[1]+u*u*n.p1[1];na=Math.atan2(w*(n.pc[1]-n.p0[1])+u*(n.p1[1]-n.pc[1]),w*(n.pc[0]-n.p0[0])+u*(n.p1[0]-n.pc[0]))}else{n.x=n.p0[0]+(n.p1[0]-n.p0[0])*u;n.y=n.p0[1]+(n.p1[1]-n.p0[1])*u;na=Math.atan2(n.p1[1]-n.p0[1],n.p1[0]-n.p0[0])}n.a=na}
npc.forEach(pose);
const peds=[];for(let k=0;k<110;k++){const b=pick(spots);peds.push({b,t:random()*4,v:(random()<.5?-1:1)*(.03+random()*.03),c:pick(PASTEL),h:pick(['#2a1a14','#4a2c1a','#171320'])})}

/* ---------- ผู้เล่น ---------- */
const keys={},pad={d:-1,x:0,y:0};let kd=[];
const ARW={ArrowRight:0,KeyD:0,ArrowDown:1,KeyS:1,ArrowLeft:2,KeyA:2,ArrowUp:3,KeyW:3};
// โหมดขับง่าย: เลือกจุดเล็งข้างหน้าในเลนซ้ายของถนน ถ้ายังไม่ถึงแยกให้วิ่งตามถนนเดิมไปก่อนแล้วค่อยเลี้ยว
function assist(d,m){
 const near=v=>v-round(v/P)*P,onH=abs(near(S.y))<RW,onV=abs(near(S.x))<RW;let cap=9e9,go=d;
 if(d%2?!onV:!onH){go=d%2?(cos(S.a)>=0?0:2):(sin(S.a)>=0?1:3);const q=go%2?S.y:S.x,D=DIR[go][go%2],n=(D>0?Math.ceil(q/P):floor(q/P))*P;cap=max(130,abs(n-q)*1.5)}
 const L=left(go),D=DIR[go],ax=go%2?round(S.x/P)*P+L[0]*LANE:S.x+D[0]*75,ay=go%2?S.y+D[1]*75:round(S.y/P)*P+L[1]*LANE,a=Math.atan2(ay-S.y,ax-S.x);
 if(abs(angd(a,S.a))>.45)cap=min(cap,135);
 for(const n of npc){if(n.go>0)continue;const x=n.x-S.x,y=n.y-S.y,f=x*D[0]+y*D[1],w=abs(x*D[1]-y*D[0]);if(f>0&&f<110&&w<22)cap=min(cap,f<58?0:max(0,(cos(n.a)*D[0]+sin(n.a)*D[1])*n.v)+(f-58)*2)}
 return{a,cap}}
let vx=0,vy=0,joy=null,brake=false,hitT=0,lastBox='',fwd=0,towing=0;
function drive(dt){
 const c=C(),v=V();let thr=0,st=0,pivot=0;
 if(pad.y<0)thr=1;if(pad.y>0)thr=-1;if(pad.x)st=pad.x;if(keys.ArrowUp||keys.KeyW)thr=1;if(keys.ArrowDown||keys.KeyS)thr=-1;
 if(keys.ArrowLeft||keys.KeyA)st=-1;if(keys.ArrowRight||keys.KeyD)st=1;
 if(joy&&joy.m>.15){const d=angd(Math.atan2(joy.y,joy.x),S.a);st=clamp(d*2.6,-1,1);thr=joy.m*(abs(d)>1.7?.3:1);pivot=.55}
 let cap=9e9;const wheel=!S.easy;
 if(!wheel&&!joy){thr=st=0;const d=pad.d>=0?pad.d:kd.length?kd[kd.length-1]:-1;if(d>=0){const q=assist(d),e=angd(q.a,S.a);st=clamp(e*3,-1,1);thr=abs(e)>1.7?.35:1;pivot=.75;cap=q.cap}}
 if(!wheel&&S.job){const m=man(S,S.job.st?S.job.b:S.job.a);if(m<STOP-12)cap=0;else if(m<260)cap=min(cap,max(70,(m-50)*1.6))}
 const hb=keys.Space||brake,ca=cos(S.a),sa=sin(S.a);let f=vx*ca+vy*sa,l=-vx*sa+vy*ca;
 const weak=(S.hunger<15?.75:1)*(S.energy<12?.8:1)*(v.cond<25?.6:1),top=c.top*weak;
 if(v.fuel<=0)thr=0;
 if(hb||f>cap+25||(cap<=0&&f>0))f-=sign(f)*min(abs(f),520*dt);
 else if(thr>0&&f>=cap);
 else if(thr>0)f+=(f<0?500:c.acc*max(.12,1-f/top))*thr*dt;
 else if(thr<0)f=f>5?f-460*dt:max(-90,f-160*dt);
 else f-=sign(f)*min(abs(f),(wheel?90:260)*dt);
 if(f>top)f-=min(f-top,300*dt);
 l*=Math.exp(-(S.rain?5:10)*(hb?.35:1)*dt);
 S.a+=st*(c.k=='bike'?3.7:3.1)*max(pivot,clamp(abs(f)/100,0,1))*(f<-3?-1:1)/(1+abs(f)/700)*dt;
 const c2=cos(S.a),s2=sin(S.a);
 // เปลี่ยนทิศแรงตามหัวรถ เหลือแรงไถลด้านข้างไว้บางส่วน
 const wx=f*ca-l*sa,wy=f*sa+l*ca;let nf=wx*c2+wy*s2,nl=-wx*s2+wy*c2;vx=nf*c2-nl*s2;vy=nf*s2+nl*c2;fwd=nf;
 const px=S.x,py=S.y;S.x+=vx*dt;S.y+=vy*dt;
 const r=c.k=='bike'?11:16,E=RW-r;S.x=clamp(S.x,-E,NX*P+E);S.y=clamp(S.y,-E,NY*P+E);
 const bi=floor(S.x/P),bj=floor(S.y/P),b=blocks[bj*NX+bi];hitT-=dt;
 if(b&&bi>=0&&bi<NX&&bj>=0&&bj<NY){const q=b.t=='W'?4:20,x0=b.x+q,y0=b.y+q,x1=b.x+b.z-q,y1=b.y+b.z-q,nx=clamp(S.x,x0,x1),ny=clamp(S.y,y0,y1);let dx=S.x-nx,dy=S.y-ny,d=hypot(dx,dy);
  if(d<r){if(!d){const e=[S.x-x0,x1-S.x,S.y-y0,y1-S.y],m=e.indexOf(min(...e));dx=[-1,1,0,0][m];dy=[0,0,-1,1][m];if(m<2)S.x=m?x1:x0;else S.y=m==3?y1:y0;d=1;S.x+=dx*r;S.y+=dy*r}else{dx/=d;dy/=d;S.x=nx+dx*r;S.y=ny+dy*r}const vn=vx*dx+vy*dy;if(vn<0){vx-=vn*1.25*dx;vy-=vn*1.25*dy;crash(-vn)}}}
 for(const n of npc){const dx=S.x-n.x,dy=S.y-n.y;if(n.go>0||abs(dx)>60||abs(dy)>60)continue;const ca=cos(n.a),sa=sin(n.a),hl=n.k=='bike'?17:26,hw=n.k=='bike'?6:12,u=dx*ca+dy*sa,w=-dx*sa+dy*ca,nu=clamp(u,-hl,hl),nw=clamp(w,-hw,hw);let eu=u-nu,ew=w-nw,d=hypot(eu,ew);if(d>=r)continue;if(d<.01){eu=0;ew=w<0?-1:1;d=1;S.x+=-ew*sa*hw;S.y+=ew*ca*hw}else{const k=r-d;S.x+=(eu/d*ca-ew/d*sa)*k;S.y+=(eu/d*sa+ew/d*ca)*k}
  const X=eu/d*ca-ew/d*sa,Y=eu/d*sa+ew/d*ca,rel=(vx-cos(n.a)*n.v)*X+(vy-sin(n.a)*n.v)*Y;if(rel<0){vx-=rel*1.2*X;vy-=rel*1.2*Y;crash(-rel);n.v*=.3}}
 // ไฟแดง
 const ni=round(S.x/P),nj=round(S.y/P),inx=abs(S.x-ni*P)<RW-6&&abs(S.y-nj*P)<RW-6,box=inx?ni+','+nj:'';
 if(box&&box!=lastBox&&hypot(vx,vy)>70){const d=abs(vx)>abs(vy)?(vx>0?0:2):(vy>0?1:3);if(light(ni,nj,d)==2&&random()<.2){force(100,'ค่าปรับฝ่าไฟแดง');toast('กล้องจับฝ่าไฟแดง ปรับ ฿100','bad');beep(200,.25,0,'square',.05)}}
 lastBox=box;
 const km=hypot(S.x-px,S.y-py)/KM;if(v.fuel>0){v.fuel=max(0,v.fuel-km/c.range);if(!v.fuel)toast(c.en=='ev'?'แบตหมด! เรียกรถลากได้':'น้ำมันหมด! เรียกรถลากได้','bad')}
 v.cond=max(5,v.cond-km*.06);
}
function crash(p){if(p<70||hitT>0)return;hitT=.7;V().cond=max(5,V().cond-p/45);beep(90,.25,0,'sawtooth',.14);if(S.job?.st){S.job.bump++;toast(S.job.t=='food'?'อาหารหกแล้ว!':'ผู้โดยสารตกใจ!','bad')}}
function near(){
 if(hypot(vx,vy)>60)return null;const o=[];const h=HOMES[S.home];if(man(S,h)<STOP)o.push({d:man(S,h),k:'home',n:'เข้า'+h.n});
 for(const p of pois){const d=man(S,p);if(d<STOP)o.push({d,k:p.t,n:'เข้า'+POIN[p.t]})}
 if(V().fuel<=0&&!o.some(p=>p.k==(C().en=='ev'?'E':'G')))return{k:'tow',n:'เรียกรถลาก ฿250'};
 return o.sort((a,b)=>a.d-b.d)[0]||null;
}
function tow(){const t=C().en=='ev'?'E':'G',p=pois.filter(p=>p.t==t).sort((a,b)=>man(a,S)-man(b,S))[0];force(250,'ค่ารถลาก');S.x=p.x-70;S.y=p.y;S.a=0;vx=vy=0;V().fuel=.12;addTime(30);snap();toast('ลากมาถึง'+p.n+' แถมพลังงานให้ 12%')}
function collapse(){
 failJob('งานถูกยกเลิก',.2);
 if(S.hunger<=0){force(400,'ค่ารักษาพยาบาล');S.hunger=55;S.energy=max(S.energy,50);addTime(150,1);vx=vy=0;open('msg',{t:'หิวจนเป็นลม',b:'พลเมืองดีพาส่งโรงพยาบาล จ่ายค่ารักษา ฿400 คราวหน้าแวะร้านข้าวก่อนนะ'})}
 else{const l=round(clamp(S.cash*.1,0,3000));if(l)force(l,'เงินหายตอนหลับข้างทาง');S.energy=50;addTime(300,1);S.hunger=max(12,S.hunger-15);vx=vy=0;open('msg',{t:'ง่วงจนหลับข้างทาง',b:'ตื่นมาอีกทีผ่านไปห้าชั่วโมง'+(l?' เงินสดหายไป '+baht(l)+' เก็บเงินไว้ในธนาคารปลอดภัยกว่า':'')})}
}

/* ---------- นำทาง ---------- */
function route(a,b){
 const sn=p=>{const ix=round(p.x/P),iy=round(p.y/P),dx=abs(p.x-ix*P),dy=abs(p.y-iy*P);if(dy<=dx){const c=clamp(floor(p.x/P),0,NX-1);return{x:p.x,y:iy*P,e:[[c,iy],[c+1,iy]],k:'h'+iy+c}}const c=clamp(floor(p.y/P),0,NY-1);return{x:ix*P,y:p.y,e:[[ix,c],[ix,c+1]],k:'v'+ix+c}};
 const A=sn(a),B=sn(b);if(A.k==B.k)return[[A.x,A.y],[B.x,B.y]];let best,bd=1e9;
 for(const e of A.e)for(const g of B.e){const d=abs(A.x-e[0]*P)+abs(A.y-e[1]*P)+(abs(e[0]-g[0])+abs(e[1]-g[1]))*P+abs(B.x-g[0]*P)+abs(B.y-g[1]*P);if(d<bd-1){bd=d;best=[e,g]}}
 const[e,g]=best,mid=A.k[0]=='h'?[g[0],e[1]]:[e[0],g[1]];return[[A.x,A.y],...[e,mid,g].map(q=>[q[0]*P,q[1]*P]),[B.x,B.y]];
}
const target=()=>S.job?(nav||(S.job.st?S.job.b:S.job.a)):nav;

/* ---------- วาดภาพ ---------- */
const cv=$('cv'),g=cv.getContext('2d',{alpha:false}),lc=document.createElement('canvas'),lg=lc.getContext('2d');let W=0,H=0,Z=1,dpr=1;
const cam={x:0,y:0,z:1};const snap=()=>{cam.x=S.x;cam.y=S.y};
function size(){dpr=min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;lc.width=max(1,W>>2);lc.height=max(1,H>>2);Z=clamp(Math.sqrt(W*H)/860,.62,1.5)}
addEventListener('resize',size);size();
const rr=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h);c.fill()};
const shade=(h,k)=>{const n=parseInt(h.slice(1),16),f=v=>clamp(round(k<0?v*(1+k):v+(255-v)*k),0,255);return`rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`},memo={},sh=(h,k)=>memo[h+k]||(memo[h+k]=shade(h,k));
const chunks=new Map(),CS=1.4;
function chunk(i,j){
 const k=i+','+j;let c=chunks.get(k);if(c){chunks.delete(k);chunks.set(k,c);return c}
 if(chunks.size>=30){const o=chunks.keys().next().value;c=chunks.get(o);chunks.delete(o)}else{c=document.createElement('canvas')}
 c.width=c.height=P*CS;const q=c.getContext('2d'),X=i*P-RW,Y=j*P-RW;q.setTransform(CS,0,0,CS,-X*CS,-Y*CS);
 q.fillStyle='#7fa964';q.fillRect(X,Y,P,P);
 const R='#5a5563',hx=i<NX?P:RW*2,hy=j<NY?P:RW*2;q.fillStyle=R;q.fillRect(X,Y,hx,RW*2);q.fillRect(X,Y,RW*2,hy);
 const mark=(vert)=>{q.save();if(vert){q.translate(i*P,j*P);q.rotate(Math.PI/2);q.scale(1,-1)}else q.translate(i*P,j*P);const a=RE+20,b=P-RE-20;q.fillStyle='#f2c230';q.fillRect(a,-2.6,b-a,1.8);q.fillRect(a,.9,b-a,1.8);q.fillStyle='#ece6ee';for(let s=0;s<9;s++){q.fillRect(RE-4,-51+s*12,15,6);q.fillRect(P-RE-11,-51+s*12,15,6)}q.fillRect(RE+16,vert?-RW:2,3.5,RW-2);q.fillRect(P-RE-19.5,vert?2:-RW,3.5,RW-2);q.fillStyle='#00000018';q.fillRect(RW,-30,P-2*RW,5);q.fillRect(RW,26,P-2*RW,5);q.restore()};
 if(i<NX)mark(0);if(j<NY)mark(1);
 const b=i<NX&&j<NY&&blocks[j*NX+i];
 if(b){const{x,y,z,t}=b,r=rng(i*31+j*7+3);
  if(t=='W'){const gr=q.createLinearGradient(x,y,x+z,y+z);gr.addColorStop(0,'#3f9e98');gr.addColorStop(1,'#2a7f8e');q.fillStyle=gr;q.fillRect(x,y,z,z);q.fillStyle='#ffffff30';for(let k=0;k<40;k++)rr(q,x+20+r()*(z-70),y+16+r()*(z-34),14+r()*26,2.5,2);q.fillStyle='#1f5f6e66';q.fillRect(x,y,z,16);q.fillStyle='#e9dfe6';q.fillRect(x-5,y-5,z+10,6);q.fillRect(x-5,y+z-1,z+10,6);q.fillStyle='#b9a9ad';q.fillRect(x-5,y,6,z);q.fillRect(x+z-1,y,6,z)}
  else{q.fillStyle='#b8a8a8';rr(q,x-3,y-3,z+6,z+6,16);q.fillStyle='#e2d5cb';rr(q,x,y,z,z,14);q.strokeStyle='#cbbab2';q.lineWidth=1;for(let k=18;k<z;k+=18){q.beginPath();q.moveTo(x+k,y);q.lineTo(x+k,y+20);q.moveTo(x+k,y+z-20);q.lineTo(x+k,y+z);q.moveTo(x,y+k);q.lineTo(x+20,y+k);q.moveTo(x+z-20,y+k);q.lineTo(x+z,y+k);q.stroke()}
   const lot={S:'#b5a7a3',C:'#8fb573',O:'#c9c0c8',M:'#d6cbd8',T:'#ecdcb4',K:'#7db45f',G:'#a9a4b0',E:'#a9b6c0',B:'#d6cce6',D:'#a9a4b0',H:'#92b878',F:'#c4a98f',R:'#9c9298',V:'#86b568'}[t];q.fillStyle=lot;rr(q,x+20,y+20,z-40,z-40,4);
   if(t=='K'){q.fillStyle='#e8d9b0';q.beginPath();q.ellipse(x+162,y+162,98,84,0,0,TAU);q.fill();q.fillStyle='#4fb0b4';q.beginPath();q.ellipse(x+162,y+162,80,66,.2,0,TAU);q.fill();q.fillStyle='#8fd3d0';q.beginPath();q.ellipse(x+146,y+146,38,20,.2,0,TAU);q.fill()}
   if(t=='C'||t=='V'){q.fillStyle='#fff';rr(q,x+186,y+(t=='V'?218:48),88,62,10);q.fillStyle='#4cc3d9';rr(q,x+191,y+(t=='V'?223:53),78,52,8)}
   if(t=='D'||t=='G'||t=='E'||t=='R'){q.fillStyle='#fff9';for(let k=0;k<6;k++)q.fillRect(x+44+k*46,y+(t=='R'?200:t=='D'?186:272),2,t=='D'?92:24)}
   if(t=='D'){const l=['old','eco','suv','taxi','van','lux'];l.slice(1).forEach((m,k)=>sprite(q,x+68+k*46,y+232,-Math.PI/2,CARS[m]))}
   q.fillStyle='#2a123838';for(const o of b.o)if(!o.tree&&!o.chedi){const a=o.H*190,d=o.H*140;q.beginPath();q.moveTo(o.x+o.w,o.y);q.lineTo(o.x+o.w+a,o.y+d);q.lineTo(o.x+o.w+a,o.y+o.h+d);q.lineTo(o.x+a,o.y+o.h+d);q.lineTo(o.x,o.y+o.h);q.lineTo(o.x+o.w,o.y+o.h);q.fill()}else{q.beginPath();q.ellipse(o.x+8,o.y+7,(o.q||26),(o.q||26)*.9,0,0,TAU);q.fill()}
  }}
 chunks.set(k,c);return c;
}
function sprite(c,x,y,a,m,o={}){
 c.save();c.translate(x,y);c.rotate(a);const col=o.c||m.c;
 if(m.k=='bike'){
  c.fillStyle='#2a123840';rr(c,-17,-3,38,14,7);c.fillStyle='#1c1722';rr(c,-20,-2.6,11,5.2,2.5);rr(c,10,-2.6,11,5.2,2.5);c.fillStyle=col;rr(c,-14,-4.5,27,9,4);c.fillStyle='#1c1722';rr(c,8,-9.5,2.6,19,1.3);c.fillStyle='#fff6c9';rr(c,14,-2,3,4,1);
  if(o.box){c.fillStyle='#0c8a5c';rr(c,-21,-9,15,18,2.5);c.fillStyle='#35b985';rr(c,-19,-7,11,14,2)}
  if(o.pax){c.fillStyle='#ffd21f';rr(c,-15,-7.5,9,15,4);c.fillStyle='#2a1a14';c.beginPath();c.arc(-10,0,4.7,0,TAU);c.fill()}
  c.fillStyle=o.shirt||'#d81b6a';rr(c,-6,-8.5,9,17,4);c.fillStyle='#e0a878';rr(c,2,-9,7,3,1.5);rr(c,2,6,7,3,1.5);c.fillStyle=o.helm||'#ffd21f';c.beginPath();c.arc(0,0,5.4,0,TAU);c.fill();c.fillStyle='#fff8';c.beginPath();c.arc(-1,-2,2,0,TAU);c.fill();
 }else{
  const L=m.l||56,w=m.w||26,h=L/2,q=w/2;c.fillStyle='#2a123848';rr(c,-h+3,-q+4,L,w,7);c.fillStyle='#1c1722';for(const s of[-h+8,h-17])for(const t of[-q-1.4,q-2.6])c.fillRect(s,t,9,4);
  c.fillStyle=col;rr(c,-h,-q,L,w,m.l?6:8);c.fillStyle='#ffffff38';rr(c,-h+3,-q+1.5,L-6,3,2);c.fillStyle='#00000022';rr(c,-h+3,q-4,L-6,3,2);
  c.fillStyle='#243048';rr(c,-h+7,-q+3.5,L-(m.l==66?14:21),w-7,5);c.fillStyle=col;rr(c,-h+14,-q+3.6,L-(m.l==66?26:36),w-7.2,3);c.fillStyle='#ffffff30';rr(c,-h+16,-q+5,L-42,3,2);
  c.fillStyle='#fff6c9';c.fillRect(h-4,-q+2,3,5);c.fillRect(h-4,q-7,3,5);c.fillStyle=o.br?'#ff2b2b':'#a31525';c.fillRect(-h+1,-q+2,2.5,6);c.fillRect(-h+1,q-8,2.5,6);
  if(m.taxiSign||o.sg){c.fillStyle='#fff';rr(c,-3,-6,6,12,1.5);c.fillStyle='#d81b6a';c.fillRect(-1,-4,2,8)}
 }c.restore()}
function tuk(c,n){c.save();c.translate(n.x,n.y);c.rotate(n.a);c.fillStyle='#2a123848';rr(c,-18,-8,42,22,6);c.fillStyle='#1c1722';rr(c,14,-3,9,6,2);c.fillStyle='#1857a8';rr(c,-21,-11,40,22,6);c.fillStyle='#ffd21f';rr(c,-18,-9,29,18,3);c.fillStyle='#d9a800';for(let k=0;k<4;k++)c.fillRect(-15+k*7,-9,1.5,18);c.restore()}
function building(o,night){
 const f=1+o.H,x=cam.x+(o.x-cam.x)*f,y=cam.y+(o.y-cam.y)*f,w=o.w*f,h=o.h*f;
 if(o.tree){const G=['#3f8a45','#52a04c','#2f7a4c'][o.r];g.fillStyle=sh(G,-.25);g.beginPath();g.arc((x+o.x)/2+2,(y+o.y)/2+2,o.q,0,TAU);g.fill();g.fillStyle=G;g.beginPath();g.arc(x,y,o.q,0,TAU);g.fill();g.fillStyle=sh(G,.2);g.beginPath();g.arc(x-o.q*.3,y-o.q*.3,o.q*.5,0,TAU);g.fill();return}
 if(o.chedi){for(let k=0;k<6;k++){const e=1+o.H*k*.35;g.fillStyle=k%2?'#ffe07a':'#d99a1c';g.beginPath();g.arc(cam.x+(o.x-cam.x)*e,cam.y+(o.y-cam.y)*e,34-k*6,0,TAU);g.fill()}return}
 const wall=(ax,ay,bx,by,cx,cy,dx,dy,k)=>{g.fillStyle=sh(o.c,k);g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.lineTo(cx,cy);g.lineTo(dx,dy);g.fill();const fl=round(o.H*42);if(fl<2||hypot(dx-ax,dy-ay)<5)return;g.strokeStyle=night?'#ffdf87':'#2a304a77';g.lineWidth=min(2.6,hypot(dx-ax,dy-ay)/fl*.55);g.setLineDash([6,5]);g.beginPath();for(let q=0;q<fl;q++){const t=(q+.55)/fl;g.moveTo(ax+(dx-ax)*t,ay+(dy-ay)*t);g.lineTo(bx+(cx-bx)*t,by+(cy-by)*t)}g.stroke();g.setLineDash([])};
 const X=o.x+o.w,Y=o.y+o.h,A=x+w,B=y+h;
 if(Y<cam.y)wall(o.x,Y,X,Y,A,B,x,B,-.28);if(o.y>cam.y)wall(o.x,o.y,X,o.y,A,y,x,y,-.1);if(X<cam.x)wall(X,o.y,X,Y,A,B,A,y,-.38);if(o.x>cam.x)wall(o.x,o.y,o.x,Y,x,B,x,y,-.16);
 g.save();g.translate(x,y);g.scale(f,f);const a=o.w,b=o.h,s=o.s;g.fillStyle=o.c;g.fillRect(0,0,a,b);
 const text=(t,fs,col='#fff')=>{g.fillStyle=col;g.font='600 '+fs+'px Mitr,"Noto Sans Thai",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,a/2,b/2+2,a-14)};
 if(s=='flat'||s=='tower'){g.fillStyle=sh(o.c,.35);g.fillRect(0,0,a,3);g.fillRect(0,0,3,b);g.fillStyle=sh(o.c,-.12);g.fillRect(5,5,a-10,b-10);g.fillStyle='#ece6ee';const n=o.r%3;g.fillRect(10,10,12,9);if(n)g.fillRect(a-24,b-22,13,10);g.fillStyle='#8d8794';g.fillRect(12,12,8,5);if(n==2){g.fillStyle='#4a90c2';g.beginPath();g.arc(a-16,17,6.5,0,TAU);g.fill();g.fillStyle='#8cc4e6';g.beginPath();g.arc(a-18,15,3,0,TAU);g.fill()}if(s=='tower'&&!o.tx){g.fillStyle=sh(o.c,-.3);g.fillRect(a/2-22,b/2-20,44,40);g.fillStyle=sh(o.c,.4);g.fillRect(a/2-18,b/2-16,36,32)}if(o.tx){text(o.tx,15,'#2a1238')}}
 else if(s=='glass'){g.fillStyle=sh(o.c,.3);g.beginPath();g.moveTo(0,0);g.lineTo(a,0);g.lineTo(0,b);g.fill();g.fillStyle=sh(o.c,-.25);g.fillRect(12,12,a-24,b-24);g.strokeStyle='#fffa';g.lineWidth=2;g.beginPath();g.arc(a/2,b/2,24,0,TAU);g.stroke();if(o.tx)text(o.tx,14)}
 else if(s=='mall'){g.fillStyle='#d81b6a';g.fillRect(16,16,a-32,b-32);g.fillStyle='#fff';g.fillRect(24,24,a-48,b-48);g.fillStyle='#8fd0dc';for(let k=0;k<5;k++)g.fillRect(38+k*41,36,32,44);text(o.tx,30,'#d81b6a')}
 else if(s=='temple'){const t=(m,c)=>{g.fillStyle=c;g.fillRect(m,m*1.3,a-2*m,b-2.6*m)};t(0,'#1f7a50');t(6,'#ffd45e');t(9,'#e8762c');t(20,'#1f7a50');t(24,'#f08a35');g.fillStyle='#00000026';g.fillRect(a/2,0,a/2,b);g.fillStyle='#ffe28a';g.fillRect(a/2-2.5,-6,5,b+12)}
 else if(s=='gable'){g.fillStyle='#b8492f';g.fillRect(-3,-3,a+6,b/2+3);g.fillStyle='#8f3422';g.fillRect(-3,b/2,a+6,b/2+3);g.fillStyle='#e08a6a';g.fillRect(-3,b/2-1.5,a+6,3)}
 else if(s=='tent'){g.fillStyle=sh(o.c,.25);g.beginPath();g.moveTo(0,0);g.lineTo(a,0);g.lineTo(a/2,b/2);g.fill();g.fillStyle=sh(o.c,-.2);g.beginPath();g.moveTo(a,b);g.lineTo(0,b);g.lineTo(a/2,b/2);g.fill();g.fillStyle=sh(o.c,-.1);g.beginPath();g.moveTo(a,0);g.lineTo(a,b);g.lineTo(a/2,b/2);g.fill()}
 else if(s=='saw'){for(let k=0;k<6;k++){g.fillStyle=k%2?'#8a4a0c':'#c06f22';g.fillRect(0,k*b/6,a,b/6)}text(o.tx,34)}
 else if(s=='solar'){g.fillStyle='#25406e';for(let k=0;k<4;k++)g.fillRect(8+k*27,8,23,b-16);g.strokeStyle='#6f93cf';g.lineWidth=1;g.strokeRect(8,b/2,a-16,.1)}
 else if(s=='canopy'){g.fillStyle='#fff';g.fillRect(6,6,a-12,b-12);g.fillStyle=o.c;g.fillRect(12,12,a-24,b-24);text(o.tx,34)}
 else if(s=='sign'||s=='sign2'){const d=s=='sign2';g.fillStyle=sh(o.c,.3);g.fillRect(0,0,a,5);g.fillStyle=d?'#262330':sh(o.c,-.25);g.fillRect(12,12,a-24,b-24);text(o.tx,b>100?38:22,d?'#ffd21f':'#fff')}
 g.restore()}
function render(t){
 const sp=hypot(vx,vy);cam.z+=((1-sp/1900)-cam.z)*.05;const k=Z*cam.z;cam.x+=(S.x+vx*.28-cam.x)*.12;cam.y+=(S.y+vy*.28-cam.y)*.12;
 const hw=W/2/k,hh=H/2/k,h=S.min/60,dark=h<5?1:h<6.5?1-(h-5)/1.5:h<17.7?0:h<19.3?(h-17.7)/1.6:1,night=dark>.5;
 g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#7fa964';g.fillRect(0,0,W,H);
 const M=[k*dpr,0,0,k*dpr,(W/2-cam.x*k)*dpr,(H/2-cam.y*k)*dpr];g.setTransform(...M);
 const i0=max(0,floor((cam.x-hw+RW)/P)),i1=min(NX,floor((cam.x+hw+RW)/P)),j0=max(0,floor((cam.y-hh+RW)/P)),j1=min(NY,floor((cam.y+hh+RW)/P)),vis=[];
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)g.drawImage(chunk(i,j),i*P-RW,j*P-RW,P+.6,P+.6);
 for(let j=max(0,j0-1);j<=min(NY-1,j1+1);j++)for(let i=max(0,i0-1);i<=min(NX-1,i1+1);i++)vis.push(blocks[j*NX+i]);
 // เรือหางยาวในคลอง
 for(const b of vis)if(b.t=='W'&&b.j%2==0){const u=((t*.02+b.j*.17)%1),y=b.y+30+u*(b.z-60),x=b.x+b.z*.5;g.fillStyle='#ffffff50';rr(g,x-5,y-50,10,34,5);g.fillStyle='#7a3f1a';g.beginPath();g.ellipse(x,y,9,26,0,0,TAU);g.fill();g.fillStyle='#e4572e';rr(g,x-7,y-13,14,24,3);g.fillStyle='#fff';rr(g,x-7,y-5,14,4,1)}
 const T=target();
 if(playing&&T){const p=route(S,T);g.strokeStyle='#ff2f86cc';g.lineWidth=9;g.lineJoin=g.lineCap='round';g.setLineDash([2,17]);g.lineDashOffset=calm?0:-t*34;g.beginPath();p.forEach((q,n)=>n?g.lineTo(...q):g.moveTo(...q));g.stroke();g.setLineDash([])}
 const zone=(p,c,lab,big)=>{if(abs(p.x-cam.x)>hw+80||abs(p.y-cam.y)>hh+80)return;const q=big?calm?1:1+sin(t*4)*.08:1;g.fillStyle=c+'55';g.beginPath();g.arc(p.x,p.y,(big?44:27)*q,0,TAU);g.fill();g.strokeStyle=c;g.lineWidth=big?5:3;g.stroke();if(lab){g.font='600 14px Mitr,sans-serif';g.textAlign='center';g.textBaseline='middle';const w=g.measureText(lab).width+16;g.fillStyle=c;rr(g,p.x-w/2,p.y+30,w,22,7);g.fillStyle='#fff';g.fillText(lab,p.x,p.y+42)}};
 if(playing){for(const p of pois)zone(p,POIC[p.t],POIN[p.t]);zone(HOMES[S.home],'#d81b6a','บ้านเรา')}
 if(T)zone(T,'#ff2f86','',1);
 for(const p of peds){const b=p.b;if(abs(b.x+162-cam.x)>hw+200||abs(b.y+162-cam.y)>hh+200)continue;const s=((p.t%4)+4)%4,e=floor(s),u=(s-e)*(b.z-20)+10,m=10,x=b.x+[u,b.z-m,b.z-u,m][e],y=b.y+[m,u,b.z-m,b.z-u][e];if(hypot(x-S.x,y-S.y)<26)continue;g.fillStyle='#2a123833';g.beginPath();g.arc(x+2,y+2,5.5,0,TAU);g.fill();g.fillStyle=p.c;g.beginPath();g.ellipse(x,y,e%2?6.5:4.2,e%2?4.2:6.5,0,0,TAU);g.fill();g.fillStyle=p.h;g.beginPath();g.arc(x,y,3.4,0,TAU);g.fill()}
 if(S.job&&!S.job.st){const p=S.job.a,x=p.x+(p.y%P>P-60?0:36),y=p.y+(p.y%P>P-60?-36:0);g.fillStyle=S.job.t=='food'?'#fff':'#ffd21f';g.beginPath();g.ellipse(x,y,9,6,0,0,TAU);g.fill();g.fillStyle='#e0a878';g.beginPath();g.arc(x+9,y-5+(calm?0:sin(t*9)*3),3,0,TAU);g.fill();g.fillStyle='#2a1a14';g.beginPath();g.arc(x,y,4.6,0,TAU);g.fill()}
 for(const n of npc){if(abs(n.x-cam.x)>hw+40||abs(n.y-cam.y)>hh+40)continue;if(n.k=='tuk')tuk(g,n);else sprite(g,n.x,n.y,n.a,{k:n.k,c:n.c},{shirt:'#4b6fa8',helm:n.c=='#f4f1ea'?'#e4572e':'#f4f1ea',sg:n.sg,br:n.v<20})}
 sprite(g,S.x,S.y,S.a,C(),{box:S.job?.t=='food'&&S.job.st,pax:S.job&&S.job.t!='food'&&S.job.st,br:brake||keys.Space||(!S.easy&&(keys.ArrowDown||keys.KeyS))});
 // ไฟจราจร
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)for(let d=0;d<4;d++){const D=DIR[d];if(!inb(i-D[0],j-D[1]))continue;const L=left(d),x=i*P-D[0]*(RW+3)+L[0]*(RW+9),y=j*P-D[1]*(RW+3)+L[1]*(RW+9),s=light(i,j,d);g.fillStyle='#1c1722';g.beginPath();g.arc(x,y,8.5,0,TAU);g.fill();g.fillStyle=['#35e08a','#ffd21f','#ff3b3b'][s];g.beginPath();g.arc(x,y,5.5,0,TAU);g.fill()}
 const os=[];for(const b of vis)for(const o of b.o){const dx=o.x+o.w/2-cam.x,dy=o.y+o.h/2-cam.y;if(abs(dx)-o.w/2>hw+30||abs(dy)-o.h/2>hh+30)continue;o.dd=max(abs(dx)-o.w/2,0)+max(abs(dy)-o.h/2,0);os.push(o)}
 os.sort((a,b)=>b.dd-a.dd);for(const o of os)building(o,night);
 // แสงกลางคืนและฝน
 const dk=max(dark*.62,S.rain?.2:0);
 if(dk>.02){const s=k/4;lg.setTransform(1,0,0,1,0,0);lg.globalCompositeOperation='source-over';lg.clearRect(0,0,lc.width,lc.height);lg.fillStyle=`rgba(${S.rain&&dark<.3?'52,56,86':'28,14,62'},${dk})`;lg.fillRect(0,0,lc.width,lc.height);
  if(dark>.25){lg.globalCompositeOperation='destination-out';lg.setTransform(s,0,0,s,lc.width/2-cam.x*s,lc.height/2-cam.y*s);
   const glow=(x,y,r,a)=>{const q=lg.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(0,0,0,${a})`);q.addColorStop(1,'rgba(0,0,0,0)');lg.fillStyle=q;lg.beginPath();lg.arc(x,y,r,0,TAU);lg.fill()},beam=(x,y,a,r,al)=>{lg.save();lg.translate(x,y);lg.rotate(a);const q=lg.createRadialGradient(10,0,0,10,0,r);q.addColorStop(0,`rgba(0,0,0,${al})`);q.addColorStop(1,'rgba(0,0,0,0)');lg.fillStyle=q;lg.beginPath();lg.moveTo(8,-6);lg.arc(10,0,r,-.42,.42);lg.lineTo(8,6);lg.fill();lg.restore()};
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){glow(i*P,j*P,130,.75);if(i<NX)glow((i+.5)*P,j*P,110,.6);if(j<NY)glow(i*P,(j+.5)*P,110,.6)}
   for(const n of npc)if(abs(n.x-cam.x)<hw+90&&abs(n.y-cam.y)<hh+90)beam(n.x,n.y,n.a,120,.6);beam(S.x,S.y,S.a,260,.95);glow(S.x,S.y,60,.7)}
  g.setTransform(dpr,0,0,dpr,0,0);g.drawImage(lc,0,0,W,H)}
 const du=clamp(1-abs(h-18)/1.2,0,1);g.setTransform(dpr,0,0,dpr,0,0);if(du){g.fillStyle=`rgba(255,120,60,${du*.2})`;g.fillRect(0,0,W,H)}
 if(S.rain&&!calm){g.strokeStyle='#dff0ff70';g.lineWidth=1.4;g.beginPath();for(let q=0;q<110;q++){const x=(q*137.5+t*90)%(W+60)-30,y=(q*211.3+t*(820+q%7*50))%(H+40)-20;g.moveTo(x,y);g.lineTo(x-4,y+17)}g.stroke()}
 if(playing&&T){const x=(T.x-cam.x)*k,y=(T.y-cam.y)*k,mx=W/2-34,my=H/2-34;if(abs(x)>mx||abs(y)>my){const a=Math.atan2(y,x),R=min(W,H)*.3;g.save();g.translate(W/2+cos(a)*R,H/2+sin(a)*R);g.rotate(a);g.fillStyle='#fff';g.beginPath();g.moveTo(24,0);g.lineTo(-14,-18);g.lineTo(-7,0);g.lineTo(-14,18);g.fill();g.fillStyle='#ff2f86';g.beginPath();g.moveTo(18,0);g.lineTo(-9,-12);g.lineTo(-3,0);g.lineTo(-9,12);g.fill();g.restore()}}
 if(joy){g.fillStyle='#2a123855';g.beginPath();g.arc(joy.ox,joy.oy,58,0,TAU);g.fill();g.fillStyle='#ffd21f';g.beginPath();g.arc(joy.ox+joy.x*50,joy.oy+joy.y*50,25,0,TAU);g.fill()}
}
const mc=$('mm'),m2=mc.getContext('2d');
function mini(){const s=min(380/(NX*P+140),300/(NY*P+140)),o=70*s;m2.setTransform(1,0,0,1,0,0);m2.fillStyle='#fff';m2.fillRect(0,0,380,300);m2.setTransform(s,0,0,s,o,o);for(const b of blocks){m2.fillStyle=b.t=='W'?'#5cb8bd':b.t=='K'?'#9ccb7f':POIC[b.t]||'#ddd0dc';m2.fillRect(b.x-14,b.y-14,b.z+28,b.z+28)}
 const T=target();if(T){m2.strokeStyle='#ff2f86';m2.lineWidth=46;m2.lineJoin='round';m2.beginPath();route(S,T).forEach((q,n)=>n?m2.lineTo(...q):m2.moveTo(...q));m2.stroke();m2.fillStyle='#ff2f86';m2.beginPath();m2.arc(T.x,T.y,95,0,TAU);m2.fill();m2.fillStyle='#fff';m2.beginPath();m2.arc(T.x,T.y,42,0,TAU);m2.fill()}
 const h=HOMES[S.home];m2.fillStyle='#d81b6a';m2.beginPath();m2.moveTo(h.x-90,h.y-60);m2.lineTo(h.x,h.y-160);m2.lineTo(h.x+90,h.y-60);m2.fill();m2.fillRect(h.x-62,h.y-62,124,80);
 m2.save();m2.translate(S.x,S.y);m2.rotate(S.a);m2.fillStyle='#fff';m2.beginPath();m2.moveTo(150,0);m2.lineTo(-100,-105);m2.lineTo(-100,105);m2.fill();m2.fillStyle='#2a1238';m2.beginPath();m2.moveTo(110,0);m2.lineTo(-76,-70);m2.lineTo(-76,70);m2.fill();m2.restore()}

/* ---------- HUD ---------- */
const hm=m=>String(floor(m/60)%24).padStart(2,'0')+':'+String(floor(m%60)).padStart(2,'0');
const setT=(i,t)=>{const e=$(i);if(e.textContent!==t)e.textContent=t};
const setH=(e,h)=>{if(e._h!==h){e._h=h;e.innerHTML=h}};
let act=null;
function hud(){
 const v=V(),c=C();setT('cash',baht(S.cash));setT('sub','ฝาก '+baht(S.bank)+(S.loan+S.shark>0?' หนี้ '+baht(S.loan+S.shark):''));setT('day','วันที่ '+S.day+(S.rain?' ฝนตก':''));setT('time',hm(S.min));setT('kmh',String(round(hypot(vx,vy)*.28)));
 setH($('bars'),[['food',S.hunger,'ความอิ่ม'],['bed',S.energy,'แรง'],[c.en,v.fuel*100,c.en=='ev'?'แบต':'น้ำมัน'],['fix',v.cond,'สภาพรถ']].map(([i,n,l])=>`<div class="bar${n<20?' low':''}" role="img" aria-label="${l} ${round(n)}%"><svg class="i"><use href="#s-${i}"/></svg><i><u style="width:${round(n)}%"></u></i><span class="num">${round(n)}%</span></div>`).join(''));
 const j=S.job,T=target();
 if(j){const l=j.due-now();setH($('job'),`<h3>${j.st?'ไปส่ง':'ไปรับ'}ที่ ${(j.st?j.b:j.a).n}</h3><p>${JT[j.t].n} ${j.t=='food'?j.it:j.who} <b>${baht(j.pay)}</b></p><p class="${l<0?'dn':''}">${l<0?'สายแล้ว '+round(-l):'เหลือ '+round(l)} นาที, อีก ${(man(S,j.st?j.b:j.a)/KM).toFixed(1)} กม.</p>${hold>0?`<div id="prog"><u style="width:${round(hold*100)}%"></u></div>`:''}`)}
 else setH($('job'),nav?`<h3>นำทางไป ${nav.n}</h3><p>อีก ${(man(S,nav)/KM).toFixed(1)} กม.</p>`:`<h3>ยังไม่มีงาน</h3><p>เปิดมือถือเพื่อเลือกงาน ตอนนี้มี ${offers.length} งานรออยู่</p><p id="hint" class="note">กดลูกศรไปทิศที่ต้องการ, Space เบรก, E เข้าร้าน, J มือถือ</p>`);
 act=near();$('act').hidden=!act;if(act)setT('actb',act.n);mini();
}

/* ---------- หน้าต่าง ---------- */
const TABS=[['jobs','งาน'],['nav','นำทาง'],['cars','รถของฉัน'],['money','การเงิน'],['goal','เป้าหมาย'],['help','วิธีเล่น']];
const li=(b,s,btn='')=>`<div class="li"><div><b>${b}</b><small>${s}</small></div><div class="b">${btn}</div></div>`;
const bt=(a,t,o='')=>`<button data-a="${a}" ${o}>${t}</button>`;
const pays=c=>['food','ride','taxi'].filter(t=>c[t]).map(t=>JT[t].n+' ×'+c[t]).join(', ');
const enn=c=>c.en=='ev'?'ไฟฟ้า ชาร์จเต็ม '+baht(c.full):'น้ำมัน เต็มถัง '+baht(c.full);
const vrow=(m,s,b)=>`<div class="li v"><canvas width="184" height="140" data-m="${m}"></canvas><div><b>${CARS[m].n}</b><small>${s}</small></div><div class="b">${b}</div></div>`;
const garage=sell=>S.veh.map((v,i)=>{const c=CARS[v.m];return vrow(v.m,`ค่าแรง ${pays(c)}<br>${c.en=='ev'?'แบต':'น้ำมัน'} ${round(v.fuel*100)}%, สภาพ ${round(v.cond)}%`,(i==S.cur?bt('','กำลังขับ','disabled'):bt('use:'+i,'ขับคันนี้','class="go"'+(S.job?' disabled':'')))+(sell&&S.veh.length>1&&i!=S.cur?bt('sell:'+i,'ขาย '+baht(worth(v))):''))}).join('');
const worth=v=>round(CARS[v.m].price*(.35+v.cond/100*.25));
const debt=()=>`<div class="big"><div>เงินสด<b>${baht(S.cash)}</b></div><div>เงินฝาก<b class="up">${baht(S.bank)}</b></div><div>หนี้ธนาคาร<b class="${S.loan>0?'dn':''}">${baht(S.loan)}</b></div><div>เครดิต<b>${S.credit}</b></div></div>`;
const fixCost=v=>max(20,round((100-v.cond)/100*(CARS[v.m].price*.06+250)));
const VIEW={
 jobs(){return{t:'งานใกล้ตัว',s:`เรตติ้ง ${S.rating.toFixed(2)} ดาว, ส่งแล้ว ${S.jobs} งาน${surge()>1?', ช่วงนี้ค่างาน ×'+surge().toFixed(2):''}`,h:S.job?li('งานที่กำลังทำ',`${JT[S.job.t].n} จาก ${S.job.a.n} ไป ${S.job.b.n} ได้ ${baht(S.job.pay)}`,bt('cancel','ยกเลิกงาน'))+'<p class="note">ยกเลิกแล้วเรตติ้งลด 0.15 ดาว เรตติ้งต่ำค่างานจะน้อยลง</p>':offers.map(o=>li(`${JT[o.t].n} <span class="up num">${baht(o.pay)}</span>`,`${o.t=='food'?o.it+' ให้':''}${o.who}<br>รับที่ ${o.a.n} ห่าง ${(man(S,o.a)/KM).toFixed(1)} กม.<br>ส่งที่ ${o.b.n} ระยะ ${o.km.toFixed(1)} กม. ภายใน ${o.lim} นาที`,bt('take:'+o.id,'รับงาน','class="go"'))).join('')+`<p class="note">งานที่ขึ้นมาตรงกับ${C().n}ที่ขับอยู่ (${pays(C())})</p>`}},
 nav(){return{t:'นำทาง',s:'เลือกที่หมาย ระบบจะพาไปแห่งที่ใกล้ที่สุด',h:(S.job&&nav?li('กลับไปทำงาน','นำทางไปจุดรับส่งของงานปัจจุบัน',bt('nav:job','นำทาง','class="go"')):'')+Object.entries(POIN).map(([t,n])=>{const p=closest(t);return li(n,`${p.n} ห่าง ${(man(S,p)/KM).toFixed(1)} กม.`,bt('nav:'+t,'นำทาง'))}).join('')+li('บ้านเรา',`${HOMES[S.home].n} ห่าง ${(man(S,HOMES[S.home])/KM).toFixed(1)} กม.`,bt('nav:home','นำทาง'))}},
 cars(){return{t:'รถของฉัน',s:`มี ${S.veh.length} คัน จอดได้ ${HOMES[S.home].slots} คัน`,h:S.veh.map((v,i)=>vrow(v.m,`ค่าแรง ${pays(CARS[v.m])}<br>${enn(CARS[v.m])}, วิ่งได้ ${CARS[v.m].range} กม.<br>พลังงาน ${round(v.fuel*100)}%, สภาพ ${round(v.cond)}%`,i==S.cur?'<b class="up">กำลังขับ</b>':'')).join('')+'<p class="note">สลับรถได้ที่บ้านหรือโชว์รูม</p>'}},
 money(){const r=min(3000-S.shark,3000);return{t:'การเงิน',s:'ฝาก ถอน และกู้ธนาคาร ต้องไปที่ธนาคาร',h:debt()+li('เงินกู้นอกระบบ',`ค้างอยู่ ${baht(S.shark)} กู้ได้ทันทีไม่เกิน ฿3,000 แต่ดอกเบี้ยวันละ 10%`,bt('shark:1000','กู้ ฿1,000',r<1000?'disabled':'')+(S.shark>0?bt('sharkpay','คืน '+baht(min(S.shark,max(0,S.cash))),S.cash<1?'disabled':'class="go"'):''))+'<h3>รายการล่าสุด</h3>'+(S.log.slice(0,20).map(l=>li(l[2],`วันที่ ${l[0]} เวลา ${hm(l[1])}`,`<b class="num ${l[3]>0?'up':'dn'}">${l[3]>0?'+':''}${baht(l[3])}</b>`)).join('')||'<p>ยังไม่มีรายการ</p>')}},
 goal(){return{t:'เป้าหมายชีวิต',s:`รายได้จากงานสะสม ${baht(S.earned)}`,h:GOALS.map(q=>li(q[1],q[3]?'รางวัล '+baht(q[3]):'จบเกมแบบสวยงาม',S.done[q[0]]?`<b class="up">สำเร็จวันที่ ${S.done[q[0]]}</b>`:'<span class="note">ยังไม่สำเร็จ</span>')).join('')}},
 help(){return{t:'วิธีเล่น',s:'เกมหยุดเวลาทุกครั้งที่เปิดหน้าต่าง',h:`<h3>ขับรถ</h3><p>${S.easy?'กดปุ่มลูกศรบนจอหรือบนคีย์บอร์ดค้างไว้ รถจะไปทิศนั้น กดล่วงหน้าได้ รถจะเลี้ยวให้เองที่แยกถัดไป ชิดเลนซ้ายให้ และจอดในวงกลมรับส่งให้เอง ปล่อยปุ่มแล้วรถจะหยุด':'ลูกศรขึ้นคือคันเร่ง ลงคือเบรกและถอย ซ้ายขวาคือหักเลี้ยว'}</p><div class="row">${bt('easy:1','ขับง่าย',S.easy?'class="go" aria-pressed="true"':'aria-pressed="false"')}${bt('easy:','บังคับพวงมาลัยเอง',S.easy?'aria-pressed="false"':'class="go" aria-pressed="true"')}</div><p style="margin-top:10px">Space เบรก, E เข้าร้าน, J เปิดมือถือ หรือลากนิ้วบนถนนแทนปุ่มลูกศรก็ได้</p><h3>ทำงาน</h3><p>เลือกงานในมือถือ ขับตามเส้นประสีชมพู แล้วจอดในวงกลม ส่งทันเวลาและไม่ชนจะได้ 5 ดาวพร้อมทิป ช่วงเช้า เที่ยง เย็น ดึก และฝนตก ค่างานสูงขึ้น</p><h3>ดูแลตัวเองกับรถ</h3><p>หิวหรือง่วงมากรถจะวิ่งช้า ถ้าหมดหลอดจะเสียเงินเยอะ รถน้ำมันเติมที่ปั๊ม รถไฟฟ้าชาร์จที่สถานีซึ่งถูกกว่าแต่ใช้เวลา ฝ่าไฟแดงอาจโดนปรับ</p><h3>เงิน</h3><p>ทุกเที่ยงคืนจะคิดค่าเช่า ดอกเบี้ยเงินฝาก และตัดผ่อนหนี้ 3% ค้างผ่อนสามงวดติดธนาคารจะยึดรถหรือบ้าน</p><p class="note">เกมบันทึกเองในเบราว์เซอร์เครื่องนี้ ย้ายเครื่องหรือล้างข้อมูลเบราว์เซอร์แล้วเซฟจะหาย</p>`}},
 G(){const v=V(),c=C();if(c.en=='ev')return{t:'ปั๊มน้ำมัน',s:'',h:`<p>${c.n} เป็นรถไฟฟ้า ต้องไปสถานีชาร์จ</p>`+bt('nav:E','นำทางไปสถานีชาร์จ','class="go"')};const f=1-v.fuel,m=clamp(S.cash/c.full,0,f);return{t:'ปั๊มน้ำมัน',s:`${c.n} เหลือ ${round(v.fuel*100)}% เงินสด ${baht(S.cash)}`,h:li('เติมเต็มถัง',`วิ่งได้ ${c.range} กม.`,bt('fuel:'+f,baht(Math.ceil(f*c.full)),'class="go"'+(f<.01?' disabled':'')))+li('เติมครึ่งถัง','เพิ่ม 50%',bt('fuel:.5',baht(c.full*.5),f<.5?'disabled':''))+li('เติมเท่าที่มีเงิน',`ได้ ${round(m*100)}%`,bt('fuel:'+m,baht(m*c.full),m<.01?'disabled':''))}},
 E(){const v=V(),c=C();if(c.en!='ev')return{t:'สถานีชาร์จ',s:'',h:`<p>${c.n} ใช้น้ำมัน ต้องไปปั๊ม</p>`+bt('nav:G','นำทางไปปั๊มน้ำมัน','class="go"')};return{t:'สถานีชาร์จ',s:`${c.n} แบต ${round(v.fuel*100)}% เงินสด ${baht(S.cash)}`,h:[.5,.8,1].map(p=>{const f=p-v.fuel;return li(`ชาร์จถึง ${p*100}%`,f>0?`ใช้เวลา ${round(chT(v.fuel,p))} นาที`:'แบตเกินระดับนี้แล้ว',bt('charge:'+p,f>0?baht(max(1,f*c.full)):'พอแล้ว',f<=.005?'disabled':'class="go"'))}).join('')+'<p class="note">ช่วง 80 ถึง 100% ชาร์จช้ากว่าปกติ ถ้ามีงานค้างอยู่เวลาจะเดินต่อ</p>'}},
 F(){return{t:'ร้านข้าว',s:`อิ่ม ${round(S.hunger)}% แรง ${round(S.energy)}% เงินสด ${baht(S.cash)}`,h:MENU.map((m,i)=>li(m[0],`อิ่มเพิ่ม ${m[2]}%${m[4]?`, แรงเพิ่ม ${m[4]}%`:''}, ใช้เวลา ${m[3]} นาที`,bt('eat:'+i,baht(m[1]),'class="go"'))).join('')}},
 B(){const L=loanLimit(),r=max(0,L-S.loan);return{t:'ธนาคารออมทรัพย์สุข',s:'ดอกเบี้ยฝาก 0.3% ต่อวัน ดอกเบี้ยกู้ 1% ต่อวัน',h:debt()+`<h3>จำนวนเงิน</h3><input id="amt" type="number" inputmode="numeric" min="1" aria-label="จำนวนเงิน" value="${amt}"><div class="row" style="margin:8px 0">${[500,1000,5000,20000].map(n=>bt('amt:'+n,baht(n))).join('')}</div><div class="row">${bt('dep','ฝาก','class="go"')}${bt('wd','ถอน')}${bt('loan','กู้เงิน','class="yel"')}${bt('repay','คืนเงินกู้')}</div><div class="row" style="margin-top:8px">${bt('depall','ฝากทั้งหมด')}${bt('wdall','ถอนทั้งหมด')}${bt('repayall','ปิดหนี้')}</div><p style="margin-top:12px">กู้เพิ่มได้อีก <b>${baht(r)}</b> วงเงินรวม ${baht(L)} จ่ายตรงทุกวันเครดิตขึ้น วงเงินก็ขึ้นตาม${S.loan>0?` งวดหน้าประมาณ ${baht(min(S.loan*1.01,max(100,S.loan*.0303)))}`:''}</p>`}},
 D(){return{t:'โชว์รูมรถ',s:`เงินสด ${baht(S.cash)} จอดได้ ${S.veh.length}/${HOMES[S.home].slots} คัน`,h:'<h3>รถใหม่</h3>'+Object.entries(CARS).map(([m,c])=>vrow(m,`ค่าแรง ${pays(c)}<br>${enn(c)}, วิ่ง ${c.range} กม.<br>เร็วสุด ${round(c.top*.28)} กม./ชม.`,bt('buy:'+m,baht(c.price),'class="go"')+(c.price>=7000?bt('fin:'+m,'ดาวน์ '+baht(c.price*.25)):''))).join('')+`<p class="note">ผ่อนรถ: ดาวน์ 25% ที่เหลือเข้าหนี้ธนาคาร ต้องมีเครดิต 580 ขึ้นไป และหนี้รวมไม่เกิน ${baht(finLimit())} (เพิ่มตามรายได้)</p><h3>รถที่มี</h3>`+garage(1)}},
 H(){return{t:'สำนักงานขายบ้าน',s:`เงินสด ${baht(S.cash)} ตอนนี้อยู่${HOMES[S.home].n}`,h:HOMES.slice(1).map((h,k)=>{const i=k+1,p=homeP(i);return li(`${h.n} ${baht(h.price)}`,`${h.d}<br>จอดรถได้ ${h.slots} คัน ค่าน้ำค่าไฟวันละ ${baht(h.day)}`,i==S.home?'<b class="up">บ้านของเรา</b>':i<S.home?'':bt('home:'+i,(S.home?'จ่ายเพิ่ม ':'')+baht(p),'class="go"')+bt('hfin:'+i,'ดาวน์ '+baht(p*.3)))}).join('')+`<p class="note">ย้ายบ้านใหม่ หักราคาบ้านเดิมให้ 80%<br>กู้ซื้อบ้าน: ดาวน์ 30% เครดิต 640 ขึ้นไป และหนี้รวมไม่เกิน ${baht(finLimit()*2)}</p>`}},
 R(){const v=V();return{t:'อู่ช่างเอก',s:`${C().n} สภาพ ${round(v.cond)}% เงินสด ${baht(S.cash)}`,h:li('ซ่อมให้เหมือนใหม่','ใช้เวลา 40 นาที สภาพรถต่ำกว่า 25% รถจะวิ่งช้า',bt('fix',v.cond>99?'ยังดีอยู่':baht(fixCost(v)),v.cond>99?'disabled':'class="go"'))}},
 home(){const h=HOMES[S.home],ok=S.min>=1080||S.min<300||S.energy<40;return{t:h.n,s:h.d,h:li('นอนถึงหกโมงเช้า',ok?`แรงกลับมา ${h.rest}%${h.ch?' และชาร์จรถไฟฟ้าทุกคันจนเต็ม':''}`:'ยังไม่ง่วง นอนได้หลัง 18:00 น. หรือเมื่อแรงต่ำกว่า 40%',bt('sleep','นอน','class="go"'+(ok&&!S.job?'':' disabled')))+(S.job?'<p class="note">ส่งงานให้เสร็จก่อนถึงจะนอนหรือสลับรถได้</p>':'')+'<h3>โรงรถ</h3>'+garage(0)}},
 day(d){return{t:'สรุปก่อนขึ้นวันที่ '+S.day,s:`รับ ${baht(d.inn)} จ่าย ${baht(d.out)}`,h:d.L.map(l=>li(l[0],'',l[1]?`<b class="num ${l[1]>0?'up':'dn'}">${l[1]>0?'+':''}${baht(l[1])}</b>`:'')).join('')+debt()+bt('close','ขับต่อ','class="go"')}},
 msg(d){return{t:d.t,s:'',h:`<p>${d.b}</p>`+bt('close','ตกลง','class="go"')}},
 win(){return{t:'ถึงฝั่งฝันแล้ว',s:`ใช้เวลา ${S.day} วัน ส่งไป ${S.jobs} งาน`,h:`<p>จากมอไซค์เก่าหนึ่งคัน วันนี้มีคฤหาสน์ริมคลองและไม่เป็นหนี้ใคร จะขับต่อก็ได้ เมืองนี้ยังหิวอยู่เสมอ</p>`+bt('close','ขับต่อ','class="go"')}}
};
let amt=1000,sd=null;
const chT=(a,b)=>(max(0,min(b,.8)-a)*50)+(max(0,b-max(a,.8))*110);
const closest=t=>pois.filter(p=>p.t==t).sort((a,b)=>man(S,a)-man(S,b))[0],homeP=i=>HOMES[i].price-HOMES[S.home].price*.8;
function open(k,d){sheet=k;sd=d;for(const q in keys)keys[q]=false;kd=[];padOff();joy=null;brake=false;if(k=='jobs')tickOffers();draw();$('body').scrollTop=0;$('shx').focus({preventScroll:true})}
function draw(){const v=VIEW[sheet](sd);$('wrap').hidden=false;$('sh').textContent=v.t;$('ss').textContent=v.s;const tb=TABS.some(t=>t[0]==sheet);$('tabs').hidden=!tb;$('tabs').innerHTML=tb?TABS.map(t=>bt('tab:'+t[0],t[1],t[0]==sheet?'class="on" aria-current="page"':'')).join(''):'';const y=$('body').scrollTop;$('body').innerHTML=v.h;$('body').scrollTop=y;$('body').querySelectorAll('canvas[data-m]').forEach(c=>{const q=c.getContext('2d'),m=CARS[c.dataset.m];q.translate(92,70);q.scale(m.k=='bike'?3.4:2.5,m.k=='bike'?3.4:2.5);sprite(q,0,0,-.35,m)});if(playing)hud()}
function close(){sheet=null;$('wrap').hidden=true;save();cv.focus({preventScroll:true});if(playing){hud();if(S.hunger<=0||S.energy<=0)collapse()}}
const swap=i=>{S.cur=i;vx=vy=0;offers=[];tickOffers()};
const ACT={
 easy(v){S.easy=!!v},
 close,tab:k=>open(k),take:accept,cancel(){failJob('ยกเลิกงานแล้ว',.15);tickOffers()},
 nav(t){nav=t=='job'?null:t=='home'?{...HOMES[S.home]}:closest(t);close()},
 use(i){swap(+i);toast('เปลี่ยนมาขับ '+C().n)},
 sell(i){i=+i;const w=worth(S.veh[i]),n=CARS[S.veh[i].m].n;S.veh.splice(i,1);if(i<S.cur)S.cur--;gain(w,'ขาย '+n)},
 fuel(f){f=+f;if(spend(Math.ceil(f*C().full-1e-6),'เติมน้ำมัน')){V().fuel=min(1,V().fuel+f);addTime(4)}},
 charge(p){p=+p;const f=p-V().fuel;if(spend(max(1,round(f*C().full)),'ชาร์จไฟ')){const t=chT(V().fuel,p);V().fuel=p;addTime(t);toast('ชาร์จถึง '+round(p*100)+'% แล้ว','good')}},
 eat(i){const m=MENU[i];if(S.hunger>97&&!m[4])return toast('อิ่มมากแล้ว');if(spend(m[1],m[0])){addTime(m[3]);S.hunger=min(100,S.hunger+m[2]);S.energy=min(100,S.energy+(m[4]||0))}},
 fix(){if(spend(fixCost(V()),'ซ่อมรถ')){V().cond=100;addTime(40)}},
 amt(n){amt=+n},
 dep(){const n=val();if(n&&n<=S.cash){S.cash-=n;S.bank+=n;toast('ฝาก '+baht(n),'good')}else toast('เงินสดไม่พอ','bad')},
 wd(){const n=val();if(n&&n<=S.bank){S.bank-=n;S.cash+=n;toast('ถอน '+baht(n),'good')}else toast('เงินฝากไม่พอ','bad')},
 depall(){const n=max(0,floor(S.cash));S.cash-=n;S.bank+=n},wdall(){S.cash+=S.bank;S.bank=0},
 loan(){const n=val();if(n&&S.loan+n<=loanLimit()){S.loan+=n;S.cash+=n;toast('ได้เงินกู้ '+baht(n),'good')}else toast('เกินวงเงินกู้','bad')},
 repay(){pay(val())},repayall(){pay(S.loan)},
 shark(n){if(S.shark+ +n<=3000){S.shark+=+n;S.cash+=+n}},
 sharkpay(){const n=min(S.shark,max(0,S.cash));S.shark-=n;S.cash-=n;if(S.shark<1)S.shark=0},
 buy(m){room()&&spend(CARS[m].price,'ซื้อ '+CARS[m].n)&&got(m)},
 fin(m){const p=CARS[m].price;if(!room()||!fin(p*.75,580,finLimit()))return;if(spend(p*.25,'ดาวน์ '+CARS[m].n)){S.loan+=p*.75;got(m)}},
 home(i){i=+i;if(spend(homeP(i),'ซื้อ'+HOMES[i].n))moved(i)},
 hfin(i){i=+i;const p=homeP(i);if(!fin(p*.7,640,finLimit()*2))return;if(spend(p*.3,'ดาวน์'+HOMES[i].n)){S.loan+=p*.7;moved(i)}},
 sleep(){const h=HOMES[S.home],m=S.min<360?360-S.min:1800-S.min;S.hunger=max(12,S.hunger-m*.04);S.energy=h.rest;if(h.meal)S.hunger=100;if(h.ch)S.veh.forEach(v=>{if(CARS[v.m].en=='ev')v.fuel=1});offers=[];sheet=null;addTime(m,1);if(!sheet)close();tickOffers();beep(523,.2);beep(659,.2,.15)}
};
const val=()=>{amt=max(0,floor(+$('amt').value||0));return amt};
const pay=n=>{n=min(n,S.loan);if(n<=0)return toast('ไม่มีหนี้ให้คืน');if(n>S.cash)return toast('เงินสดไม่พอ','bad');S.cash-=n;S.loan-=n;if(S.loan<1){S.loan=0;S.missed=0}log(-n,'คืนเงินกู้')};
const room=()=>S.job?(toast('ส่งงานให้เสร็จก่อนซื้อรถ','bad'),false):S.veh.length<HOMES[S.home].slots||(toast('ที่จอดรถเต็ม ขายรถหรือซื้อบ้านใหญ่ขึ้นก่อน','bad'),false);
const fin=(n,cr,lim)=>S.credit<cr?(toast('เครดิตไม่ถึง '+cr,'bad'),false):S.loan+n>lim?(toast('หนี้รวมจะเกินวงเงิน '+baht(lim)+' ทำงานเพิ่มอีกหน่อย','bad'),false):true;
const got=m=>{S.veh.push({m,fuel:1,cond:100});swap(S.veh.length-1);toast('ได้ '+CARS[m].n+' แล้ว! คันเก่าส่งกลับบ้านให้','good');beep(660,.1);beep(990,.2,.1)};
const moved=i=>{S.home=i;toast('ยินดีด้วย ได้'+HOMES[i].n+'แล้ว','good');beep(660,.1);beep(990,.2,.1)};
$('wrap').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled||!b.dataset.a)return;const[k,a]=b.dataset.a.split(':'),was=sheet;ACT[k](a);goals();if(sheet&&sheet==was&&k!='tab')draw();save()});
$('shx').onclick=()=>close();
$('phone').onclick=()=>open('jobs');
const enter=()=>{if(!act)return;act.k=='tow'?tow():open(act.k)};
$('actb').onclick=enter;
$('mute').onclick=()=>{muted=!muted;$('mute').textContent='เสียง: '+(muted?'ปิด':'เปิด');$('mute').setAttribute('aria-pressed',muted);cv.focus()};
addEventListener('keydown',e=>{
 if(sheet){if(e.code=='Escape'){e.preventDefault();close()}else if(e.code=='Tab'){const f=[...$('sheet').querySelectorAll('button:not(:disabled),input')],i=f.indexOf(document.activeElement);if(e.shiftKey?i<=0:i==f.length-1){e.preventDefault();f[e.shiftKey?f.length-1:0].focus()}}return}
 if(!playing||e.ctrlKey||e.metaKey||e.altKey)return;
 if(/^(Arrow|Space)/.test(e.code)&&!(e.code=='Space'&&e.target.tagName=='BUTTON'))e.preventDefault();
 keys[e.code]=true;if(e.repeat)return;const ad=ARW[e.code];if(ad!=null)kd=[...kd.filter(d=>d!=ad),ad];if(e.code=='KeyE')enter();if(e.code=='KeyJ'||e.code=='KeyP')open('jobs')});
addEventListener('keyup',e=>{keys[e.code]=false;const d=ARW[e.code];if(d!=null)kd=kd.filter(x=>x!=d)});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;joy=null;brake=false;kd=[];padOff()});
cv.addEventListener('pointerdown',e=>{if(!playing||sheet||joy)return;audio();cv.focus();try{cv.setPointerCapture(e.pointerId)}catch(x){}joy={id:e.pointerId,ox:e.clientX,oy:e.clientY,x:0,y:0,m:0}});
cv.addEventListener('pointermove',e=>{if(!joy||joy.id!=e.pointerId)return;let x=(e.clientX-joy.ox)/50,y=(e.clientY-joy.oy)/50,m=hypot(x,y);if(m>1){x/=m;y/=m;m=1}joy.x=x;joy.y=y;joy.m=m});
function padOff(){pad.d=-1;pad.x=pad.y=0;pad.id=null;for(const b of $('pad').children)b.classList.remove('on')}
const padAt=e=>{const b=$('pad').getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,m=hypot(x,y);let d=-1;pad.x=pad.y=0;if(m>16){d=abs(x)>abs(y)?(x>0?0:2):(y>0?1:3);pad.x=abs(x)>m*.38?sign(x):0;pad.y=abs(y)>m*.38?sign(y):0}pad.d=d;[...$('pad').children].forEach((b,i)=>b.classList.toggle('on',S.easy?i==d:[pad.x>0,pad.y>0,pad.x<0,pad.y<0][i]))};
$('pad').addEventListener('pointerdown',e=>{if(!playing||sheet||pad.id!=null)return;e.preventDefault();audio();pad.id=e.pointerId;try{$('pad').setPointerCapture(e.pointerId)}catch(x){}padAt(e)});
$('pad').addEventListener('pointermove',e=>{if(pad.id===e.pointerId)padAt(e)});
for(const t of['pointerup','pointercancel','lostpointercapture'])$('pad').addEventListener(t,e=>{if(pad.id===e.pointerId)padOff()});
$('pad').addEventListener('contextmenu',e=>e.preventDefault());
const jup=e=>{if(joy?.id==e.pointerId)joy=null};cv.addEventListener('pointerup',jup);cv.addEventListener('pointercancel',jup);
for(const[t,v]of[['pointerdown',true],['pointerup',false],['pointercancel',false],['pointerleave',false]])$('brake').addEventListener(t,()=>{brake=v});
$('brake').addEventListener('contextmenu',e=>e.preventDefault());

/* ---------- ลูปหลัก ---------- */
let last=0,hudT=0,saveT=0,offT=0;
function step(dt){
 clk+=dt;for(const n of npc)stepNpc(n,dt);for(const p of peds)p.t+=p.v*dt;
 if(!playing)return;
 drive(dt);addTime(dt*2);if(sheet)return;
 const j=S.job;
 if(j){const p=j.st?j.b:j.a;if(man(S,p)<STOP&&hypot(vx,vy)<28){hold+=dt/.8;if(hold>=1)jobStep()}else hold=0;if(S.job&&now()>j.due+60)failJob('สายเกินไป ลูกค้ายกเลิกงาน',.3)}
 if(nav&&man(S,nav)<STOP)nav=null;
 if(S.hunger<=0||S.energy<=0)collapse();
 offT+=dt;if(offT>3){offT=0;tickOffers()}
}
let warn={};
function frame(ms){
 const t=ms/1000,dt=min(.05,t-last||0);last=t;
 if(!sheet){step(dt);if(playing)for(const[k,v,m]of[['h',S.hunger,'หิวแล้ว แวะร้านข้าวหน่อย'],['e',S.energy,'ง่วงแล้ว กลับบ้านนอนหรือซื้อกาแฟ'],['f',V().fuel*100,C().en=='ev'?'แบตใกล้หมด หาที่ชาร์จ':'น้ำมันใกล้หมด หาปั๊ม']]){if(v<20&&!warn[k]){warn[k]=1;toast(m,'bad');beep(330,.15)}if(v>30)warn[k]=0}}
 render(t);
 if(ac&&engG){const s=hypot(vx,vy),on=playing&&!sheet&&!muted;engG.gain.setTargetAtTime(on?(C().en=='ev'?.012:.03)+s/9000:0,ac.currentTime,.08);eng.type=C().en=='ev'?'sine':'sawtooth';eng.frequency.setTargetAtTime(C().en=='ev'?180+s*1.6:(C().k=='bike'?62:44)+(s%130)*.35+s*.16,ac.currentTime,.05)}
 if(playing&&!sheet){hudT+=dt;if(hudT>.1){hudT=0;hud()}saveT+=dt;if(saveT>5){saveT=0;save()}}
 requestAnimationFrame(frame);
}
function begin(isNew){audio();if(isNew){S=fresh();offers=[];nav=null}for(const n of npc)for(let q=0;q<60&&hypot(n.x-S.x,n.y-S.y)<170;q++){n.i=floor(random()*NX);n.j=floor(random()*(NY+1));n.d=0;seg(n);n.t=random()*n.len;pose(n)}playing=true;$('start').hidden=true;$('hudall').hidden=false;snap();tickOffers();hud();save();cv.focus();if(isNew)open('help')}
$('bstart').onclick=()=>begin(!saved);
let sure=0;$('bnew').onclick=()=>{if(!sure){sure=1;$('bnew').textContent='กดอีกครั้งเพื่อลบเซฟเดิม';return}begin(true)};
function boot(d){
 let ok=d&&d.S&&load(d.S);if(!ok)try{ok=load(JSON.parse(localStorage.getItem(KEY)))}catch(e){}
 saved=!!ok;if(saved){$('bstart').textContent='เล่นต่อวันที่ '+S.day;$('bnew').hidden=false}snap();
 if(ok&&d&&d.playing){begin(false)}
 requestAnimationFrame(frame);
}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({S,playing}));
if(location.hash=='#dev')window.dev={get S(){return S},step,ACT,open,close,tickOffers,get offers(){return offers},VIEW,HOMES,CARS,pois,snap,npc,rollover,get sheet(){return sheet},joy(v){joy=v},pad,hud,route,target,tow,V};
hot?.ready?hot.ready(boot):boot(hot?.data);
}
