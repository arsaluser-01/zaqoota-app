import {sourceUrl,safeStoragePath} from './safety.mjs';
export function inventoryFingerprint(inventory){return JSON.stringify({buckets:inventory.buckets.map(b=>[b.id,b.public,b.file_size_limit,b.allowed_mime_types]).sort(),files:inventory.files.map(f=>[f.bucket,f.name,f.updated_at,f.metadata?.eTag??null,f.metadata?.size]).sort()});}
export function storageSource(env,fetchImpl=fetch){
 const base=sourceUrl(env),secret=env.ZAQOOTA_BACKUP_SERVICE_KEY;if(!secret)throw Error('Server-side Storage read credential is not configured');
 // Supabase's newer secret keys are not JWTs and belong in the apikey header only.
 const headers={...(secret.startsWith('sb_secret_')?{}:{Authorization:`Bearer ${secret}`}),apikey:secret,'Content-Type':'application/json'};
 const request=async(route,body)=>{const response=await fetchImpl(base+'/storage/v1/'+route,{method:body?'POST':'GET',headers,redirect:'error',...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error(`Storage backup request failed (${response.status}); no credentials logged`);return response;};
 return{
  async inventory(){
   const buckets=await(await request('bucket')).json();if(!Array.isArray(buckets))throw Error('Invalid bucket inventory');
   const files=[];
   for(const bucket of buckets){safeStoragePath(bucket.id);if(bucket.id.includes('/'))throw Error('Unexpected bucket ID');const queue=[''];
    while(queue.length){const prefix=queue.shift();let offset=0;
     while(true){const page=await(await request('object/list/'+encodeURIComponent(bucket.id),{prefix,limit:1000,offset,sortBy:{column:'name',order:'asc'}})).json();if(!Array.isArray(page))throw Error('Invalid object inventory');
      for(const row of page){const name=safeStoragePath(prefix?prefix+'/'+row.name:row.name);if(row.id==null)queue.push(name);else files.push({bucket:bucket.id,name,metadata:row.metadata,updated_at:row.updated_at,created_at:row.created_at});}
      if(files.length+queue.length>100000||offset>100000)throw Error('Inventory safety bound exceeded');if(page.length<1000)break;offset+=1000;
     }
    }
   }
   return{buckets,files};
  },
  async download(bucket,name){safeStoragePath(bucket);safeStoragePath(name);return request('object/authenticated/'+encodeURIComponent(bucket)+'/'+name.split('/').map(encodeURIComponent).join('/'));}
 };
}
