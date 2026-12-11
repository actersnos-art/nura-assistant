import {authorized,limitedJSON,sameOrigin} from "@/lib/server";
import {storeSchema} from "@/lib/memory";
export const runtime="nodejs";
async function redis(args:unknown[]){
 const url=process.env.UPSTASH_REDIS_REST_URL||process.env.KV_REST_API_URL;
 const token=process.env.UPSTASH_REDIS_REST_TOKEN||process.env.KV_REST_API_TOKEN;
 if(!url||!token)throw Error("Cloud memory not configured");
 const r=await fetch(url,{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(8000),cache:"no-store"});
 if(!r.ok)throw Error("Cloud memory unavailable");const data=await r.json();if(data.error)throw Error("Redis error");return data.result;
}
export async function GET(request:Request){
 if(!authorized(request)||!sameOrigin(request))return new Response("Unauthorized",{status:401});
 try{const raw=await redis(["GET","nura:owner:backup"]);return Response.json(raw?storeSchema.parse(JSON.parse(raw)):null,{headers:{"Cache-Control":"no-store"}});}catch{return Response.json({error:"Cloud backup unavailable"},{status:503});}
}
export async function PUT(request:Request){
 if(!authorized(request)||!sameOrigin(request))return new Response("Unauthorized",{status:401});
 let data;try{data=storeSchema.parse(await limitedJSON(request,5_000_000));}catch{return new Response("Invalid backup",{status:400});}
 try{await redis(["SET","nura:owner:backup",JSON.stringify(data)]);return Response.json({ok:true});}catch{return Response.json({error:"Cloud backup unavailable"},{status:503});}
}
