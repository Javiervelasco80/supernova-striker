/* ===== capa «broadcast»: cortinilla diagonal al cambiar de pantalla. Solo observa el DOM: no toca la lógica ===== */
(function(){
  var stage=document.getElementById('stage');
  if(!stage||typeof MutationObserver==='undefined'||!document.body)return;
  var el=document.createElement('div'),raf=0;
  el.id='wipe';el.hidden=true;el.setAttribute('aria-hidden','true');el.appendChild(document.createElement('i'));el.appendChild(document.createElement('i'));stage.appendChild(el);
  function set(p){el.style.setProperty('--progress',p);el.hidden=p<=0||p>=1;}
  function play(){
    if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    cancelAnimationFrame(raf);
    var t0=null;
    raf=requestAnimationFrame(function step(now){
      if(t0===null)t0=now;
      var u=Math.min(1,(now-t0)/420);
      set(1-Math.pow(1-u,1.6));
      if(u<1)raf=requestAnimationFrame(step);
    });
  }
  var screens=new MutationObserver(function(list){if(list.some(function(m){return !m.target.hidden;}))play();});
  Array.prototype.forEach.call(document.querySelectorAll('.scr'),function(s){screens.observe(s,{attributes:true,attributeFilter:['hidden']});});
  new MutationObserver(function(list){
    if(document.body.dataset.scr==='play'&&list[0].oldValue!=='play')play();
  }).observe(document.body,{attributes:true,attributeFilter:['data-scr'],attributeOldValue:true});
})();
