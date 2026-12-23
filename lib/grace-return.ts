import type { Listing } from './grace-match';

export type Shelf = {
  query:string; choice:string; results:Listing[]; visible:number; onlyFree:boolean; selected:string[];
};

// One same-tab return. Nothing is written to URLs, storage or history entries.
let pending:{target:string;shelf:Shelf}|undefined;
export function rememberShelf(target:string,shelf:Shelf){
  pending={target,shelf};
}
export function leaveShelf(path:string){
  if(pending && path!=='/' && path!==pending.target)pending=undefined;
}
export function takeShelf(){
  const shelf=pending?.shelf;
  pending=undefined;
  return shelf;
}
