import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase.js';
import {X} from 'lucide-react';
async function encode(image,w,h,type,quality=.93,center=.5){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');const scale=Math.max(w/image.width,h/image.height),sw=w/scale,sh=h/scale;
 ctx.drawImage(image,(image.width-sw)*center,(image.height-sh)/2,sw,sh,0,0,w,h);
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed')),type,quality));
}
export default function AdminModal({onClose}){
 const [items,setItems]=useState([]),[id,setId]=useState(''),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[price,setPrice]=useState('10'),[file,setFile]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{supabase.from('products').select('id,title,description,price_cents,is_published').eq('category','ai').then(({data})=>setItems(data??[]))},[]);
 const choose=value=>{const p=items.find(x=>x.id===value);setId(value);setTitle(p?.title??'');setDescription(p?.description??'');setPrice(String((p?.price_cents??1000)/100));};
 async function save(publish){
 setBusy(true);setMessage('Preparing image…');
 let image;
 try{
 if(!/^[a-z0-9-]{2,80}$/.test(id)||!title.trim()||!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20000000||price===''||!Number.isFinite(Number(price))||Number(price)<0)throw Error('Enter valid details and a PNG, JPG or WebP image under 20 MB.');
 const cents=Math.round(Number(price)*100);
 if(publish&&cents!==0)throw Error('Paid checkout is not enabled yet. Save as draft.');
 image=await createImageBitmap(file);
 if(image.width*image.height>40000000)throw Error('Image exceeds 40 megapixels.');
 const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Sign in again.');
 const rpc=async(name,args)=>{const {error}=await supabase.rpc(name,args);if(error)throw Error(error.message)};
 await rpc('admin_save_wallpaper',{p_id:id,p_title:title,p_description:description,p_price:cents});
 const upload=async(size,format,ext,body)=>{setMessage('Uploading '+size+' '+format+'…');const params=new URLSearchParams({product:id,size,format,ext});const r=await fetch('/api/admin/upload?'+params,{method:'POST',headers:{Authorization:'Bearer '+token},body});const result=await r.json();if(!r.ok)throw Error(result.error??'Upload failed');return result};
 const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[file.type];
 await upload('original','original',ext,file);
 if(cents===0){
  await upload('hd','jpg','jpg',await encode(image,1280,720,'image/jpeg',.93));
 }else{
  for(const [size,w,h] of [['4k',3840,2160],['fhd',1920,1080],['mobile',1080,1920]]){
   for(const [format,mime] of [['png','image/png'],['jpg','image/jpeg']])await upload(size,format,format,await encode(image,w,h,mime,.93));
  }
 }
 const preview=await upload('preview','jpg','jpg',await encode(image,800,450,'image/jpeg',.65));
 if(publish)await rpc('admin_publish_wallpaper',{p_id:id,p_cover:preview.url});
 setMessage(publish?'Free HD JPG published. Refresh catalog.':cents===0?'Draft saved with an HD JPG.':'Draft saved with all seven download versions. Paid publication is pending checkout.');
 }catch(e){setMessage(e.message??'Upload failed.')}finally{image?.close();setBusy(false)}
 }
 return <div className="modal-backdrop"><section className="library-modal" role="dialog" aria-modal="true"><button className="modal-close" onClick={onClose} disabled={busy}><X/></button><h2>Manage wallpapers</h2><p>Upload an original image. Desktop and mobile versions are prepared automatically. Larger resolutions are upscaled; mobile uses a center crop.</p><div className="download-options"><label>Existing wallpaper<select value={items.some(p=>p.id===id)?id:''} onChange={e=>choose(e.target.value)} disabled={busy}><option value="">New wallpaper</option>{items.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label><label>Product ID<input value={id} onChange={e=>setId(e.target.value)} disabled={busy} placeholder="neon-city"/></label><label>Title<input value={title} onChange={e=>setTitle(e.target.value)} disabled={busy}/></label><label>Description<textarea value={description} onChange={e=>setDescription(e.target.value)} disabled={busy}/></label><label>Price (USD — 0 for free)<input type="number" min="0" step=".01" value={price} onChange={e=>setPrice(e.target.value)} disabled={busy}/></label><label>Original image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setFile(e.target.files[0])} disabled={busy}/></label><button className="button-primary" disabled={busy} onClick={()=>save(false)}>Save draft & upload</button><button className="button-quiet" disabled={busy||Number(price)!==0} onClick={()=>save(true)}>Publish free wallpaper</button><p role="status">{message}</p></div></section></div>
}
