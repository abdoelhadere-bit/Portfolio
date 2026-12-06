const canvas = document.querySelector('#cortex');
const gl = canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
if (gl) initialize().catch(console.error);
async function initialize(){
  const arrays = await Promise.all(['vertices','faces'].map(async extension=>{
    const res=await fetch('./assets/cortex.'+extension);
    if(!res.ok)throw Error('Cortex geometry unavailable');
    return res.arrayBuffer();
  }));
  const vertex=`attribute vec3 p,n;uniform float yaw,pitch,aspect;
  varying float light;
  vec3 turn(vec3 v){float a=cos(yaw)*v.y+sin(yaw)*v.x;
    float depth=-cos(yaw)*v.x+sin(yaw)*v.y;
    return vec3(a,cos(pitch)*v.z+sin(pitch)*depth,cos(pitch)*depth-sin(pitch)*v.z);}
  void main(){vec3 v=turn(p);gl_Position=vec4(v.x*1.25/aspect,v.y*1.25,-v.z*.55,1.);
  light=dot(normalize(turn(n)),normalize(vec3(-.35,.45,.8)));}`;
  const fragment=`precision mediump float;varying float light;
  void main(){gl_FragColor=vec4(mix(vec3(.125,.15,.15),vec3(.85,.83,.77),clamp(.43+.55*light,0.,1.)),1.);}`;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
  }
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  const vertices=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertices);gl.bufferData(gl.ARRAY_BUFFER,arrays[0],gl.STATIC_DRAW);
  for(const [name,offset] of [['p',0],['n',12]]){
    const a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,offset);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,arrays[1],gl.STATIC_DRAW);
  let yaw=.29,pitch=.18,pointer=null;
  function paint(){
    const scale=Math.min(devicePixelRatio,2);canvas.width=Math.round(canvas.clientWidth*scale);canvas.height=Math.round(canvas.clientHeight*scale);
    if(!canvas.height)return;gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(const [key,value] of Object.entries({yaw,pitch,aspect:canvas.width/canvas.height}))gl.uniform1f(gl.getUniformLocation(program,key),value);
    gl.drawElements(gl.TRIANGLES,arrays[1].byteLength/2,gl.UNSIGNED_SHORT,0);
  }
  new ResizeObserver(paint).observe(canvas);paint();canvas.classList.add('ready');
  canvas.onpointerdown=e=>{pointer=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(!pointer)return;yaw+=(e.clientX-pointer[0])*.009;pitch=Math.max(-1.35,Math.min(1.35,pitch+(e.clientY-pointer[1])*.008));pointer=[e.clientX,e.clientY];paint()};
  canvas.onpointerup=canvas.onpointercancel=()=>pointer=null;
  canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();yaw+=e.key==='ArrowRight'?.13:e.key==='ArrowLeft'?-.13:0;pitch+=e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0;paint()};
}
