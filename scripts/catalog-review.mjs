// Read a local Grace catalog export. Never modify listings or contact providers.
// node scripts/catalog-review.mjs path/to/catalog.json YYYY-MM-DD
import {readFileSync} from 'node:fs';
const [file,day=new Date().toISOString().slice(0,10)]=process.argv.slice(2);
const today=Date.parse(day+'T00:00:00Z');
if(!file||!Number.isFinite(today)||new Date(today).toISOString().slice(0,10)!==day)throw Error('Provide a catalog file and valid YYYY-MM-DD date');
const catalog=JSON.parse(readFileSync(file,'utf8'));
if(!Array.isArray(catalog)||!catalog.length)throw Error('Expected a nonempty catalog');
const seen=new Set();
const report={day,records:catalog.length,duplicates:[],missingTerms:[],invalidCheck:[],dueForReview:[]};
for(const item of catalog){
  const slug=item.slug;
  if(!slug||typeof slug!=='string')throw Error('Missing slug');
  if(seen.has(slug))report.duplicates.push(slug);
  seen.add(slug);
  if(!item.pricing_summary?.trim())report.missingTerms.push(slug);
  const checked=Date.parse(item.last_verified_at||'');
  if(!Number.isFinite(checked)||checked>=today+86400000)report.invalidCheck.push(slug);
  else if(Math.floor(checked/86400000)<=today/86400000-90)report.dueForReview.push(slug);
}
console.log(JSON.stringify(report,null,2));
