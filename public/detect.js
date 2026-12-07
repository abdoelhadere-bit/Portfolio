import * as ort from './runtime/ort.wasm.min.mjs';
const size = 640;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./runtime/',import.meta.url).href;
let sessionPromise;
function overlap(a,b) {
  const area = box => (box[2]-box[0])*(box[3]-box[1]);
  const intersection = Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*
    Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
  return intersection/(area(a)+area(b)-intersection);
}
export async function detect(file) {
  const image=await createImageBitmap(file);
  const ratio=Math.min(size/image.width,size/image.height);
  const width=Math.round(image.width*ratio),height=Math.round(image.height*ratio);
  const x=Math.floor((size-width)/2),y=Math.floor((size-height)/2);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');ctx.fillStyle='rgb(114,114,114)';ctx.fillRect(0,0,size,size);
  ctx.drawImage(image,x,y,width,height);image.close();
  const rgba=ctx.getImageData(0,0,size,size).data,plane=size*size;
  const input=new Float32Array(plane*3);
  for(let i=0;i<plane;i++)for(let c=0;c<3;c++)input[c*plane+i]=rgba[4*i+c]/255;
  sessionPromise??=ort.InferenceSession.create(new URL('./runtime/brainscan.onnx',import.meta.url).href,{executionProviders:['wasm']}).catch(error=>{sessionPromise=null;throw error});
  const session=await sessionPromise;
  const feeds={[session.inputNames[0]]:new ort.Tensor('float32',input,[1,3,size,size])};
  const result=(await session.run(feeds))[session.outputNames[0]];
  const [,features,n]=result.dims,values=result.data,candidates=[];
  for(let i=0;i<n;i++){
    let score=.25,label=-1;
    for(let c=4;c<features;c++)if(values[c*n+i]>score){score=values[c*n+i];label=c-4}
    if(label<0)continue;
    const cx=values[i]-x,cy=values[n+i]-y,w=values[2*n+i],h=values[3*n+i];
    const xy=[(cx-w/2)/width,(cy-h/2)/height,(cx+w/2)/width,(cy+h/2)/height].map(v=>Math.min(1,Math.max(0,v)));
    candidates.push({xy,label,score});
  }
  const boxes=[];
  for(const b of candidates.sort((a,b)=>b.score-a.score)){
    if(!boxes.some(other=>other.label===b.label&&overlap(b.xy,other.xy)>.7))boxes.push(b);
    if(boxes.length===300)break;
  }
  return {boxes,count:boxes.length,probabilities:null};
}
