// Editorial evidence is independent of the catalog price-check timestamp.
type Check = {note:string; url:string; date:string};
const checks:Record<string,Check>={
  'fireflies-ai':{note:'The free plan limits AI summaries. Check the remaining allowance before a long meeting.',url:'https://fireflies.ai/pricing',date:'2026-12-20'},
  noota:{note:'Noota’s unlimited free recording option requires calendar access and joining all meetings. It automatically shares the summary with everyone in the meeting.',url:'https://www.noota.io/pricing',date:'2026-12-20'},
  tactiq:{note:'The free plan includes five AI credits a month. A credit may not equal a full meeting summary.',url:'https://tactiq.io/pricing',date:'2026-12-20'},
};
export function toolCheck(slug:string):Check|undefined {
  return Object.prototype.hasOwnProperty.call(checks,slug)?checks[slug]:undefined;
}
