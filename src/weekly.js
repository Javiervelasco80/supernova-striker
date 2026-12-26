/* ===== Reto de la semana: contenido nuevo cada lunes, generado a partir de la fecha (sin servidor) ===== */
var WEEK_EPOCH=Date.UTC(2026,0,5),WEEK_MS=7*864e5; /* un lunes */

var W_NOUNS=['Lobos','Grullas','Tigres','Delfines','Zorros','Titanes','Cóndores','Linces','Mantas','Ciervos','Búhos','Jaguares','Tejones','Albatros','Panteras','Escorpiones','Gacelas','Cuervos','Nutrias','Osos'];
var W_PLACES=['de Ámbar','Polares','del Abismo','Solares','de Cobalto','del Desierto','de Cristal','del Trueno','de la Niebla','de Cobre','del Arrecife','de Medianoche','del Volcán','de Escarcha','de Neón','del Cierzo','de Obsidiana','de Azafrán','de las Cumbres','de Coral'];
var W_KITS=[
 ['#ff8c1a','#1a1a1a','#3a2000','#ffc27a'],['#ffd400','#161616','#161616','#fff08a'],['#00b8b0','#062b3a','#062b3a','#8ff5ee'],
 ['#ff4fa3','#ffffff','#5a0a36','#ffb0d4'],['#f2f2f2','#0b1e4a','#0b1e4a','#cfe0ff'],['#24242e','#e8b923','#0c0c10','#ffe27a'],
 ['#8a1538','#f1e3c0','#2b0a14','#ff9ab5'],['#a6e22e','#14301c','#14301c','#e4ffb0']];
var W_SHOT=[['Lanza','Rugido','Aguijón','Marea','Zarpa','Cometa','Ciclón','Estampida','Destello','Colmillo'],['Boreal','Escarlata','Glacial','de Cuarzo','Estelar','Celestial','Voraz','Fugaz']];
var W_SAVE=[['Muralla','Cúpula','Campana','Cerrojo','Telaraña','Dique','Coraza'],['de Hierro','Boreal','Glacial','Estelar','de Cuarzo','Infranqueable']];
var W_FIRST=['Adrián','Unai','Izan','Gonzalo','Asier','Yago','Enzo','Martín','Lucas','Héctor','Saúl','Nil','Oier','Guille','Samu','Andrés','Jairo','Roi','Arnau','Eloy','Vera','Lía','Nora','Ibai','Darío','Rubén','Iria','Teo'];
var W_LAST=['Ventisca','Farol','Quilla','Pedernal','Marisma','Alud','Breña','Cantil','Duna','Escollo','Fragua','Galerna','Hoguera','Islote','Lumbre','Monzón','Nevero','Oleaje','Peñasco','Risco','Torrente','Umbría','Vendaval','Zarza','Faro','Barranco','Centella'];
var W_HAIRS=['#17120f','#3b2618','#6b4226','#c49a55','#d3b273','#9a4a22'];

/* reglas especiales. "no" = reglas con las que no puede coincidir */
var WRULES=[
 {id:'spirit',n:'Tormenta de espíritu',d:'El espíritu se llena cuatro veces más rápido.',mods:{spirit:4},no:['nosuper']},
 {id:'nosuper',n:'Fútbol puro',d:'Sin supertécnicas para nadie.',mods:{noSuper:true},no:['spirit']},
 {id:'comeback',n:'Remontada',d:'Empiezas perdiendo 0-2.',mods:{startScore:[0,2]},no:['golden','flash']},
 {id:'golden',n:'Gol de oro',d:'El primer gol decide el partido.',mods:{golden:true},no:['comeback']},
 {id:'wall',n:'Portero de hierro',d:'El portero rival para mucho más.',mods:{gkBoost:1.18},no:[]},
 {id:'turbo',n:'Turbo',d:'Todos corren un 20 % más.',mods:{spd:1.2},no:[]},
 {id:'moon',n:'Balón lunar',d:'Menos gravedad: los globos vuelan altísimo.',mods:{grav:0.45},no:['mud']},
 {id:'mud',n:'Campo embarrado',d:'El balón rueda pesado y se frena antes.',mods:{drag:1.7},no:['moon']},
 {id:'flash',n:'Partido relámpago',d:'Cada parte dura solo 45 segundos.',mods:{half:45},no:['comeback']}
];

