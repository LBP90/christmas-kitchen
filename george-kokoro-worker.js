/* Optional POC. Loads Kokoro and model weights only after explicit enabling.
   Speech inference stays in this worker on the device, not a remote TTS API. */
let model=null,busy=false;
const tell=(kind,extra={})=>self.postMessage({kind,...extra});
self.onmessage=async({data:m})=>{
 if(!m||!['load','generate'].includes(m.kind))return;
 if(busy){tell('error',{id:m.id,message:'Local model is busy'});return}
 busy=true;
 try{
  if(m.kind==='load'){
   if(!model){
    tell('progress',{id:m.id,message:'Loading Kokoro browser library…'});
    const {KokoroTTS}=await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm');
    tell('progress',{id:m.id,message:'Loading quantised model weights; first download may be large…'});
    model=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'wasm',progress_callback:p=>{
     if(p?.status==='progress'&&Number.isFinite(p.progress))tell('progress',{id:m.id,message:(p.file||'Model')+' · '+Math.round(p.progress)+'%'});
    }});
   }
   tell('ready',{id:m.id});return;
  }
  if(!model)throw Error('Enable local Kokoro first');
  const text=String(m.text||'').trim();
  if(!text||text.length>1200)throw Error('Local speech accepts 1–1,200 characters per response in this POC');
  const then=performance.now();
  const generated=await model.generate(text,{voice:'bm_george',speed:0.95});
  const wav=generated.toBlob();
  if(!wav||wav.size<44)throw Error('No valid audio delivered');
  tell('audio',{id:m.id,blob:wav,elapsedMs:Math.round(performance.now()-then)});
 }catch(e){tell('error',{id:m.id,message:String(e?.message||e)})}
 finally{busy=false}
};
