// Only explicit choices are stored. Never persist requests, transcripts or catalog snapshots.
const key='grace-library-v1';

export function libraryIds():string[]{
  const raw=localStorage.getItem(key);
  const ids:unknown=raw?JSON.parse(raw):[];
  if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!id))throw Error('Library unavailable');
  return Array.from(new Set<string>(ids));
}

export function setInLibrary(slug:string,save:boolean){
  const ids=new Set(libraryIds());
  if(save)ids.add(slug);else ids.delete(slug);
  if(ids.size)localStorage.setItem(key,JSON.stringify(Array.from(ids)));
  else localStorage.removeItem(key);
  window.dispatchEvent(new Event('grace-library'));
}