function weekIndex(ms){return Math.floor((ms-WEEK_EPOCH)/WEEK_MS);}
function seeded(seed){
  var a=(seed^0x9e3779b9)>>>0;
  return function(){a=(a+0x6D2B79F5)>>>0;var t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
function weeklyChallenge(ms){
  var wk=weekIndex(ms),R=seeded(wk*7919+101);
  var pick=function(a){return a[Math.floor(R()*a.length)];};
  var shuffle=function(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(R()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;};
  var dr=R(),diff=dr<0.4?1:dr<0.82?2:3;
  /* nombre y colores: recorren sus listas semana a semana para no repetirse seguidos */
  var mod=function(n,m){return ((n%m)+m)%m;};
  var nk=mod(wk*137+61,W_NOUNS.length*W_PLACES.length),noun=W_NOUNS[Math.floor(nk/W_PLACES.length)],place=W_PLACES[nk%W_PLACES.length]; /* no se repite en 400 semanas */
  var kit=W_KITS[mod(wk*3+1,W_KITS.length)],form=pick(['442','433','352','4231']);
  var firsts=shuffle(W_FIRST),lasts=shuffle(W_LAST),nums=shuffle([2,3,4,5,6,7,8,9,10,11,12,14,15,16,17,18,19,21,22,23]);
  var F=FORMS[form],fwd=[],roster=[],i;
  for(i=0;i<11;i++){roster.push([firsts[i]+' '+lasts[i],i===0?1:nums[i]]);if(F[i][2]==='FWD')fwd.push(i);}
  roster[pick(fwd)].push(1); /* la estrella siempre es un delantero */
  var st=function(){return Math.round((0.70+R()*0.12)*100)/100;};
  var team={id:'inv'+wk,name:noun+' '+place,short:noun.normalize('NFD').replace(/[\u0300-\u036f]/g,'').slice(0,3).toUpperCase(),
    form:form,c1:kit[0],c2:kit[1],c3:kit[2],acc:kit[3],fx:pick(['wind','fire','leaf','shadow']),
    sup:pick(W_SHOT[0])+' '+pick(W_SHOT[1]),save:pick(W_SAVE[0])+' '+pick(W_SAVE[1]),style:'Equipo invitado',
    hairs:shuffle(W_HAIRS).slice(0,4),prof:{spd:st(),sht:st(),pas:st(),def:st(),dri:st(),gk:st()},roster:roster};
  var rules=[],pool=shuffle(WRULES);
  for(i=0;i<pool.length&&rules.length<2;i++){
    var r=pool[i],ok=rules.every(function(q){return q.no.indexOf(r.id)<0&&r.no.indexOf(q.id)<0;});
    if(ok)rules.push(r);
  }
  var mods={},half=90;
  rules.forEach(function(q){for(var k in q.mods)mods[k]=q.mods[k];});
  if(mods.half){half=mods.half;delete mods.half;}
  var start=WEEK_EPOCH+wk*WEEK_MS;
  return {week:wk,team:team,rules:rules,mods:mods,diff:diff,half:half,start:start,end:start+WEEK_MS,daysLeft:Math.max(1,Math.ceil((start+WEEK_MS-ms)/864e5))};
}
/* registro de retos: racha = semanas seguidas superadas */
function weeklyRecord(rec,week,won){
  rec=rec||{};rec.beaten=rec.beaten||{};rec.played=week;
  if(won)rec.beaten[week]=1;
  return rec;
}
function weeklyStreak(rec,week){
  if(!rec||!rec.beaten)return 0;
  var n=0,w=rec.beaten[week]?week:week-1;
  while(rec.beaten[w]){n++;w--;}
  return n;
}
