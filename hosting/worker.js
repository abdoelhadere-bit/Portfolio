const runtimeBase='https://raw.githubusercontent.com/abdoelhadere-bit/Portfolio/3e1140d178109309c9eccd8270d9414f31b0c5c9/public/runtime/';
const runtimeFiles=new Map([['brainscan.onnx','application/octet-stream'],['ort-wasm-simd-threaded.wasm','application/wasm'],['ort.wasm.min.mjs','text/javascript'],['ort-wasm-simd-threaded.mjs','text/javascript']]);
export default {
 async fetch(request,env) {
  const url=new URL(request.url),path=url.pathname;
  if(path==='/api/status')return Response.json({classifier:false,browserDetector:true});
  if(path==='/api/contact'&&request.method==='POST'){
    if(request.headers.get('Origin')!==url.origin)return new Response(null,{status:403});
    if(!request.headers.get('Content-Type')?.includes('application/json'))return new Response(null,{status:415});
    if(Number(request.headers.get('Content-Length')||0)>16000)return new Response(null,{status:413});
    const raw=await request.text();if(raw.length>16000)return new Response(null,{status:413});
    let v;try{v=JSON.parse(raw)}catch{return new Response(null,{status:400})}
    if(!v||typeof v.email!=='string'||v.email.length>254||!/^\S+@\S+\.\S+$/.test(v.email)||typeof v.name!=='string'||!v.name.trim()||v.name.length>100||typeof v.message!=='string'||!v.message.trim()||v.message.length>4000)return new Response(null,{status:400});
    const received=new Date().toISOString();
    await env.BUCKET.put('inbox/'+received+'-'+crypto.randomUUID()+'.json',JSON.stringify({received,name:v.name,email:v.email,message:v.message}));
    return Response.json({sent:true});
  }
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
  if(path.startsWith('/runtime/')){
    const name=path.slice(9),mime=runtimeFiles.get(name);if(!mime)return new Response(null,{status:404});
    const res=await fetch(runtimeBase+name,{method:request.method,cf:{cacheEverything:true,cacheTtl:86400}});
    return new Response(res.body,{status:res.status,headers:{'Content-Type':mime,'Cache-Control':'public, max-age=86400'}});
  }
  const asset=assets[path==='/'?'/index.html':path];if(!asset)return new Response(null,{status:404});
  return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0)),{headers:{'Content-Type':asset[0],'X-Content-Type-Options':'nosniff'}});
 }
};
