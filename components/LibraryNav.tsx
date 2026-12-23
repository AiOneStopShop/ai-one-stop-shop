import Link from 'next/link';

const shelves=[['/tools','All tools'],['/categories','Categories'],['/guides','Guides']] as const;
export function LibraryNav({active}:{active:typeof shelves[number][0]}){
  return <nav aria-label="Explore the library" className="library-nav">
    {shelves.map(([href,name])=><Link key={href} href={href} className="focus-ring"
      aria-current={active===href?'location':undefined}>{name}</Link>)}
  </nav>;
}
