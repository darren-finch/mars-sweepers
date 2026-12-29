/* Every number that sets the pace of the game. game.js plays with these; nothing here draws anything.
   Money and requirement figures are for the small planet; each planet scales them with cost and need. */
const DATA=(()=>{
const MAPS={
 small:{n:'Small',hours:'about 10 hours',f:63,N:512,PR:91,SN:24,depth:3,cost:5,need:1,cars:5,tier:4,bots:10,mops:1,lv:0},
 medium:{n:'Medium',hours:'30 to 40 hours',f:126,N:832,PR:182,SN:60,depth:5,cost:11,need:4,cars:7,tier:5,bots:18,mops:2,lv:2},
 large:{n:'Large',hours:'60 to 90 hours',f:190,N:1152,PR:274,SN:110,depth:6,cost:21,need:10,cars:8,tier:6,bots:26,mops:4,lv:4}};
// ground gets deeper the farther you go from the depot. upto: share of the planet, kg: per square metre, hex: bonus
const SOIL=[
 {n:'Red dust',upto:.04,kg:1.2,hex:4,v:1,c:[.76,.25,.095]},
 {n:'Iron sand',upto:.18,kg:3,hex:11,v:1.3,c:[.52,.13,.08]},
 {n:'Basalt grit',upto:.48,kg:7,hex:30,v:1.7,c:[.36,.17,.14]},
 {n:'Glass sand',upto:.78,kg:13,hex:70,v:2.2,c:[.86,.5,.24]},
 {n:'Deep frost',upto:1,kg:20,hex:140,v:3,c:[.72,.5,.46]}];
// items 0-4 are the raw soils above
const ITEMS=[...SOIL.map(s=>({n:s.n,v:s.v})),{n:'Brick',v:2},{n:'Basalt tile',v:3.3},{n:'Iron ingot',v:2.7},{n:'Glass',v:4.4},{n:'Water',v:6},{n:'Solar panel',v:8},{n:'Concrete',v:8.5},{n:'Habitat block',v:14},{n:'Rover part',v:14},{n:'Colony kit',v:30}];
const COL=['#d9682f','#8f2f22','#6b3a34','#e8a65a','#e8cfc8','#c9532a','#4a3a44','#aeb4c0','#a8e0ff','#3f9bea','#2f5fc0','#cfc8c0','#f4efe9','#f2b632','#ffffff'];
// recipes: [inputs, output]. Inputs are used in equal weights and nothing is lost.
const MACH=[
 {id:'hop',n:'Hopper',d:'Tip dust in. It rides the belt to wherever you point it.',c:150,g:1.12,rate:0,r:[]},
 {id:'kiln',n:'Kiln',d:'Bakes red dust into bricks and basalt into tiles.',c:2500,g:1.7,rate:14,r:[[[0],5],[[2],6]]},
 {id:'smelt',n:'Smelter',d:'Melts iron sand into ingots and glass sand into glass.',c:9000,g:1.7,rate:14,r:[[[1],7],[[3],8]]},
 {id:'melt',n:'Frost melter',d:'Turns deep frost into clean water.',c:45000,g:1.7,rate:14,r:[[[4],9]]},
 {id:'asm',n:'Assembler',d:'Iron and glass make solar panels. Brick and water make concrete.',c:120000,g:1.8,rate:22,need:{7:4000,8:4000},r:[[[7,8],10],[[5,9],11]]},
 {id:'fab',n:'Fabricator',d:'Concrete and tile make habitat blocks. Panels and iron make rover parts.',c:600000,g:1.9,rate:30,t:5,need:{10:9000},r:[[[11,6],12],[[10,7],13]]},
 {id:'rocket',n:'Rocket works',d:'Habitat blocks and rover parts become colony kits, the best thing you can sell.',c:2.6e6,g:2,rate:40,t:6,need:{12:9000,13:9000},r:[[[12,13],14]]}];
const TOOLS=[
 {n:'Toothbrush',d:'Standard issue. Technically a cleaning tool.',c:0,r:.5,rate:1.3,cap:6,reach:2.3,k:.42,small:1},
 {n:'Hand scrubber',d:'Twice the bristles and a real grip.',c:20,r:.65,rate:2,cap:12,reach:2.5,k:.45,small:1,need:0},
 {n:'Push broom',d:'You can finally stand up straight.',c:120,r:0.95,rate:3.3,cap:28,reach:3,k:1,need:1},
 {n:'Wide broom',d:'One swipe clears a whole footpath.',c:650,r:1.35,rate:5.5,cap:65,reach:3.3,k:1,need:2},
 {n:'Backpack vac',d:'Dust leaves the ground on its own.',c:9000,r:1.75,rate:13,cap:200,reach:5,k:.34,suck:1,need:3},
 {n:'Floor polisher',d:'A spinning disc that eats dust in every direction.',c:2600,r:1.6,rate:8.5,cap:120,reach:3.2,k:1,spin:1,need:3},
 {n:'Leaf blower',d:'No tank. Shoves dust ahead of you. Blow it at a hopper and it goes in.',c:1500,r:2,rate:12,cap:0,reach:3.6,k:.34,blow:1},
 {n:'Vacuum bomb',d:'Throw it. It swallows up to 180 kg from a 14-metre circle and ships it. Refills in 14 seconds.',c:16000,r:7,rate:0,cap:0,reach:3,k:.3,bomb:180},
 {n:'Long-shot vac',d:'Sweeps ground up to 22 metres away. Great for crater walls.',c:30000,r:1.9,rate:19,cap:320,reach:22,k:.34,suck:1}];
const ORDER=[0,1,2,3,5,4,8,6,7];
const CARS=[
 {n:'Scuttle ride-on',d:'A lawnmower for a planet.',c:6000,r:1.1,rate:17,cap:350,v:8,len:1.7,back:7.5,up:3.7,rad:1.5},
 {n:'Dash buggy',d:'Fast, with a big trunk. Made for hauling to far hoppers.',c:15000,r:1,rate:13,cap:1100,v:17,len:1.9,back:8.5,up:3.6,rad:1.6},
 {n:'Twin-brush quad',d:'Two spinning arms reach out past the wheels.',c:42000,r:2,rate:30,cap:900,v:11,len:2.6,back:9.5,up:4.6,rad:1.9},
 {n:'Dune roller',d:'One enormous bristled drum.',c:170000,need:{7:6000},r:2.5,rate:48,cap:2200,v:11,len:3.4,back:12,up:5.6,rad:2.4},
 {n:'Olympus hauler',d:'Six wheels, a wide intake and a very large tank.',c:420000,need:{10:6000},r:2.7,rate:72,cap:5500,v:13,len:3.9,back:14,up:6.6,rad:2.7},
 {n:'Crater crab',d:'Walks on six legs, straight over boulders.',c:1.2e6,need:{11:12000},r:3,rate:105,cap:7000,v:14,len:3.6,back:15,up:7,rad:2.6,over:1},
 {n:'Hover skimmer',d:'Floats over everything at a frightening speed.',c:2.6e6,need:{13:12000},r:3.2,rate:145,cap:9000,v:24,len:3.4,back:16,up:6.2,rad:2.4,over:1,hover:1.1},
 {n:'Titan harvester',d:'A factory with tracks. Ten metres of intake.',c:6e6,need:{14:12000},r:5,rate:230,cap:26000,v:13,len:7.6,back:25,up:12,rad:4.6}];
// max is for the small planet; bigger planets add lv more levels
const UPS={
 power:{n:'Stronger motors',d:'+14% dust per second for every tool and vehicle',c:60,m:2.15,max:10,x:.14},
 cap:{n:'Bigger tanks',d:'+25% capacity for tools and vehicles',c:40,m:2.1,max:9,x:.25},
 wide:{n:'Wider bristles',d:'+6% sweeping width on everything',c:80,m:2.4,max:6,x:.06},
 boots:{n:'Servo boots',d:'+12% walking speed',c:50,m:2.4,max:5,x:.12},
 pay:{n:'Better contracts',d:'+12% pay for everything you ship',c:150,m:2.3,max:9,x:.12},
 hex:{n:'Hex bounty',d:'+20% bonus for every finished hex',c:200,m:2.3,max:8,x:.2},
 jet:{n:'Jetpack',d:'Hold jump in the air to fly. More levels, more fuel',c:3500,m:3,max:3,x:1},
 engine:{n:'Tuned engines',d:'+10% vehicle speed and +8% vehicle sweeping',c:9000,m:2.3,max:6,x:.1},
 belt:{n:'Faster belts',d:'+35% belt speed and load',c:1500,m:2.3,max:6,x:.35},
 mach:{n:'Hotter furnaces',d:'+30% speed for every machine',c:6000,m:2.3,max:7,x:.3},
 bot:{n:'Robot tuning',d:'+16% robot speed, sweeping and tank',c:3500,m:2.25,max:8,x:.16},
 fence:{n:'Static fence',d:'Storms drop 30% less dust',c:1200,m:2.6,max:3,x:.3}};
const BOT={c:1800,m:1.42,rate:1.5,cap:70,v:4,r:1.3},MOP={c:220000,m:2.6,rate:16,v:6,r:4.6};
const secBonus=(tier,i)=>400*[1,3,8,20,40][tier]*(1+i*.02);
// cheap things stay cheap everywhere; the planet's cost factor fades in as prices climb
const cost=(m,c)=>{const e=Math.min(1,Math.max(0,Math.log10(c/20)/2.4)),v=c*m.cost**e,p=10**Math.max(0,Math.floor(Math.log10(v))-1);return v<100?Math.round(v):Math.round(v/p)*p};
const soilKg=(m,t)=>SOIL[t].kg*m.depth**Math.min(1,t/2);
return{cost,soilKg,MAPS,SOIL,ITEMS,COL,MACH,TOOLS,ORDER,CARS,UPS,BOT,MOP,secBonus}})();
if(typeof module!=='undefined')module.exports=DATA;
