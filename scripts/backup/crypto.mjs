import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {open,readFile,appendFile,unlink,link,stat} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {Transform,Readable,Writable} from 'node:stream';
const magic=Buffer.from('ZAQBK01\n');
export function decodeKey(value){const key=Buffer.from(value.trim(),'base64');if(key.length!==32)throw Error('A 32-byte base64 recovery key is required');return key;}
export async function encrypt(input,destination,key,aad){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(aad));
 const hash=createHash('sha256');let bytes=0;
 const meter=new Transform({transform(chunk,_encoding,done){bytes+=chunk.length;hash.update(chunk);done(null,chunk);}});
 const f=await open(destination,'wx',0o600);try{await f.write(Buffer.concat([magic,iv]));}finally{await f.close();}
 try{await pipeline(input,meter,cipher,createWriteStream(destination,{flags:'a',mode:0o600}));await appendFile(destination,cipher.getAuthTag());return{sha256:hash.digest('hex'),bytes};}
 catch(error){await unlink(destination).catch(()=>{});throw error;}
}
/** Authenticate fully before publishing plaintext. Existing destinations are never overwritten. */
export async function decrypt(source,destination,key,aad,expectedHash){
 const size=(await stat(source)).size;if(size<36)throw Error('Truncated encrypted archive');
 const f=await open(source,'r');const header=Buffer.alloc(20),tag=Buffer.alloc(16);try{await f.read(header,0,20,0);await f.read(tag,0,16,size-16);}finally{await f.close();}
 if(!header.subarray(0,8).equals(magic))throw Error('Unsupported encrypted archive');
 const decipher=createDecipheriv('aes-256-gcm',key,header.subarray(8));decipher.setAAD(Buffer.from(aad));decipher.setAuthTag(tag);
 const temp=destination+'.partial-'+randomBytes(8).toString('hex'),hash=createHash('sha256');
 const meter=new Transform({transform(chunk,_encoding,done){hash.update(chunk);done(null,chunk);}});
 try{
  const input=size===36?Readable.from([]):createReadStream(source,{start:20,end:size-17});
  await pipeline(input,decipher,meter,createWriteStream(temp,{flags:'wx',mode:0o600}));
  const actual=hash.digest('hex');if(expectedHash&&actual!==expectedHash)throw Error('Restored file checksum mismatch');
  await link(temp,destination);return actual;
 }finally{await unlink(temp).catch(()=>{});}
}
export async function keyFromEnvironment(env){if(env.ZAQOOTA_BACKUP_KEY_FILE)return decodeKey(await readFile(env.ZAQOOTA_BACKUP_KEY_FILE,'utf8'));if(env.ZAQOOTA_BACKUP_KEY)return decodeKey(env.ZAQOOTA_BACKUP_KEY);throw Error('Recovery key is not configured');}
export async function verifyArchive(source,key,aad,expectedHash){
 const size=(await stat(source)).size;if(size<36)throw Error('Truncated encrypted archive');
 const f=await open(source,'r'),header=Buffer.alloc(20),tag=Buffer.alloc(16);try{await f.read(header,0,20,0);await f.read(tag,0,16,size-16);}finally{await f.close();}
 if(!header.subarray(0,8).equals(magic))throw Error('Unsupported encrypted archive');
 const cipher=createDecipheriv('aes-256-gcm',key,header.subarray(8));cipher.setAAD(Buffer.from(aad));cipher.setAuthTag(tag);
 const hash=createHash('sha256');const sink=new Writable({write(chunk,_encoding,done){hash.update(chunk);done();}});
 await pipeline(size===36?Readable.from([]):createReadStream(source,{start:20,end:size-17}),cipher,sink);
 if(hash.digest('hex')!==expectedHash)throw Error('Encrypted object checksum mismatch');
}
