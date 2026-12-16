(function(){
  var b=document.getElementById('goScore'), i=document.getElementById('homeScore');
  function go(){var v=(i.value||'').trim(); location.href='/catalog.html'+(v?'?score='+encodeURIComponent(v):'');}
  b.addEventListener('click',go);
  i.addEventListener('keydown',function(e){if(e.key==='Enter')go();});
})();
(function(){
  var go11=document.getElementById('go11'), block=document.getElementById('findScore'), inp=document.getElementById('homeScore');
  if(!go11||!block) return;
  go11.addEventListener('click',function(){
    go11.setAttribute('aria-expanded','true');
    block.scrollIntoView({behavior:'smooth',block:'center'});
    block.style.outline='3px solid #7b3fe4';
    block.style.outlineOffset='3px';
    setTimeout(function(){block.style.outline='';block.style.outlineOffset='';},1600);
    if(inp) setTimeout(function(){inp.focus()},350);
  });
})();
