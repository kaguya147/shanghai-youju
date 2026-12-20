const names='外滩 豫园 老街 机会 城隍庙 南站 田子坊 命运 新天地 淮海路 监狱 徐家汇 武康路 机会 衡山路 虹桥站 静安寺 维修 南京路 人民广场 停车 多伦路 命运 甜爱路 鲁迅园 上海站 北外滩 机会 四川路 白玉兰 入狱 陆家嘴 金茂 命运 正大广场 浦东站 世博园 维修 前滩 滴水湖'.split(' ')
const namesEn=[
  'The Bund','Yu Garden','Old Street','Chance','City God Temple','South Station','Tianzifang','Fortune','Xintiandi','Huaihai Rd',
  'Jail','Xujiahui','Wukang Rd','Chance','Hengshan Rd','Hongqiao Station','Jing’an Temple','Repairs','Nanjing Rd','People’s Square',
  'Parking','Duolun Rd','Fortune','Tian’ai Rd','Lu Xun Park','Shanghai Station','North Bund','Chance','Sichuan Rd','Magnolia Plaza',
  'Go to Jail','Lujiazui','Jin Mao Tower','Fortune','Super Brand Mall','Pudong Station','Expo Park','Repairs','Qiantan','Dishui Lake'
]
const sets=[[1,2,4],[6,8,9],[11,12,14],[16,18,19],[21,23,24],[26,28,29],[31,32,34],[36,38,39],[5,15,25,35]]
const zone=i=>sets.findIndex(a=>a.includes(i)),price=i=>zone(i)<0?0:zone(i)===8?2000:1000+300*zone(i)+sets[zone(i)].indexOf(i)*100
const roles=['小少爷','旗袍小姐','小老板','留洋学生','小记者','摩登女郎']
const rolesEn=['Young Gentleman','Qipao Lady','Entrepreneur','Exchange Student','Reporter','Modern Lady']
const englishName=player=>player.name===roles[player.id]?rolesEn[player.id]:player.name
function cleanName(name,id){
  const safe=String(name ?? '').replace(/[<>&"'\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,'').trim()
  return Array.from(safe).slice(0,24).join('')||roles[id]
}
const defaults={seats:4,cpu:3,level:1,cash:15000,bonus:2000,minutes:0,rounds:0,seconds:0,full:true,even:true,auction:true,trade:true,loan:true,freeze:true,interest:10,resale:50,double:true,again:true,triple:true,bail:true,exact:false,pool:true,events:true}
const events=[['外滩摄影展获奖',800],['错过末班车',-300],['老字号订单',1200],['店铺漏水',-600],['码头分红',900],['电车包场',-400],['商会奖励',650],['进口税单',-700],['电影节红利',1000],['台风停业',-800],['街区市集',500],['社区募捐',-350],['花园派对',-550],['银行结息',450],['剧院分成',750],['车辆维修',-500]]
const eventsEn=['Bund photo exhibition prize','Missed the last train','Heritage shop order','Leaking storefront',
  'Dock dividends','Private tram charter','Chamber of Commerce award','Import duty','Film festival profits','Typhoon closure',
  'Neighborhood market','Community fundraiser','Garden party','Bank interest','Theater profits','Vehicle repairs']
function addLog(g,zh,en){
  g.logsEn=[en,...(g.logsEn||g.logs)].slice(0,60)
  g.logs=[zh,...g.logs].slice(0,60)
}
const rnd=n=>Math.floor(Math.random()*n),owned=(g,j)=>names.map((_,i)=>i).filter(i=>g.h[i]?.o===j)
const stages=['空地','1 栋房','2 栋房','3 栋房','4 栋房','红旅馆'],rates=[.2,.45,.8,1.15,1.6,2.4]
function rent(g,i,l=g.h[i]?.l||0){
let b=g.h[i],n=sets[zone(i)].filter(x=>g.h[x]&&g.h[x].o===b?.o).length
if(b?.pledge&&g.r.freeze)return 0
return zone(i)===8?400*2**Math.max(0,n-1):Math.round(price(i)*rates[l]*(g.r.double&&n===3?2:1))}
const worth=(g,j)=>g.p[j].out?0:g.p[j].m+owned(g,j).reduce((s,i)=>s+price(i)*(1+g.h[i].l/2-(g.h[i].pledge?.5:0)),0)
function person(name,id,bot,r){return {name,id,bot,m:r.cash,pos:0,jail:0,out:false}}
function create(r,name,id,mode,code){
let p=[person(name,id,false,r)]
for(let k=1;k<(mode==='room'?1:r.seats);k++){let z=(id+k)%6;p.push(person(roles[z],z,k>=r.seats-r.cpu,r))}
return {p,r,mode,code,h:Array(40).fill(null),logs:[],phase:mode==='room'?'wait':'roll',t:0,round:1,v:1,start:Date.now(),stamp:Date.now(),pot:0,streak:0}}
function action(g,i){
let b=g.h[i],u=g.p[g.t],r=g.r,a=[],p=price(i),l=b?.l
if(b?.o!==g.t||!['roll','debt'].includes(g.phase))return a
let street=sets[zone(i)].map(x=>g.h[x]),all=street.every(x=>x?.o===g.t),mine=street.filter(x=>x?.o===g.t),open=zone(i)===8||mine.every(x=>!x.l)
if(b.pledge){let n=Math.round(p/2*(1+r.interest/100));if(u.m>=n)a.push(['redeem','赎回',-n]);return a}
if(zone(i)<8){
if((!r.full||all)&&!mine.some(x=>x.pledge)&&l<5&&u.m>=p/2&&(!r.even||mine.every(x=>x.l>=l)))a.push(['build',l===4?'升级旅馆':'建第 '+(l+1)+' 栋房',-p/2])
if(l&&(!r.even||mine.every(x=>x.l<=l)))a.push(['sell',l===5?'旅馆退回四栋房':'出售一栋房',Math.floor(p*r.resale/200)])}
if(open&&r.loan)a.push(['loan','抵押',p/2])
if(!l&&(!r.full||open))a.push(['bank','售回银行',p/2])
return a}
function next(g){
g.phase='roll';g.offered=false
if(g.p.filter(x=>!x.out).length<=1){g.phase='end';return}
if(g.extra&&!g.p[g.t].out){g.extra=false;return}
g.extra=false;g.streak=0
do{g.t=(g.t+1)%g.p.length;if(!g.t){if(g.r.rounds&&g.round>=g.r.rounds){g.phase='end';return}g.round++}}while(g.p[g.t].out)}
function act(g,a){
let [cmd,x,y]=a.split(':'),i=Number(x),j=g.t,u=g.p[j],p=g.p,r=g.r,h=g.h,b=h[i],log=(zh,en)=>addLog(g,u.name+' · '+zh,englishName(u)+' · '+en)
const end=()=>{if(u.m<0)g.phase='debt';else next(g)}
const jail=()=>{u.pos=10;u.jail=1;g.extra=false;log('进入监狱','Went to jail');next(g)}
if(g.phase==='wait'){if(cmd==='start'&&p.length===r.seats-r.cpu){while(p.length<r.seats&&p.filter(v=>v.bot).length<r.cpu){let id=roles.findIndex((_,k)=>!p.some(v=>v.id===k));p.push(person(roles[id],id,true,r))}g.start=Date.now();g.phase='roll'}return}
if(g.phase==='trade'){
let q=g.offer
if(cmd==='accept'){h[q.i].o=q.from;u.m+=q.n;p[q.from].m-=q.n;log('售出'+names[q.i]+' +'+q.n,'Sold '+namesEn[q.i]+' +'+q.n)}else if(cmd==='reject')log('拒绝报价','Declined the offer');else return
g.t=q.from;g.phase='roll';return}
if(g.phase==='auction'){
let q=g.sale
if(cmd==='bid'&&u.m>=q.n+100){q.n+=100;q.top=j;log('出价 '+q.n,'Bid '+q.n)}
else if(cmd==='pass')q.left=q.left.filter(k=>k!==j)
else return
let choices=q.left.filter(k=>k!==q.top&&p[k].m>=q.n+100)
if(choices.length){do g.t=(g.t+1)%p.length;while(!choices.includes(g.t));return}
if(q.top>=0){h[q.i]={o:q.top,l:0};p[q.top].m-=q.n;addLog(g,p[q.top].name+' 拍得'+names[q.i]+' −'+q.n,englishName(p[q.top])+' won '+namesEn[q.i]+' −'+q.n)}
g.t=q.from;next(g);return}
if(g.phase==='buy'){
i=u.pos
if(cmd==='buy'&&u.m>=price(i)){u.m-=price(i);h[i]={o:j,l:0};log('买下'+names[i]+' −'+price(i),'Bought '+namesEn[i]+' −'+price(i))}
else if(cmd==='pass'){
let left=p.map((_,k)=>k).filter(k=>k!==j&&!p[k].out&&p[k].m>=100)
if(r.auction&&left.length){g.sale={i,from:j,n:0,top:-1,left};g.t=left[0];g.phase='auction';return}}
else return
next(g);return}
if(!['roll','debt'].includes(g.phase))return
let opt=action(g,i).find(v=>v[0]===cmd)
if(opt){
u.m+=opt[2];if(cmd==='build')b.l++;if(cmd==='sell')b.l--;if(cmd==='bank')h[i]=null;if(cmd==='loan'||cmd==='redeem')b.pledge=cmd==='loan'
let amount=(opt[2]>0?'+':'')+opt[2]
log(names[i]+' '+opt[1]+' '+amount,namesEn[i]+' · '+({build:b?.l===5?'Upgraded to a hotel':'Built a house',sell:'Sold a building',bank:'Sold to the bank',loan:'Mortgaged',redeem:'Redeemed'})[cmd]+' '+amount);if(g.phase==='debt'&&u.m>=0)next(g);return}
if(g.phase==='debt'){
if(cmd==='out'){if(g.credit!=null)p[g.credit].m+=u.m;owned(g,j).forEach(k=>h[k]=null);u.m=0;u.out=true;log('破产离场','Went bankrupt');next(g)}return}
if(cmd==='offer'&&r.trade&&!g.offered&&b&&b.o!==j&&!b.pledge&&Number.isSafeInteger(+y)&&+y>0&&+y<=u.m&&(zone(i)===8||sets[zone(i)].every(k=>!h[k]?.l))){
g.offer={i,n:+y,from:j};g.t=b.o;g.offered=true;g.phase='trade';log('求购'+names[i]+' ¥'+y,'Offered ¥'+y+' for '+namesEn[i]);return}
if(cmd==='bail'&&u.jail&&r.bail&&u.m>=500){u.m-=500;u.jail=0;log('保释 −500','Posted bail −500');return}
if(cmd!=='roll')return
g.credit=null;g.event=null;g.eventEn=null;g.dice=[1+rnd(6),1+rnd(6)];g.lastRoll=g.v+1;let [d,e]=g.dice,s=d+e
g.motion={j,from:u.pos,steps:0}
if(u.jail){if(d!==e&&u.jail<3){u.jail++;log('未掷出同点，留在监狱','No doubles. Stayed in jail.');next(g);return}u.jail=0;log('出狱','Left jail')}
else if(d===e){if(++g.streak===3&&r.triple){jail();return}g.extra=r.again}
if(u.pos+s>=40){let n=r.bonus*(r.exact&&u.pos+s===40?2:1);u.m+=n;log('经过外滩 +'+n,'Passed the Bund +'+n)}
g.motion.steps=s;i=u.pos=(u.pos+s)%40;b=h[i];log('前进 '+s+' 格 · '+names[i],'Moved '+s+' spaces · '+namesEn[i])
if(i===30){jail();return}
if(price(i)){
if(!b){g.phase='buy';return}
if(b.o!==j){let n=rent(g,i);u.m-=n;p[b.o].m+=n;g.credit=b.o;log('付给'+p[b.o].name+' 租金 '+n,'Paid '+englishName(p[b.o])+' rent '+n)}}
else if(i===20&&r.pool){u.m+=g.pot;log('停车奖励 +'+g.pot,'Parking jackpot +'+g.pot);g.pot=0}
else if(i===17||i===37){let n=300+owned(g,j).length*100;u.m-=n;if(r.pool)g.pot+=n;log('维修费 −'+n,'Repair fee −'+n)}
else if(r.events&&['机会','命运'].includes(names[i])){let card=rnd(8)+(i===7||i===22||i===33?8:0),[title,n]=events[card],amount=(n>0?'+':'')+n;g.event=names[i]+' · '+title+' '+amount;g.eventEn=namesEn[i]+' · '+eventsEn[card]+' '+amount;u.m+=n;if(n<0&&r.pool)g.pot-=n;log(g.event,g.eventEn)}
end()}
function ai(g,timeout=false){
let j=g.t,u=g.p[j],l=g.r.level
if(g.phase==='trade')return !timeout&&g.offer.n>=price(g.offer.i)*(1+l*.25)?'accept':'reject'
if(g.phase==='auction')return !timeout&&g.sale.n+100<=Math.min(u.m,price(g.sale.i)*(.65+.25*l))?'bid':'pass'
if(g.phase==='buy')return !timeout&&u.m>=price(u.pos)+[2000,700,100][l]?'buy':'pass'
let a=owned(g,j).flatMap(i=>action(g,i).map(v=>[v[0]+':'+i,v[2]]))
if(g.phase==='debt')return a.find(v=>v[1]>=0)?.[0]||'out'
if(!timeout&&u.m>3000){let step=a.find(v=>/build|redeem/.test(v[0]));if(step)return step[0]}
return 'roll'}
function due(g){
if(['wait','end'].includes(g.phase))return ''
let t=Date.now()-g.stamp
if(g.r.minutes&&Date.now()-g.start>=g.r.minutes*60000)return 'end'
if(g.p[g.t].bot&&t>450)return ai(g)
if(g.r.seconds&&t>g.r.seconds*1000)return ai(g,true)
return ''}
function request(msg,read,save){
let {a,code,key,name,id,r,v}=msg
if(!/^[a-f0-9]{32}$/.test(key)||!Number.isInteger(id)||!roles[id])throw Error('身份无效')
name=cleanName(name,id)
if(a==='new'){
if(!r||typeof r!=='object')throw Error('规则错误')
for(let k in defaults)if(typeof defaults[k]!==typeof r[k]||typeof r[k]==='number'&&(!Number.isSafeInteger(r[k])||r[k]<0||r[k]>999999))throw Error('规则错误')
if(r.seats<2||r.seats>6||r.level>2||r.interest>100||r.resale>100)throw Error('设置超出限制')
r.cpu=Math.min(r.cpu,r.seats-2)
do code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);while(read(code))
save(code,{keys:[key],g:create(r,name,id,'room',code)})}
if(!/^[0-9]{6}$/.test(code))throw Error('请输入六位房间码')
let room=read(code)
if(!room)throw Error('找不到房间')
let {keys,g}=room,j=keys.indexOf(key),changed=false
if(j<0){
if(a!=='join')throw Error('身份无效')
if(g.phase!=='wait'||g.p.length>=g.r.seats-g.r.cpu)throw Error('房间已满或已开始')
if(g.p.some(v=>v.id===id)){let old=id;id=roles.findIndex((_,k)=>!g.p.some(v=>v.id===k));if(name===roles[old])name=roles[id]}
j=keys.push(key)-1;g.p.push(person(name,id,false,g.r));changed=true}
else if(!['join','new','resume'].includes(a)){
if(a==='start'&&j!==0)throw Error('只有房主可以开始对局')
let auto=due(g)
if(auto==='end'){g.phase='end';changed=true}
else if(auto||a!=='poll'&&v===g.v&&g.t===j&&g.phase!=='end'){
let check=JSON.stringify(g);act(g,auto||a)
if(JSON.stringify(g)===check)throw Error('操作无效，请检查规则和余额')
changed=true}}
if(changed){g.v++;g.stamp=Date.now();save(code,room)}
return {g,seat:j}}

if(typeof module==='object'&&module.exports)module.exports={defaults,request}
