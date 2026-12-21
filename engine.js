const names='外滩 豫园 老街 机会 城隍庙 南站 田子坊 命运 新天地 淮海路 监狱 徐家汇 武康路 机会 衡山路 虹桥站 静安寺 维修 南京路 人民广场 停车 多伦路 命运 甜爱路 鲁迅园 上海站 北外滩 机会 四川路 白玉兰 入狱 陆家嘴 金茂 命运 正大广场 浦东站 世博园 维修 前滩 滴水湖'.split(' ')
const namesEn=[
  'The Bund','Yu Garden','Old Street','Chance','City God Temple','South Station','Tianzifang','Fortune','Xintiandi','Huaihai Rd',
  'Jail','Xujiahui','Wukang Rd','Chance','Hengshan Rd','Hongqiao Station','Jing’an Temple','Repairs','Nanjing Rd','People’s Square',
  'Parking','Duolun Rd','Fortune','Tian’ai Rd','Lu Xun Park','Shanghai Station','North Bund','Chance','Sichuan Rd','Magnolia Plaza',
  'Go to Jail','Lujiazui','Jin Mao Tower','Fortune','Super Brand Mall','Pudong Station','Expo Park','Repairs','Qiantan','Dishui Lake'
]
// Two new stops per side. Keep existing districts and saved deeds together.
const newIndex=i=>i+2*Math.floor(i/10)+(i%10>=5?1:0)
const stops=[
  [5,'东方明珠','Pearl Tower'],[11,'上海中心','Shanghai Tower'],[17,'上海博物馆','SH Museum'],
  [23,'米哈游','miHoYo'],[29,'哔哩哔哩','Bilibili'],[35,'鹰角网络','Hypergryph'],
  [41,'机会','Chance'],[47,'命运','Fortune']
]
for(const [i,zh,en] of stops){
  names.splice(i,0,zh)
  namesEn.splice(i,0,en)
}
for(const [i,zh,en] of [[8,'结婚','Wedding'],[26,'离婚','Divorce'],[41,'法院','Court'],[47,'彩票','Lottery']]){
  names[i]=zh
  namesEn[i]=en
}
function migrateBoard(game){
  if(game.h.length!==40)return game
  const lots=Array(names.length).fill(null)
  game.h.forEach((lot,i)=>lots[newIndex(i)]=lot)
  game.h=lots
  for(const player of game.p)player.pos=newIndex(player.pos)
  if(game.sale)game.sale.i=newIndex(game.sale.i)
  if(game.offer)game.offer.i=newIndex(game.offer.i)
  if(game.motion)game.motion.from=newIndex(game.motion.from)
  return game
}
const sets=[[1,2,4],[6,8,9],[11,12,14],[16,18,19],[21,23,24],[26,28,29],[31,32,34],[36,38,39],[5,15,25,35]].map(group=>group.map(newIndex))
sets.push([5,11,17],[23,29,35])
const zone=i=>sets.findIndex(a=>a.includes(i)),price=i=>zone(i)<0?0:zone(i)===8?2000:1000+300*zone(i)+sets[zone(i)].indexOf(i)*100
const roles=['绯铃','雾弦','小葵','晴空','青岚','橙律']
const rolesEn=['Rin','Gen','Aoi','Sora','Ran','Ritsu']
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
const extraCards=[
  ['东方明珠夜景摄影入选','Night photo selected',950],
  ['上海中心观景台包场','Sky deck rental',-650],
  ['博物馆联展稿费','Museum illustration fee',850],
  ['外滩灯光秀临时改道','Light show detour',-260],
  ['动漫展摊位大卖','Convention booth sold out',1250],
  ['手办运输破损','Figure damaged in transit',-450],
  ['游戏原声音乐会返场','Game concert encore',900],
  ['赶制漫展服装','Rush costume order',-580],
  ['黄浦江游船抽奖','River cruise raffle',700],
  ['错过高铁改签','Train rebooking',-320],
  ['独立游戏试玩奖','Indie game demo award',1350],
  ['同人画册加印','Art book reprint',-500],
  ['街区夜市分成','Night market per property',g=>300+150*owned(g,g.t).length],
  ['房屋防台加固','Storm protection per building',g=>-200-80*owned(g,g.t).reduce((n,i)=>n+g.h[i].l,0)],
  ['粉丝应援会','Fan meetup per player',g=>180*g.p.filter(p=>!p.out).length],
  ['音乐节场地布置','Festival setup per round',g=>-250-50*Math.min(g.round,12)],
  ['婚礼策划酬金','Wedding planner fee',1680],
  ['共享资产 · 每人分红','Shared assets · each receives',g=>200+50*g.h.filter(Boolean).length],
  ['合伙开店 · 你与下家各得','Joint shop · you and the next player each receive',600],
  ['纪念日 · 订购鲜花','Anniversary bouquet',-280]
]
for(const [zh,en,value] of extraCards){
  events.push([zh,value])
  eventsEn.push(en)
}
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
// Stable holding indexes. All amounts are simulated game currency per unit.
// Columns: Chinese, English, gain min/max, loss chance (%), loss min/max.
const funds=[
  ['房地产','Real estate',520,760,35,350,800],
  ['二次元产业','Anime',550,980,40,400,950],
  ['人工智能','AI',600,1200,45,500,1100],
  ['化石能源','Fossil energy',540,900,42,400,1000],
  ['新能源','Clean energy',560,1050,43,450,1050],
  ['美国','US',520,630,25,250,650],
  ['英国','UK',525,660,27,275,675],
  ['德国','Germany',510,600,23,225,600],
  ['韩国','South Korea',525,690,29,275,700],
  ['日本','Japan',505,580,22,200,575],
  ['印度','India',550,760,32,325,800],
  ['新加坡','Singapore',500,570,20,200,550]
]
function payIncome(g){
  const payouts=funds.map(([, ,gainMin,gainMax,lossChance,lossMin,lossMax])=>
    rnd(100)<lossChance ? -(lossMin+rnd(lossMax-lossMin+1)) : gainMin+rnd(gainMax-gainMin+1))
  for(const player of g.p){
    if(player.out||!player.funds?.some(Boolean))continue
    const income=player.funds.reduce((sum,count,k)=>sum+count*payouts[k],0)
    player.m+=income
    const change=(income>0?'+':'')+income
    addLog(g,player.name+' · 本轮投资净收益 '+change,englishName(player)+' · Net investment return '+change)
  }
}
function clearMarriage(g,j){
  const partner=g.p[j].spouse
  if(partner!=null)delete g.p[partner].spouse
  delete g.p[j].spouse
}
function divorce(g,j){
  const k=g.p[j].spouse
  const pair=rnd(2)?[j,k]:[k,j]
  const total=worth(g,j)+worth(g,k)
  const remaining=[Math.floor(total/2),Math.ceil(total/2)]
  const items=[]
  for(const id of pair){
    const player=g.p[id]
    for(const [field,prices] of [['units',markets.map((_,i)=>exitValue(g,i))],['funds',funds.map(()=>1000)]]){
      const counts=player[field]||[]
      player[field]=prices.map(()=>0)
      counts.forEach((count,index)=>{
        for(let n=0;n<count;n++)items.push({value:prices[index],give:who=>g.p[who][field][index]++})
      })
    }
  }
  g.h.forEach((lot,i)=>{
    if(!lot)return
    if(pair.includes(lot.o)){
      if(pair.includes(lot.investor))delete lot.investor
      const value=price(i)*(1+lot.l/2-(lot.pledge?0.5:0)-(lot.investor!=null?0.25:0))
      items.push({value,give:who=>lot.o=who,sell:()=>{
        if(lot.investor!=null)g.p[lot.investor].m+=price(i)/4
        g.h[i]=null
      }})
    }else if(pair.includes(lot.investor)){
      items.push({value:price(i)/4,give:who=>lot.investor=who,sell:()=>{
        delete lot.investor

      }})
    }
  })
  // Allocate in random order. Convert indivisible surplus to its settlement value.
  while(items.length){
    const item=items.splice(rnd(items.length),1)[0]
    let side=rnd(2)
    if(remaining[side]<item.value)side=1-side
    if(remaining[side]>=item.value){
      item.give(pair[side])
      remaining[side]-=item.value
    }else item.sell?.()
  }
  pair.forEach((id,index)=>g.p[id].m=remaining[index])
  clearMarriage(g,j)
}
function targets(g){
  return g.p.map((_,i)=>i).filter(i=>i!==g.t&&!g.p[i].out&&(g.phase==='court'||g.p[i].spouse==null))
}
const markets=[
  ['JPY',10000,490],['USD',100,710],['EUR',100,780]
]
const quote=(game,k)=>game.fx?.[k]??markets[k][2]
const exitValue=(game,k)=>Math.floor(quote(game,k)*0.98)
function moveMarkets(game){
  game.fx=markets.map(([,units,base],k)=>{
    const next=Math.round(quote(game,k)*(94+rnd(13))/100)
    return Math.min(base*2,Math.max(base/2,next))
  })
}
function portfolio(game,j){
  const foreign=(game.p[j].funds||[]).reduce((sum,count)=>sum+count*1000,0)+markets.reduce((sum,_,k)=>sum+exitValue(game,k)*(game.p[j].units?.[k]||0),0)
  return game.h.reduce((total,lot,i)=>{
    if(lot?.investor==null)return total
    const share=price(i)/4
    return total+(lot.investor===j?share:lot.o===j?-share:0)
  },foreign)
}
function canInvest(game,i){
  const lot=game.h[i]
  return game.phase==='roll'&&lot&&lot.o!==game.t&&!lot.pledge&&lot.investor==null
}
function payRent(game,i){
  const lot=game.h[i],payer=game.p[game.t],amount=rent(game,i)
  const dividend=lot.investor==null?0:Math.floor(amount/4)
  if(dividend)game.p[lot.investor].m+=dividend
  payer.m-=amount
  game.p[lot.o].m+=amount-dividend
  game.credit=lot.o
  game.rentSplit=dividend&&lot.investor!==game.t?{investor:lot.investor,amount,dividend}:null
  return {amount,dividend}
}
const worth=(g,j)=>g.p[j].out?0:g.p[j].m+portfolio(g,j)+owned(g,j).reduce((s,i)=>s+price(i)*(1+g.h[i].l/2-(g.h[i].pledge?.5:0)),0)
function person(name,id,bot,r){return {name,id,bot,m:r.cash,pos:0,jail:0,out:false}}
function create(r,name,id,mode,code){
let p=[person(name,id,false,r)]
for(let k=1;k<(mode==='room'?1:r.seats);k++){let z=(id+k)%6;p.push(person(roles[z],z,k>=r.seats-r.cpu,r))}
return {p,r,mode,code,h:Array(names.length).fill(null),logs:[],phase:mode==='room'?'wait':'roll',t:0,round:1,v:1,start:Date.now(),stamp:Date.now(),pot:0,streak:0}}
function action(g,i){
let b=g.h[i],u=g.p[g.t],r=g.r,a=[],p=price(i),l=b?.l
if(b?.o!==g.t||!['roll','debt'].includes(g.phase))return a
let street=sets[zone(i)].map(x=>g.h[x]),all=street.every(x=>x?.o===g.t),mine=street.filter(x=>x?.o===g.t),open=zone(i)===8||mine.every(x=>!x.l)
if(b.pledge){let n=Math.round(p/2*(1+r.interest/100));if(u.m>=n)a.push(['redeem','赎回',-n]);return a}
if(zone(i)!==8){
if(g.phase==='roll'&&(!r.full||all)&&!mine.some(x=>x.pledge)&&l<5&&u.m>=p/2&&(!r.even||mine.every(x=>x.l>=l)))a.push(['build',l===4?'升级旅馆':'建第 '+(l+1)+' 栋房',-p/2])
if(l&&(!r.even||mine.every(x=>x.l<=l)))a.push(['sell',l===5?'旅馆退回四栋房':'出售一栋房',Math.floor(p*r.resale/200)])}
if(open&&r.loan)a.push(['loan','抵押',p/2])
if(!l&&(!r.full||open))a.push(['bank','售回银行',p/2-(b.investor==null?0:p/4)])
return a}
function finishMarketSettlement(g){
  const debtor=g.p.findIndex(player=>!player.out&&player.m<0)
  if(debtor>=0){
    g.t=debtor
    g.phase='debt'
    return
  }
  delete g.settlingMarket
  g.t=g.p.findIndex(player=>!player.out)
  if(g.p.filter(player=>!player.out).length<=1||g.r.rounds&&g.round>=g.r.rounds){
    g.t=Math.max(g.t,0)
    g.phase='end'
    return
  }
  g.round++
  moveMarkets(g)
  g.phase='roll'
}
function next(g){
if(g.settlingMarket){finishMarketSettlement(g);return}
if(g.courtTurn!=null){
  g.t=g.courtTurn
  delete g.courtTurn
}
g.phase='roll';g.offered=false
if(g.p.filter(x=>!x.out).length<=1){g.phase='end';return}
if(g.extra&&!g.p[g.t].out){g.extra=false;return}
g.extra=false;g.streak=0
do{
  g.t=(g.t+1)%g.p.length
  if(!g.t){
    g.credit=null
    g.rentSplit=null
    payIncome(g)
    g.settlingMarket=true
    finishMarketSettlement(g)
    return
  }
}while(g.p[g.t].out)}
function act(g,a){
let [cmd,x,y]=a.split(':'),i=Number(x),j=g.t,u=g.p[j],p=g.p,r=g.r,h=g.h,b=h[i],log=(zh,en)=>addLog(g,u.name+' · '+zh,englishName(u)+' · '+en)
const end=()=>{if(u.m<0)g.phase='debt';else next(g)}
const jail=()=>{u.pos=12;u.jail=1;g.extra=false;log('进入监狱','Went to jail');next(g)}
if(g.phase==='wait'){if(cmd==='start'&&p.length===r.seats-r.cpu){while(p.length<r.seats&&p.filter(v=>v.bot).length<r.cpu){let id=roles.findIndex((_,k)=>!p.some(v=>v.id===k));p.push(person(roles[id],id,true,r))}g.start=Date.now();g.phase='roll'}return}
if(g.phase==='marry'||g.phase==='court'){
  if(cmd==='pass'){next(g);return}
  if(cmd!==g.phase||!targets(g).includes(i))return
  if(cmd==='marry'){
    if(u.spouse!=null)return
    u.spouse=i
    p[i].spouse=j
    log('与'+p[i].name+'结婚','Married '+englishName(p[i]))
  }else{
    u.m+=666
    p[i].m-=666
    log('向'+p[i].name+'索赔 +666','Claim against '+englishName(p[i])+' +666')
    if(p[i].m<0){
      g.credit=j
      g.courtTurn=j
      g.t=i
      g.phase='debt'
      return
    }
  }
  next(g)
  return
}
if(g.phase==='trade'){
let q=g.offer
if(cmd==='accept'){if(h[q.i].investor===q.from)delete h[q.i].investor;h[q.i].o=q.from;u.m+=q.n;p[q.from].m-=q.n;log('售出'+names[q.i]+' +'+q.n,'Sold '+namesEn[q.i]+' +'+q.n)}else if(cmd==='reject')log('拒绝报价','Declined the offer');else return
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
if((cmd==='fund'||cmd==='cashout')&&Number.isInteger(i)&&funds[i]){
  const buy=cmd==='fund', count=u.funds?.[i]||0
  if(buy?(g.phase!=='roll'||u.m<1000||count>=5):!count)return
  u.funds??=funds.map(()=>0)
  u.funds[i]+=buy?1:-1
  u.m+=buy?-1000:1000
  log(funds[i][0]+(buy?' 买入 −1000':' 赎回 +1000'),funds[i][1]+(buy?' bought −1000':' sold +1000'))
  if(g.phase==='debt'&&u.m>=0)next(g)
  return
}
if(cmd==='invest'&&canInvest(g,i)&&u.m>=price(i)/4){
  const cost=price(i)/4
  b.investor=j
  u.m-=cost
  p[b.o].m+=cost
  log('入股'+names[i]+' −'+cost,'Invested in '+namesEn[i]+' −'+cost)
  return
}
if((cmd==='fxbuy'||cmd==='fxsell')&&Number.isInteger(i)&&markets[i]){
  const buying=cmd==='fxbuy'
  const cost=buying?quote(g,i):exitValue(g,i)
  const held=u.units?.[i]||0
  if(buying?(g.phase!=='roll'||u.m<cost||held>=20):!held)return
  u.units??=[0,0,0]
  u.units[i]+=buying?1:-1
  u.m+=buying?-cost:cost
  const detail=markets[i][0]+' '+(buying?'−':'+')+cost
  log((buying?'海外买入 ':'海外卖出 ')+detail,(buying?'Bought ':'Sold ')+detail)
  if(g.phase==='debt'&&u.m>=0)next(g)
  return
}
let opt=action(g,i).find(v=>v[0]===cmd)
if(opt){
u.m+=opt[2];if(cmd==='build')b.l++;if(cmd==='sell')b.l--;if(cmd==='bank'){
  if(b.investor!=null)p[b.investor].m+=price(i)/4
  h[i]=null
}
if(cmd==='loan'||cmd==='redeem')b.pledge=cmd==='loan'
let amount=(opt[2]>0?'+':'')+opt[2]
log(names[i]+' '+opt[1]+' '+amount,namesEn[i]+' · '+({build:b?.l===5?'Upgraded to a hotel':'Built a house',sell:'Sold a building',bank:'Sold to the bank',loan:'Mortgaged',redeem:'Redeemed'})[cmd]+' '+amount);if(g.phase==='debt'&&u.m>=0)next(g);return}
if(g.phase==='debt'){
if(cmd==='out'){if(g.credit!=null){
  const split=g.rentSplit
  const loss=split?split.dividend-Math.floor(Math.max(0,split.amount+u.m)/4):0
  if(loss)p[split.investor].m-=loss
  p[g.credit].m+=u.m+loss
}
for(const lot of h)if(lot?.investor===j)delete lot.investor
owned(g,j).forEach(k=>h[k]=null);u.m=0;u.out=true;clearMarriage(g,j);log('破产离场','Went bankrupt');next(g)}return}
if(cmd==='offer'&&r.trade&&!g.offered&&b&&b.o!==j&&!b.pledge&&Number.isSafeInteger(+y)&&+y>0&&+y<=u.m&&(zone(i)===8||sets[zone(i)].every(k=>!h[k]?.l))){
g.offer={i,n:+y,from:j};g.t=b.o;g.offered=true;g.phase='trade';log('求购'+names[i]+' ¥'+y,'Offered ¥'+y+' for '+namesEn[i]);return}
if(cmd==='bail'&&u.jail&&r.bail&&u.m>=500){u.m-=500;u.jail=0;log('保释 −500','Posted bail −500');return}
if(cmd!=='roll')return
g.credit=null;g.rentSplit=null;g.event=null;g.card=null;g.eventEn=null;g.dice=[1+rnd(6),1+rnd(6)];g.lastRoll=g.v+1;let [d,e]=g.dice,s=d+e
g.motion={j,from:u.pos,steps:0}
if(u.jail){if(d!==e&&u.jail<3){u.jail++;log('未掷出同点，留在监狱','No doubles. Stayed in jail.');next(g);return}u.jail=0;log('出狱','Left jail')}
else if(d===e){if(++g.streak===3&&r.triple){jail();return}g.extra=r.again}
if(u.pos+s>=names.length){let n=r.bonus*(r.exact&&u.pos+s===names.length?2:1);u.m+=n;log('经过外滩 +'+n,'Passed the Bund +'+n)}
g.motion.steps=s;i=u.pos=(u.pos+s)%names.length;b=h[i];log('前进 '+s+' 格 · '+names[i],'Moved '+s+' spaces · '+namesEn[i])
if(u.spouse!=null&&(8-g.motion.from+names.length)%names.length>0&&(8-g.motion.from+names.length)%names.length<=s){
  u.m+=500
  p[u.spouse].m+=500
  log('经过结婚区 · 双方各得 500','Wedding bonus +500 each')
}
if([8,26,41,47].includes(i)){
  if(i===8){
    g.card=36
    g.phase='marry'
    const choose=u.spouse==null&&targets(g).length>0
    g.event=choose?'结婚 · 请选择一位单身玩家':u.spouse!=null?'结婚纪念 · 双方各得 500':'暂无单身对象'
    g.eventEn=choose?'Choose a single partner':u.spouse!=null?'Anniversary +500 each':'No available partner'
    if(choose)return
  }else if(i===26){
    g.card=37
    const married=u.spouse!=null
    if(married)divorce(g,j)
    g.event=married?'离婚 · 随机平分财产，分得 ¥'+worth(g,j):'单身 · 无需分割财产'
    g.eventEn=married?'Divorce · your half ¥'+worth(g,j):'Single · no split'
  }else if(i===41){
    g.card=38
    g.event='法院 · 选择一人索赔 ¥666'
    g.eventEn='Court · claim ¥666'
    g.phase='court'
    return
  }else{
    g.card=39
    const prize=rnd(6001)
    u.m+=prize
    g.event='彩票奖金 +'+prize
    g.eventEn='Lottery +'+prize
  }
  log(g.event,g.eventEn)
  end()
  return
}
if(i===36){jail();return}
if(price(i)){
if(!b){g.phase='buy';return}
if(b.o!==j){const {amount,dividend}=payRent(g,i)
const detail=dividend?' · '+p[b.investor].name+' +'+dividend:''
log(names[i]+' 租金 '+amount+detail,namesEn[i]+' rent '+amount+detail)}}
else if(i===24&&r.pool){u.m+=g.pot;log('停车奖励 +'+g.pot,'Parking jackpot +'+g.pot);g.pot=0}
else if(i===20||i===44){let n=300+owned(g,j).length*100;u.m-=n;if(r.pool)g.pot+=n;log('维修费 −'+n,'Repair fee −'+n)}
else if(r.events&&['机会','命运'].includes(names[i])){const deck=names[i]==='命运'?fortuneDeck:chanceDeck
resolveCard(g,i,deck[rnd(deck.length)],log)
}
end()}
const chanceDeck=[0,1,2,3,4,5,6,7,16,17,18,19,20,21,22,23,33,34]
const fortuneDeck=[8,9,10,11,12,13,14,15,24,25,26,27,28,29,30,31,32,35]
function resolveCard(g,i,card,log){
  const [title,value]=events[card]
  const n=typeof value==='function'?value(g):value
  const amount=(n>0?'+':'')+n
  const actor=g.p[g.t]
  g.card=card
  g.event=names[i]+' · '+title+' '+amount
  g.eventEn=namesEn[i]+' · '+eventsEn[card]+' '+amount
  const active=g.p.filter(player=>!player.out)
  const partner=active[(active.indexOf(actor)+1)%active.length]
  let recipients=[actor]
  if(card===33)recipients=active
  if(card===34&&partner!==actor){
    recipients.push(partner)
    g.event+=' · '+partner.name
    g.eventEn+=' · '+englishName(partner)
  }
  for(const player of recipients)player.m+=n
  if(n<0&&g.r.pool)g.pot-=n
  log(g.event,g.eventEn)
}
function ai(g,timeout=false){
let j=g.t,u=g.p[j],l=g.r.level
if(['marry','court'].includes(g.phase)){
  const choices=targets(g)
  return timeout||!choices.length?'pass':g.phase+':'+choices[rnd(choices.length)]
}
if(g.phase==='debt'&&u.funds?.some(Boolean))return 'cashout:'+u.funds.findIndex(Boolean)
if(g.phase==='trade')return !timeout&&g.offer.n>=price(g.offer.i)*(1+l*.25)?'accept':'reject'
if(g.phase==='auction')return !timeout&&g.sale.n+100<=Math.min(u.m,price(g.sale.i)*(.65+.25*l))?'bid':'pass'
if(g.phase==='buy')return !timeout&&u.m>=price(u.pos)+[2000,700,100][l]?'buy':'pass'
let a=owned(g,j).flatMap(i=>action(g,i).map(v=>[v[0]+':'+i,v[2]]))
if(g.phase==='debt'&&u.units?.some(Boolean))return 'fxsell:'+u.units.findIndex(Boolean)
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

if(typeof module==='object'&&module.exports)module.exports={defaults,request,migrateBoard}
