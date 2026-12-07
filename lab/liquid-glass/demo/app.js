const stage=document.querySelector('.stage'),level=document.querySelector('#level'),background=document.querySelector('#background'),solid=document.querySelector('#solid'),hint=document.querySelector('#hint');
const tabs=[...document.querySelectorAll('.tabs button')],indicator=document.querySelector('.indicator');
const motion=matchMedia('(prefers-reduced-motion: reduce)');let index=0,animation=null;
const copy=document.querySelector('.copy');copy.innerHTML=(copy.innerHTML+'<br>').repeat(5);
// L2 is explicit opt-in; L1 remains the initial cross-browser baseline.
function material(){stage.dataset.level=level.value;stage.dataset.bg=background.value;stage.dataset.solid=solid.checked;hint.textContent=['L0 实色基线','L1 毛玻璃基础','L2 SVG 透镜实验：请核对当前浏览器实际画面'][+level.value];document.querySelectorAll('.lens').forEach(el=>{el.style.backdropFilter=level.value==='2'?`url(#${el.dataset.filter}) blur(1px) saturate(1.2)`:'';el.style.webkitBackdropFilter=''});}
function build(){document.querySelector('#filters defs').replaceChildren();document.querySelectorAll('.glass').forEach((el,i)=>el.querySelector('.lens').dataset.filter=createEdgeFilter(el,'lens-'+i));select(index,false);material()}
function select(i,animate=true){const old=indicator.getBoundingClientRect();animation?.cancel();index=i;tabs.forEach((b,k)=>{if(k===i)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});const tab=tabs[i],newX=tab.offsetLeft;indicator.style.left=newX+'px';indicator.style.width=tab.offsetWidth+'px';const fresh=indicator.getBoundingClientRect();if(animate&&!motion.matches){animation=indicator.animate([{transform:`translateX(${old.left-fresh.left}px) scaleX(${old.width/fresh.width})`},{transform:'translateX(0) scaleX(1.08)',offset:.7},{transform:'none'}],{duration:280,easing:'cubic-bezier(.2,.8,.2,1)'});}document.querySelector('#view').textContent=['发现新的视角','收藏值得留意的内容','记录此刻的变化'][i];}
tabs.forEach((b,i)=>b.onclick=()=>select(i));level.onchange=material;background.onchange=material;solid.onchange=material;
document.querySelector('#tone').onclick=()=>{stage.classList.toggle('dark');document.querySelector('#tone').textContent=stage.classList.contains('dark')?'切换浅色':'切换深色'};
document.querySelector('#reset').onclick=()=>select(0);
document.querySelectorAll('.glass').forEach(el=>el.onpointermove=e=>{if(!motion.matches&&matchMedia('(hover:hover) and (pointer:fine)').matches)el.style.setProperty('--hx',((e.clientX-el.getBoundingClientRect().left)/el.clientWidth*100)+'%')});
motion.addEventListener('change',()=>{animation?.cancel();document.querySelectorAll('.glass').forEach(el=>el.style.removeProperty('--hx'))});
const observer=new ResizeObserver(build);document.querySelectorAll('.glass').forEach(el=>observer.observe(el));build();
window.lab={select,material,stage,animation:()=>animation};
