/* Shape-distance and SVG displacement encoding adapted from
 * https://github.com/shuding/liquid-glass (MIT, see LICENSE-shuding).
 * Changes: fixed controls; capsule distance/normals; edge-only strength;
 * per-control maps; no drag layer, document mouse handlers or render loop.
 */
window.createEdgeFilter = function(element, id) {
  const w=Math.round(element.clientWidth),h=Math.round(element.clientHeight),r=h/2;
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
  const pixels=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const cx=Math.max(r,Math.min(w-r,x)),cy=r,dx=x-cx,dy=y-cy;
    const dist=Math.hypot(dx,dy),inset=r-dist;
    const amount=inset>=0&&inset<12?Math.sin((1-inset/12)*Math.PI)*.42:0;
    const k=(y*w+x)*4;
    pixels.data[k]=Math.round((.5+(dist?dx/dist:0)*amount)*255);
    pixels.data[k+1]=Math.round((.5+(dist?dy/dist:0)*amount)*255);
    pixels.data[k+2]=128;pixels.data[k+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const ns='http://www.w3.org/2000/svg';const filter=document.createElementNS(ns,'filter');
  for(const[k,v]of Object.entries({id,filterUnits:'userSpaceOnUse',x:'0',y:'0',width:String(w),height:String(h),colorInterpolationFilters:'sRGB'}))filter.setAttribute(k,v);
  const img=document.createElementNS(ns,'feImage');img.setAttribute('href',c.toDataURL());img.setAttribute('width',w);img.setAttribute('height',h);img.setAttribute('result','map');
  const disp=document.createElementNS(ns,'feDisplacementMap');for(const[k,v]of Object.entries({in:'SourceGraphic',in2:'map',scale:'22',xChannelSelector:'R',yChannelSelector:'G'}))disp.setAttribute(k,v);
  filter.append(img,disp);document.querySelector('#filters defs').append(filter);return id;
};
