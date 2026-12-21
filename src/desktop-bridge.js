
if(window.desktopApi){
 const browserFetch=window.fetch.bind(window);
 window.fetch=async(input,options={})=>{
 if(typeof input!=='string'||!/^https?:\/\//i.test(input))return browserFetch(input,options);
 let body=options.body,form;
 if(body instanceof FormData){
  form=[];for(const [key,value] of body){
   if(value instanceof Blob){const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(value)});form.push({key,data,type:value.type,name:value.name||'image.png'})}
   else form.push({key,value});
  }body=undefined;
 }
 const result=await window.desktopApi.request(input,{method:options.method,headers:options.headers,body,form});
 const responseBody=result.binary?Uint8Array.from(atob(result.binary),c=>c.charCodeAt(0)):result.body;
 return new Response(responseBody,{status:result.status,headers:{'Content-Type':result.contentType}});
 };
}


