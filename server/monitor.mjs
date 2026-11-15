// Read-only monitor; no student data or credentials are transmitted.
const base=process.env.MONITOR_URL||process.env.PUBLIC_APP_URL;
if(!base||new URL(base).protocol!=='https:')throw Error('Set MONITOR_URL to the HTTPS Acadly application address');
const started=performance.now();
try{
 const response=await fetch(new URL('/api/health',base),{signal:AbortSignal.timeout(60000)});
 const result=await response.json();
 const healthy=response.ok&&result.status==='ok';
 console.log(JSON.stringify({checkedAt:new Date().toISOString(),healthy,status:response.status,latencyMs:Math.round(performance.now()-started),aiConfigured:result.aiConfigured,emailConfigured:result.emailConfigured}));
 if(!healthy)process.exitCode=1;
}catch{console.log(JSON.stringify({checkedAt:new Date().toISOString(),healthy:false,reason:'Health endpoint unavailable'}));process.exitCode=1;}
