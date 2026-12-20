(() => {
 const panel=document.querySelector('.find-role'),input=panel.querySelector('input'),message=document.querySelector('.no-roles');
 const toc=document.querySelector('main>.toc');
 const groups=[...document.querySelectorAll('main>ul.cards')].map(list=>{
   const info=list.previousElementSibling,header=info.previousElementSibling;
   const cards=[...list.children].map(node=>[node,(node.innerText+' '+header.querySelector('a')?.innerText).toLowerCase()]);
   return {list,info,header,cards};
 });
 const total=groups.reduce((n,g)=>n+g.cards.length,0);
 function show(){
   const terms=input.value.toLowerCase().trim().split(/\s+/);let count=0;
   for(const g of groups){
     let found=0;
     for(const [el,title] of g.cards){
       el.hidden=!terms.every(part=>title.includes(part));if(!el.hidden)found++;
     }
     count+=found;
     g.list.hidden=g.info.hidden=g.header.hidden=!found;
     document.querySelectorAll('.read-map a[href="#'+g.header.id+'"]').forEach(el=>el.hidden=!found);
   }
   toc.hidden=!!terms[0];
   message.hidden=!!count;
   panel.querySelector('output').textContent=count+' / '+total;
 }
 input.addEventListener('input',show);
 message.querySelector('button').addEventListener('click',()=>{input.value='';show();input.focus()});
 panel.hidden=false;show();
})();
