import {toolCheck} from '@/lib/tool-checks';

export function ToolCheck({slug}:{slug:string}){
  const check=toolCheck(slug);
  if(!check)return null;
  return <aside className="mt-3 border-t border-line pt-2 text-sm">
    <strong>Know before you use it</strong>
    <p>{check.note}</p>
    <a className="underline focus-ring" href={check.url} rel="noreferrer">Provider terms</a>
    {' · Checked '+check.date}
  </aside>;
}
