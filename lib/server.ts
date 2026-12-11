import {timingSafeEqual} from "node:crypto";
export function authorized(request:Request){
 const expected=process.env.APP_ACCESS_TOKEN;
 if(!expected)return false;
 const actual=request.headers.get("x-access-token")||"";
 const a=Buffer.from(actual),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);
}
export function sameOrigin(request:Request){
 const origin=request.headers.get("origin");if(!origin)return true;
 try{const url=new URL(origin);return origin===new URL(request.url).origin||(["http:","https:"].includes(url.protocol)&&url.host===request.headers.get("host"));}
 catch{return false;}
}
export async function limitedJSON(request:Request,limit:number):Promise<unknown>{
 if(Number(request.headers.get("content-length")||0)>limit)throw Error("Too large");
 if(!request.body)throw Error("Empty");
 const reader=request.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 try {while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error("Too large");}chunks.push(value);}}
 finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
