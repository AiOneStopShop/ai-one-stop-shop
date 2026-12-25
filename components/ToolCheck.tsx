import {toolCheck} from '@/lib/tool-checks';

export function ToolCheck({slug,expanded=false}:{slug:string;expanded?:boolean}){
  const check=toolCheck(slug);
  if(!check&&!expanded)return null;
  const fields=[
    ['Account required',check?.account],['Payment card',check?.payment],
    ['Data use',check?.privacy],['AI training',check?.training],['Deletion',check?.deletion],
  ];
  return <aside className="mt-3 border-t border-line pt-2 text-sm">
    <strong>Know before you use it</strong>
    {check?<><p>{check.note}</p>
      <a className="underline focus-ring" href={check.url} rel="noreferrer">Provider terms</a>
      {check.mobile&&<> · <a className="inline-flex min-h-11 items-center underline focus-ring" href={check.mobile.url} rel="noreferrer">Mobile instructions</a></>}
      {' · Checked '}<time dateTime={check.date}>{check.date}</time></>:
      <p>We haven’t verified this provider’s data terms. Check before uploading private material.</p>}
    {expanded&&<details className="mt-2">
      <summary className="cursor-pointer min-h-11 py-3 font-semibold focus-ring">Account and privacy checklist</summary>
      <dl>{fields.map(([title,value])=><div key={title} className="mb-3">
        <dt className="font-semibold">{title}</dt><dd>{value||'Unconfirmed'}</dd>
      </div>)}</dl>
      {check?.policy&&<a className="underline focus-ring" href={check.policy} rel="noreferrer">Provider data terms</a>}
      <p>Unconfirmed means we couldn’t verify the answer. Policies can vary by plan.</p>
    </details>}
  </aside>;
}
