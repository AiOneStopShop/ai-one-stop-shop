// Evidence dates are separate from catalog price checks. Never infer a safe rating.
type Check = {
  mobile?:{url:string;platforms:string[]}; note:string; url:string; date:string; account?:string; payment?:string;
  training?:string; deletion?:string; privacy?:string; policy?:string; ending?:string;
};
const checks:Record<string,Check>={
  grammarly:{
    date:'2026-12-25',
    note:'Grammarly Free includes 100 AI prompts per month. On iPhone or iPad, enable the Grammarly Keyboard and select at least two words to improve a draft.',
    url:'https://support.grammarly.com/hc/en-us/articles/17776038294285-Error-message-You-re-out-of-prompts',
    mobile:{
      platforms:['iOS','iPadOS','Android'],
      url:'https://support.grammarly.com/hc/en-us/articles/24086943816845-How-to-use-Grammarly-s-generative-AI-on-my-mobile-device'
    },
    privacy:'On iOS, Grammarly Keyboard uses Full Access to send text to its servers for suggestions. Try a fictional draft first.',
    policy:'https://support.grammarly.com/hc/en-us/articles/115000730091-Why-Grammarly-needs-full-access-on-iOS',
  },
  'fireflies-ai':{
    note:'Free summaries are limited. The free workspace includes 400 minutes of storage per team.',
    url:'https://fireflies.ai/pricing',date:'2026-12-23',
    training:'Fireflies says it does not train AI models on your meeting data.',
    deletion:'Fireflies says you can delete meeting data. Check workspace permissions first.',
    privacy:'Fireflies says its AI vendors do not retain meeting data after processing. This is separate from your workspace storage.',
    policy:'https://fireflies.ai/security',
  },
  noota:{note:'Noota’s unlimited free recording option requires calendar access and joining all meetings. It automatically shares the summary with everyone in the meeting.',url:'https://www.noota.io/pricing',date:'2026-12-23',account:'The setup instructions call for a sign-up.',payment:'No card for the free plan.',privacy:'Unlimited recording requires joining all meetings and automatically sharing summaries with participants.',policy:'https://www.noota.io/pricing'},
  tactiq:{
    note:'The free plan includes ten transcripts and five AI credits per month. Count these separately.',
    url:'https://tactiq.io/pricing',date:'2026-12-23',payment:'No credit card for the free plan.',
    training:'Tactiq says Azure OpenAI does not train on content sent through its API.',
    deletion:'Archive a meeting and purge it manually, or wait 30 days for automatic deletion.',
    privacy:'Generating a summary sends transcript content for AI processing. Check the AI setting before use.',
    policy:'https://help.tactiq.io/en/articles/7907775-large-language-models-gpt-openai-privacy-and-tactiq',
  },
  mailmaestro:{
    note:'The free plan covers three AI email requests per week. Drafting, replying and rewriting draw from the same allowance.',
    url:'https://www.maestrolabs.com/mailmaestro-pricing',date:'2026-12-23',
    privacy:'Maestro Labs says it temporarily keeps email content and prompts for service delivery and troubleshooting.',
    deletion:'The provider says it deletes this content after a short period. The exact interval is unconfirmed.',
    policy:'https://security.maestrolabs.com/faq',
  },
  lavender:{
    note:'Lavender says its Email Coach ends December 31, 2026. Check the announcement before starting new work.',
    url:'https://lavender.ai/',date:'2026-12-23',ending:'2026-12-31'
  }
};
export function toolCheck(slug:string):Check|undefined {
  return Object.prototype.hasOwnProperty.call(checks,slug)?checks[slug]:undefined;
}
