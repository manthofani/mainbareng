import {S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectsCommand} from '@aws-sdk/client-s3';

export function cloudStorage(env = process.env) {
  for (const key of ['CF_ACCOUNT_ID','CF_D1_DATABASE_ID','CF_D1_API_TOKEN','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','R2_BUCKET_NAME']) {
    if (!env[key]) throw new Error('Missing server environment: '+key);
  }
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/d1/database/${env.CF_D1_DATABASE_ID}/query`;
  const DB = {prepare(sql) {return {bind(...params) {
    const query = async () => {
      const response = await fetch(endpoint, {method:'POST',headers:{Authorization:`Bearer ${env.CF_D1_API_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({sql,params}),signal:AbortSignal.timeout(15000)});
      const payload = await response.json();
      if (!response.ok || !payload.success || !payload.result?.[0]?.success) throw new Error('Database request failed');
      return payload.result[0];
    };
    return {first:async()=>(await query()).results[0]??null,all:query,run:query};
  }};}};
  const s3 = new S3Client({region:'auto',endpoint:`https://${env.CF_ACCOUNT_ID}.r2.cloudflarestorage.com`,credentials:{accessKeyId:env.R2_ACCESS_KEY_ID,secretAccessKey:env.R2_SECRET_ACCESS_KEY}});
  const BUCKET = {
    async put(key,stream,options={}) {await s3.send(new PutObjectCommand({Bucket:env.R2_BUCKET_NAME,Key:key,Body:new Uint8Array(await new Response(stream).arrayBuffer()),ContentType:options.httpMetadata?.contentType,ContentDisposition:options.httpMetadata?.contentDisposition}));},
    async get(key) {try {const result=await s3.send(new GetObjectCommand({Bucket:env.R2_BUCKET_NAME,Key:key}));return {body:await result.Body.transformToByteArray()};}catch(error){if(error.name==='NoSuchKey')return null;throw error;}},
    async delete(keys) {const list=Array.isArray(keys)?keys:[keys];for(let i=0;i<list.length;i+=1000){const result=await s3.send(new DeleteObjectsCommand({Bucket:env.R2_BUCKET_NAME,Delete:{Objects:list.slice(i,i+1000).map(Key=>({Key}))}}));if(result.Errors?.length)throw new Error('Storage deletion failed');}}
  };
  return {DB,BUCKET};
}
