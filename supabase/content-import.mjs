// Generates a reviewable, repeatable draft import. No network or database connection.
import {readFile,writeFile} from 'node:fs/promises';
const file=name=>new URL(name,import.meta.url);
const site=JSON.parse(await readFile(file('../frontend/src/data/site.json'),'utf8'));
const rows=[];
for(const [kind,key] of Object.entries({project:'PROJECTS_LIST',equipment:'EQUIPMENT_LIST',client:'CLIENTS_LIST',industry:'INDUSTRIES_LIST'})){
  site[key].forEach(({id,name,projectName,imageUrl,logoUrl,image,imageAlt,filterCategories,...data},display_order)=>{
    rows.push({kind,id,title:projectName||name,image_path:imageUrl||image||logoUrl||'',image_alt:imageAlt||'',display_order,data});
  });
}
const payload=JSON.stringify(rows).replaceAll("'","''");
await writeFile(file('content-import.sql'),`insert into public.site_entries(kind,id,title,image_path,image_alt,display_order,data,published)
select kind,id,title,image_path,image_alt,display_order,data,false
from jsonb_to_recordset('${payload}'::jsonb)
as items(kind text,id text,title text,image_path text,image_alt text,display_order integer,data jsonb)
on conflict(kind,id) do nothing;
`);
console.log(rows.length,'drafts in supabase/content-import.sql');
