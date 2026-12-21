
if(window.desktopApi){
 const browserFetch=window.fetch.bind(window);
 window.fetch=async(input,options={})=>{
 if(typeof input!=='string'||!/^https?:\/\//i.test(input))return browserFetch(input,options);
 const result=await window.desktopApi.request(input,{method:options.method,headers:options.headers,body:options.body});
 const body=result.binary?Uint8Array.from(atob(result.binary),c=>c.charCodeAt(0)):result.body;
 return new Response(body,{status:result.status,headers:{'Content-Type':result.contentType}});
 };
}


