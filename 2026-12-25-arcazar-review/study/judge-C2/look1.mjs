import{go,main}from'./lib.mjs';
await main(async()=>{for(const[n,w,h,t]of[['desk',1440,900],['small',1280,800],['least',1024,768],['tablet',820,1180,1],['phone',390,844,1]]){const g=await go({w,h,touch:!!t});await g.shot('start-'+n);console.log(n,g.errs);await g.b.close();}
const g=await go({theme:'dark'});await g.shot('start-dark');await g.b.close();});
