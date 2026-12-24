/**
 * Audience guides ("best AI tools for <audience>").
 *
 * Picks and reasons are editorial; prices are NOT hardcoded here. Each guide page
 * reads pricing_summary and last_verified_at live from the catalog, and a pick
 * that is no longer published is simply left out. Reasons describe what a tool
 * does, never its price, so they stay true when prices change.
 */
/** task: the short job this pick is for, shown in the "Pick by task" table. */
export type GuidePick = { slug: string; task: string; why: string };
export type GuideFaq = { question: string; answer: string; link?: { href: string; label: string } };
export type Guide = {
  slug: string;
  sourceDate?: string;
  comparePair?: boolean;
  sources?: { label: string; href: string }[];
  audience: string;
  /** Lowercase phrase used in the answer block and FAQ, e.g. "AI tools for teachers". */
  topic: string;
  title: string;
  question: string;
  metaDescription: string;
  problem: string[];
  picks: GuidePick[];
  /** Optional plain note shown near the top of the guide (general advice only). */
  note?: string;
  /** Optional extra FAQ entries; answers must only restate general advice or stored facts. */
  extraFaq?: GuideFaq[];
  related: { href: string; label: string }[];
};

export const GUIDES: Guide[] = [
  {
    slug: 'reading-help', audience: 'Reading assistance', topic: 'tools for reading assistance',
    title: 'Make long pages easier to read', question: 'Would it help to hear the words or see fewer lines?',
    metaDescription: 'Compare line focus, synchronized highlighting and spoken text with a one-paragraph reading test.',
    problem: [
      'If you lose your place, start by showing one line at a time. If sounding out the words takes most of your energy, listen while you follow the highlighted text.',
      'Try the same short public paragraph twice. First read it at your usual pace. Then listen at a comfortable speed and pause after each sentence. Which way makes it easier to explain the main idea?',
      'A voice can misread names and numbers. Check those against the original. If a scanned page stays silent, try selecting a word. A picture of text may need text recognition first.',
    ],
    picks: [
      {slug:'microsoft-immersive-reader',task:'Keep your place',why:'Try Line Focus in a supported Microsoft app. It reduces how many lines you see at once.'},
      {slug:'voice-dream-reader',task:'Follow each spoken word',why:'Synchronized highlighting connects the words you hear with their position on the page.'},
      {slug:'speechify',task:'Listen to a web page',why:'Test a slower reading speed before paying for extra voices or higher speeds.'},
    ],
    sources: [
      {label:'Microsoft Line Focus',href:'https://support.microsoft.com/en-gb/education/onenote/use-line-focus-in-immersive-reader-for-office-for-the-web-and-onenote'},
      {label:'Voice Dream features',href:'https://www.voicedream.com/features'},
      {label:'Speechify plan limits',href:'https://speechify.com/pricing/'},
    ],
    related:[{href:'/category/accessibility-assistive-ai',label:'Browse assistive tools'}],
  },
  {
    slug:'first-ai-task', audience:'First-time users', topic:'AI tools for beginners',
    title:'Try AI without sharing personal details', question:'What is a good first task?',
    metaDescription:'Use a made-up email to compare AI writing tools before sharing your own work.',
    problem:[
      'Start with an invented message. Ask for a two-sentence invitation to a fictional garden club meeting on Saturday at noon. Ask the tool to leave the address blank.',
      'Check three things. Did it keep Saturday and noon? Did it invent an address? Could you read the result comfortably with your usual zoom or screen reader?',
      'A writing assistant can polish a sentence. A chatbot can offer several versions, but it can also add facts. Choose the one that needs fewer corrections. Keep names, contact details and files out of the test.',
    ],
    picks:[
      {slug:'grammarly',task:'Polish a draft',why:'Try rewriting a sentence you made up. Check whether the meaning stayed the same.'},
      {slug:'chatgpt-plus',task:'Compare invitation styles',why:'Ask for a casual version and a formal one. Check the data controls before using your own material.'},
      {slug:'google-gemini',task:'Shorten the invitation',why:'Ask for one short version and check that it still includes the meeting time.'},
    ],
    sources:[
      {label:'ChatGPT data controls',href:'https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt'},
      {label:'Gemini privacy options',href:'https://support.google.com/gemini/answer/13594961'},
    ],
    related:[{href:'/category/writing',label:'Browse writing tools'}],
  },
  {
    slug:'write-an-email',audience:'Email writers',topic:'AI tools for writing an email',
    title:'Write a clear email with AI',question:'Do you need a first draft or a reply to an existing message?',
    metaDescription:'Practice a short email with a fictional request. Compare drafting from a prompt with replying inside Outlook or Gmail.',
    problem:[
      'For a new message, start with the action you want the reader to take. For a reply, write down the one question the other person asked. Use invented details while you learn.',
      'Try this prompt. “Write a friendly email under 60 words asking the garden club to move Saturday’s meeting from 10 to 11. Ask for confirmation by Thursday. Leave the location out.”',
      'A good draft makes clear that 11 is a proposal. Reject a version that says the move is confirmed, invents a location or forgets Thursday. Read it aloud once before you send it.',
      'If a tool asks for inbox access, review the permissions first. You can run this exercise without sharing a real email thread.'
    ],
    picks:[
      {slug:'grammarly',task:'Start with a blank page',why:'Describe the request in the email writer. Compare a formal version with a conversational one and keep the version that sounds like you.'},
      {slug:'mailmaestro',task:'Answer a thread',why:'Use the Outlook or Gmail assistant to draft a reply. Check the recipient and make sure an earlier message did not override the new time.'}
    ],
    sources:[
      {label:'Grammarly email writer',href:'https://www.grammarly.com/ai/ai-writing-tools/email-writer'},
      {label:'MailMaestro features and request limits',href:'https://www.maestrolabs.com/mailmaestro-pricing'},
      {label:'Maestro Labs data retention',href:'https://security.maestrolabs.com/faq'}
    ],comparePair:true,sourceDate:'December 23, 2026',
    related:[{href:'/guides/first-ai-task',label:'Practice with a fictional invitation'}]
  },
  {
    slug:'summarize-meeting-notes',audience:'Meeting organizers',topic:'AI tools for summarizing meeting notes',
    title:'Turn meeting notes into action items',question:'Which decisions were made, and who agreed to do what?',
    metaDescription:'Use an invented meeting transcript to check decisions, owners, deadlines and open questions before sharing a summary.',
    problem:[
      'If you already have notes, start there. Before recording or transcribing a real call, check your organization’s rules and make sure participants agree. Review who receives the summary.',
      'Try these made-up notes. “Sam will order 12 chairs by Tuesday. Lee suggested blue. The group chose no color yet. Cost is still open.” Ask for decisions, actions with owners and dates, and unresolved questions.',
      'Check the answer against the original. Sam owns one task with a Tuesday deadline. Blue is a suggestion. A color, a budget and a deadline for Lee would all be invented details.',
      'Keep a link to the original notes until someone checks the summary. If a tool automatically shares results, turn that off or use a private practice space before testing.'
    ],
    picks:[
      {slug:'tactiq',task:'Start from a transcript',why:'Upload a fictional text transcript and ask for tasks grouped by owner. Check how many AI credits the request uses.'},
      {slug:'fireflies-ai',task:'Review a meeting summary',why:'Compare each action with the meeting record. Check the workspace storage allowance if you plan to retain a series of meetings.'},
      {slug:'noota',task:'Check who receives the recap',why:'Review sharing and calendar settings before connecting a work calendar. A plan that sends every summary automatically may be unsuitable.'}
    ],
    sources:[
      {label:'Tactiq transcript uploads',href:'https://help.tactiq.io/en/articles/9546387-how-to-upload-video-audio-and-transcripts-to-tactiq'},
      {label:'Fireflies meeting limits',href:'https://fireflies.ai/pricing'},
      {label:'Noota plans and sharing',href:'https://www.noota.io/pricing'}
    ],comparePair:true,sourceDate:'December 23, 2026',
    related:[{href:'/guides/fireflies-vs-tactiq',label:'Compare Fireflies and Tactiq'}]
  },
  {
    slug:'fireflies-vs-tactiq',audience:'Meeting teams',topic:'meeting assistants',
    title:'Fireflies vs Tactiq for meeting summaries',question:'Will you run out of storage, transcripts or AI requests first?',
    metaDescription:'Compare the free allowances, transcript controls and deletion options for Fireflies and Tactiq using a small meeting workload.',
    problem:[
      'For occasional calls where you want a browser extension without a meeting bot, start with Tactiq. For a shared workspace, check Fireflies’ storage allowance against the length of your meetings.',
      'Imagine eight 45-minute calls in one month. That is 360 minutes. At the time of review, Fireflies listed 400 minutes of free team storage. Keeping all eight calls would leave 40 minutes in an otherwise empty workspace. Free AI summaries have a separate limit.',
      'Tactiq listed ten free transcripts and five AI credits per month. Eight transcripts fit that count. If each of eight summaries consumes one credit, three would exceed the included credits. Check actual credit use before committing.',
      'Both providers describe deletion controls. Tactiq allows immediate purging from its archive or automatic deletion after 30 days. Fireflies describes deletion by the user. Check team permissions and any copies already shared.'
    ],
    picks:[
      {slug:'fireflies-ai',task:'Estimate shared storage',why:'Multiply your meeting count by average duration and add any recordings already retained. Compare that total with the workspace allowance.'},
      {slug:'tactiq',task:'Estimate transcript and AI use',why:'Count meetings separately from AI requests. Test one sample transcript and check how many credits remain after a summary and a follow-up question.'}
    ],
    sources:[
      {label:'Fireflies plans',href:'https://fireflies.ai/pricing'},
      {label:'Fireflies data controls',href:'https://fireflies.ai/security'},
      {label:'Tactiq plans',href:'https://tactiq.io/pricing'},
      {label:'Tactiq data controls',href:'https://help.tactiq.io/en/articles/7907775-large-language-models-gpt-openai-privacy-and-tactiq'}
    ],comparePair:true,sourceDate:'December 23, 2026',
    related:[{href:'/guides/summarize-meeting-notes',label:'Test a summary against fictional notes'}]
  },
  {
    slug: 'best-ai-tools-for-teachers',
    topic: 'AI tools for teachers',
    audience: 'Teachers',
    sourceDate: 'December 20, 2026',
    sources: [{ label: 'MagicSchool teacher plans and billing', href: 'https://www.magicschool.ai/pricing' }],
    title: 'Best AI tools for teachers',
    question: 'Which AI tools actually save teachers time?',
    metaDescription:
      'AI tools that help teachers plan lessons, run interactive classes and give feedback, with real prices from each tool\u2019s pricing page.',
    problem: [
      'Planning, grading, parent emails and slides eat the hours you wanted for students. Teachers keep asking the same thing: which AI tools are worth the setup, and which ones are free for teachers?',
      'Start with a fictional class. Ask for three questions about the water cycle and an answer key. Check the answers and adjust the reading level. MagicSchool offers a free teacher plan. Check which features require an upgrade.',
    ],
    picks: [
      { slug: 'magicschool', task: 'Lesson plans, worksheets and quizzes', why: 'A large set of teacher tools for lesson plans, worksheets, quizzes and writing feedback, plus student tools that you set up and share.' },
      { slug: 'brisk-teaching', task: 'Lessons and feedback inside your browser', why: 'A Chrome and Edge extension that helps you create lessons, feedback and differentiated practice from content you already have open. You review and adapt what it drafts.' },
      { slug: 'khanmigo', task: 'Lesson plans and rubrics', why: 'Built by Khan Academy for classrooms. It helps draft lesson plans, rubrics and exit tickets.' },
      { slug: 'diffit', task: 'Reading passages at different levels', why: 'Adapts a topic, article or text into reading passages at different levels, with questions and activities you can share with students.' },
      { slug: 'eduaide', task: 'Planning and differentiating materials', why: 'Helps create lesson plans, activities and assessments, and revise, differentiate and align them to standards.' },
      { slug: 'curipod', task: 'Writing practice with feedback', why: 'Writing practice with instant AI feedback for students, and a view for you of how they are doing.' },
      { slug: 'gemini-notebook', task: 'Study guides from your own materials', why: 'Upload your own readings or notes and ask questions grounded in them, or turn them into study guides for your class.' },
      { slug: 'google-gemini', task: 'Parent emails and explanations', why: 'A general helper for drafting parent emails, explaining a topic three ways, or brainstorming activities. Many schools already use Google accounts.' },
      { slug: 'ahaslides', task: 'Live polls and quizzes', why: 'Live polls, quizzes and word clouds that students answer from their phones, with education plans listed.' },
      { slug: 'mentimeter', task: 'Live class questions', why: 'Another strong option for live questions and quizzes during class.' },
      { slug: 'canva-ai', task: 'Worksheets, posters and slides', why: 'Worksheets, posters and slides from templates, with AI help for the text and images.' },
      { slug: 'napkin-ai', task: 'Diagrams for slides', why: 'Turns a paragraph of text into a clear diagram or visual you can drop into slides.' },
      { slug: 'grammarly', task: 'Polishing newsletters and feedback', why: 'Polishes newsletters, announcements and feedback comments before they go out.' },
    ],
    note:
      'Check your school or district\u2019s list of approved tools first. Don\u2019t paste student names or other personal information into a tool that isn\u2019t on that list.',
    extraFaq: [
      {
        question: 'Can I use these AI tools with student information?',
        answer:
          'Check your school or district\u2019s approved-tool list first. Don\u2019t paste student names or other personal information into a tool that isn\u2019t approved. You stay in charge: review anything a tool drafts before you share it with students. Your school\u2019s rules and privacy laws decide which tools are allowed. This guide isn\u2019t legal advice.',
      },
    ],
    related: [
      { href: '/category/slides', label: 'All slide and presentation tools' },
      { href: '/budget', label: 'Plan a monthly budget' },
    ],
  },
  {
    slug: 'best-ai-tools-for-small-business',
    topic: 'AI tools for small business',
    audience: 'Small business',
    title: 'Best AI tools for small business',
    question: 'What AI tools should a small business start with?',
    metaDescription:
      'A starter set of AI tools for small business owners: writing, design, email marketing, social posts and meeting notes, with real prices.',
    problem: [
      'When you run a small business, you are also the marketer, the designer and the note-taker. The common question is where to start without signing up for ten subscriptions.',
      'We are oneTomorrow. Here is a short starter set from our catalog. Most have a free plan, so you can see what helps before you pay.',
    ],
    picks: [
      { slug: 'chatgpt-plus', task: 'Emails, descriptions and FAQs', why: 'One general helper for drafting emails, product descriptions, FAQs and first-pass plans.' },
      { slug: 'canva-ai', task: 'Social posts and flyers', why: 'Social posts, flyers and simple brand graphics from templates, with AI help for text and images.' },
      { slug: 'adobe-express', task: 'Quick graphics and short videos', why: 'A free-to-start alternative for quick graphics and short videos, with generative credits on paid plans.' },
      { slug: 'brevo', task: 'Email marketing', why: 'Email marketing and newsletters with a free plan, so you can start an email list early.' },
      { slug: 'buffer', task: 'Scheduling social posts', why: 'Schedule social posts ahead of time; the free plan covers a few channels.' },
      { slug: 'hubspot-campaign-assistant', task: 'Campaign copy', why: 'Drafts campaign copy like ads and emails, and is listed as free to use.' },
      { slug: 'fathom', task: 'Call notes and summaries', why: 'Records and summarizes calls, so you can listen to the customer instead of taking notes.' },
      { slug: 'reclaim-ai', task: 'Protecting focus time', why: 'Protects time on your calendar for focused work around meetings.' },
    ],
    related: [
      { href: '/personas/claire', label: 'Starter toolkit for small business owners' },
      { href: '/category/marketing', label: 'All marketing tools' },
    ],
  },
  {
    slug: 'best-ai-tools-for-writers',
    topic: 'AI tools for writers',
    audience: 'Writers',
    title: 'Best AI tools for writers',
    question: 'Which AI writing tools help without taking over your voice?',
    metaDescription:
      'AI tools for writers: editing, rewriting, drafting and fiction help, with real prices from each tool\u2019s pricing page.',
    problem: [
      'Writers want help with the hard parts, like editing, getting unstuck and tightening a draft, while keeping the words their own.',
      'We are oneTomorrow. These picks are grouped from editing help to drafting help, each with its listed price.',
    ],
    picks: [
      { slug: 'grammarly', task: 'Grammar, clarity and tone', why: 'Catches grammar, clarity and tone issues as you type, in most apps you already write in.' },
      { slug: 'prowritingaid', task: 'Style reports', why: 'Deeper style reports, like pacing, repetition and sentence variety, which long-form writers often want.' },
      { slug: 'outwrite', task: 'Light editing', why: 'A lighter editor with a free plan for grammar and rephrasing.' },
      { slug: 'claude-pro', task: 'Feedback on long drafts', why: 'A general helper that is good at feedback on long drafts and talking through structure.' },
      { slug: 'sudowrite', task: 'Fiction drafting', why: 'Built for fiction: brainstorming, describing scenes and continuing a draft in your style.' },
      { slug: 'novelcrafter', task: 'Planning a novel', why: 'Plans and organizes a novel, like characters, outlines and a story bible, with optional AI help.' },
    ],
    related: [
      { href: '/category/writing', label: 'All writing tools' },
      { href: '/compare', label: 'Compare two writing tools' },
    ],
  },
  {
    slug: 'best-ai-tools-for-students',
    topic: 'AI tools for students',
    audience: 'Students',
    title: 'Best AI tools for students',
    question: 'Which AI tools help students learn, not just finish homework?',
    metaDescription:
      'AI tools that help students study, research with sources and write better, many with free plans. Real prices listed.',
    problem: [
      'Students ask which AI tools are allowed, which are free, and which actually help them understand the material. Always check your school\u2019s rules first.',
      'We are oneTomorrow. These picks focus on learning: studying your own notes, finding real sources and improving your own writing.',
    ],
    picks: [
      { slug: 'gemini-notebook', task: 'Studying your own notes', why: 'Upload class notes or readings and get summaries, study guides and answers grounded in those sources.' },
      { slug: 'khanmigo', task: 'Tutoring', why: 'A tutor from Khan Academy that guides you to the answer instead of just giving it.' },
      { slug: 'perplexity', task: 'Research with sources', why: 'Answers with links to its sources, so you can check them and cite the originals.' },
      { slug: 'consensus', task: 'Finding research papers', why: 'Searches research papers and shows what studies found, useful for essays and lab reports.' },
      { slug: 'google-gemini', task: 'Explaining hard topics', why: 'Explains hard topics step by step and makes practice questions, with a free plan.' },
      { slug: 'otter-ai', task: 'Lecture transcripts', why: 'Transcribes lectures so you can search and review them later (ask permission to record).' },
      { slug: 'paperpal', task: 'Academic writing feedback', why: 'Academic writing feedback on grammar and clarity, with a free plan.' },
      { slug: 'jenni-ai', task: 'Outlining and citing', why: 'Helps outline and cite research writing, with a free plan to try.' },
    ],
    related: [
      { href: '/guides/free-ai-tools', label: 'Free AI tools' },
      { href: '/category/research-notes', label: 'All research and notes tools' },
    ],
  },
  {
    slug: 'ai-tools-under-20-a-month',
    topic: 'AI tools for $20 a month or less',
    audience: '$20 a month or less',
    sourceDate: 'December 20, 2026',
    sources: [
      { label: 'ChatGPT Plus monthly billing', href: 'https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus' },
      { label: 'Otter plans and usage limits', href: 'https://otter.ai/pricing' },
    ],
    title: 'AI tools for $20 a month or less',
    question: 'Which AI tools are worth paying for on a $20 budget?',
    metaDescription:
      'Compare AI tools against a $20 monthly budget. Check what is due today, which features cost extra and how annual billing works.',
    problem: [
      'Pick one task you repeat every week. ChatGPT Plus costs $20 a month in the US, billed monthly. That uses the full budget before any tax. For meeting notes alone, check whether Otter Basic covers the length and number of your meetings.',
      'Check the amount due today. A plan advertised at $15 a month with annual billing can require $180 up front. If you can spend only $20 today, look for monthly billing and confirm the total before checkout.',
    ],
    picks: [
      { slug: 'chatgpt-plus', task: 'One all-round helper', why: 'One general helper for writing, questions, images and more. Good if you only pay for one tool.' },
      { slug: 'claude-pro', task: 'Long documents and writing feedback', why: 'A general helper many people prefer for long documents, writing feedback and careful reasoning.' },
      { slug: 'google-gemini', task: 'Help inside Google apps', why: 'Paid tiers add more use of Google\u2019s models and work inside Google apps; a lower-cost tier is listed too.' },
      { slug: 'perplexity', task: 'Research with sources', why: 'Research with sources. The paid plan adds more in-depth searches.' },
      { slug: 'canva-ai', task: 'Design', why: 'Design for social posts, slides and flyers, with AI help built in.' },
      { slug: 'notion-ai', task: 'Notes and docs', why: 'AI inside your notes and docs: summaries, drafts and answers from your own workspace.' },
      { slug: 'grammarly', task: 'Writing everywhere', why: 'Better writing everywhere you type, from emails to reports.' },
      { slug: 'otter-ai', task: 'Meeting transcripts', why: 'Compare the recording limit with your longest meeting. Get permission before recording.' },
    ],
    related: [
      { href: '/budget', label: 'Build a stack to your budget' },
      { href: '/pricing', label: 'How we show pricing' },
    ],
  },
  {
    slug: 'free-ai-tools',
    topic: 'free AI tools',
    audience: 'Free',
    title: 'Free AI tools that are actually useful',
    question: 'Which AI tools can you use for free, without a trial that runs out?',
    metaDescription:
      'AI tools you can use for $0: free chat assistants, note tools, meeting notes and open-source apps. Limits noted, real pricing listed.',
    sourceDate:'December 23, 2026',
    sources:[
      {label:'Gemini Notebook standard limits',href:'https://support.google.com/gemininotebook/answer/17670842'},
      {label:'Microsoft Copilot personal use',href:'https://support.microsoft.com/en-us/microsoft-365-copilot/what-s-the-difference-between-microsoft-copilot-free-and-copilot-in-microsoft-365.'},
      {label:'Duck.ai daily usage',href:'https://safe.duckduckgo.com/duckduckgo-help-pages/duckai/usage-limits'},
      {label:'HubSpot Campaign Assistant',href:'https://www.hubspot.com/campaign-assistant'}
    ],
    problem: [
      'A recurring free allowance can help with a weekly task. A trial can run out before the next one. We include tools only when we can identify an ongoing free option.',
      'Try one small job with fictional information. For example, ask for three subject lines for a neighborhood book swap. Then check what you can still do without upgrading.',
      'For chat, look at daily limits. For documents, check how much material you can add. For software you install yourself, check computer requirements and whether a separate service charges for use.'
    ],
    picks: [
      { slug: 'google-gemini', task: 'General help', why: 'A capable general helper on the free plan, for questions, writing and planning.' },
      { slug: 'gemini-notebook', task: 'Questions about your documents', why: 'Free to use: ask questions about your own documents and get answers grounded in them.' },
      { slug: 'microsoft-copilot', task: 'Chat and images', why: 'Free chat and image help from Microsoft, built into Windows and Edge.' },
      { slug: 'duck-ai', task: 'Private chat', why: 'Ask a short question and check the daily allowance before starting a long chat.' },
      { slug: 'fathom', task: 'Call recordings', why: 'Check recording and transcript limits before your next call.' },
      { slug: 'hubspot-campaign-assistant', task: 'Marketing copy', why: 'Free help drafting marketing copy for ads, emails and landing pages.' },
      { slug: 'ollama', task: 'Running models on your computer', why: 'Free and open source: run AI models on your own computer. Your hardware does the work.' },
      { slug: 'jan', task: 'Offline desktop chat', why: 'A free, open-source desktop chat app that can run models offline.' },
    ],
    related: [
      { href: '/tools?free=1', label: 'Browse every tool with a free plan' },
      { href: '/guides/ai-tools-under-20-a-month', label: 'AI tools for $20 a month or less' },
    ],
  },
  {
    slug: 'where-should-a-trades-business-start-with-ai',
    topic: 'AI tools for a trades business',
    audience: 'Trades',
    title: 'Where should a trades business start with AI?',
    question: 'Which job should a roofing, HVAC, plumbing, landscaping, or small construction business try first?',
    metaDescription:
      'A short start for roofing, HVAC, plumbing, landscaping, and small construction: missed calls, quotes, invoices, and reviews, with prices from our catalog.',
    problem: [
      'You run a roofing, HVAC, plumbing, landscaping, or small construction business. The phone rings while you are on a job. Quotes and invoices wait until later. A finished job does not turn into a review on its own.',
      'We are oneTomorrow. AI is a partner for those jobs. You still set the price, talk to the customer, and approve what goes out. Start with one job below. Each price is read from our catalog.',
    ],
    picks: [
      {
        slug: 'goodcall',
        task: 'Missed calls while you are on a job',
        why: 'Let an AI phone agent answer when you cannot pick up. You set the greeting, the questions, and who a caller can be transferred to. Goodcall says callers are told they are speaking with an AI assistant. Every call is recorded, so you can review it afterward. Keep the AI and recording notice in your greeting. You decide what it is allowed to do.',
      },
      {
        slug: 'jobber',
        task: 'Quotes, invoices, and scheduling',
        why: 'Jobber is field-service software for a trades business. Send the quote, schedule the job, and invoice the customer from one place. Jobber also offers optional AI tools. Some, like the AI Receptionist, cost extra on Core. You can send quotes and invoices without them. You set the price.',
      },
      {
        slug: 'nicejob',
        task: 'Reviews after the job',
        why: 'Ask the customer for a review by text or email after the job. NiceJob sends those requests. Optional AI replies, on the Pro plan, can draft a response. Turn on approval mode so you read and approve each reply before it posts. Without it, replies post on their own. Ask every customer, not only the happy ones, and don\u2019t offer a reward for a good review.',
      },
      {
        slug: 'smith-ai-receptionist',
        task: 'Missed calls when you want a person as backup',
        why: 'Use this when a call may need a person to step in. Smith.ai answers the call and asks questions so you know what the caller needs. You can train it and try it before it takes live calls. If a call needs a person, it can be transferred to a live receptionist. Some live-agent help is a per-call add-on, so check what your plan includes. You set the greeting callers hear. Use it to tell callers they are talking with an AI and that the call is recorded.',
      },
    ],
    note:
      'We don\u2019t list a tool for social posts for a trades business yet. If you use an AI phone agent, set the greeting to tell callers they are talking with an AI and that the call is recorded. Some states, including Washington and California, require everyone on a call to agree before it is recorded. This is general information, not tax, legal, licensing, or insurance advice.',
    extraFaq: [
      {
        question: 'Is this tax, legal, licensing, or insurance advice?',
        answer:
          'No. This guide is general information to help you pick a first tool. It is not tax, legal, licensing, or insurance advice. You still decide what to send and what to charge.',
      },
    ],
    related: [
      { href: '/guides/where-should-a-real-estate-agent-start-with-ai', label: 'Where a real estate agent should start' },
      { href: '/guides/best-ai-tools-for-small-business', label: 'AI tools for a small business' },
    ],
  },
  {
    slug: 'where-should-a-real-estate-agent-start-with-ai',
    topic: 'AI tools for a real estate agent',
    audience: 'Real estate',
    title: 'Where should a real estate agent start with AI?',
    question: 'Which job should a real estate agent try first?',
    metaDescription:
      'A short start for a real estate agent: listing descriptions, social posts, virtual staging, missed calls, and reviews, with prices from our catalog.',
    problem: [
      'You show homes, write listings, and try to catch the phone between appointments. A listing still needs a description and a post. Calls still come in while you are with a client.',
      'We are oneTomorrow. AI is a partner for those jobs. You check the words before they go out. You are still the agent your client hired. Start with one job below. Each price is read from our catalog.',
    ],
    picks: [
      {
        slug: 'listing-ai',
        task: 'Listing descriptions, social posts, and virtual staging',
        why: 'Draft the listing description and a social post for one listing, then read both before you publish. Describe the home, not the kind of buyer it suits, and check every fact. You are still responsible for a fair, accurate listing. ListingAI can also virtually stage the listing photos. If you use staged photos, label them the way your MLS and state require. You approve what goes out.',
      },
      {
        slug: 'goodcall',
        task: 'Missed calls while you are with a client',
        why: 'Let an AI phone agent answer while you are in a showing or a meeting. You set the greeting, the questions, and who a caller can be transferred to. Goodcall says callers are told they are speaking with an AI assistant. Calls are recorded, so keep the AI and recording notice in your greeting. You decide what it is allowed to do.',
      },
      {
        slug: 'nicejob',
        task: 'Reviews from clients',
        why: 'Ask the customer for a review by text or email after you help a client. NiceJob sends those requests. Optional AI replies, on the Pro plan, can draft a response. Turn on approval mode so you read and approve each reply before it posts. Without it, replies post on their own. Ask every customer, not only the happy ones, and don\u2019t offer a reward for a good review.',
      },
      {
        slug: 'smith-ai-receptionist',
        task: 'Missed calls when you want a person as backup',
        why: 'Use this when a call may need a person to step in. Smith.ai answers the call and asks questions so you know what the caller needs. You can train it and try it before it takes live calls. If a call needs a person, it can be transferred to a live receptionist. Some live-agent help is a per-call add-on, so check what your plan includes. You set the greeting callers hear. Use it to tell callers they are talking with an AI and that the call is recorded.',
      },
    ],
    note:
      'We don\u2019t list a tool for offers or contracts yet. If you use an AI phone agent, set the greeting to tell callers they are talking with an AI and that the call is recorded. Some states, including Washington and California, require everyone on a call to agree before it is recorded. This is general information, not tax, legal, licensing, or insurance advice.',
    extraFaq: [
      {
        question: 'Is this tax, legal, licensing, or insurance advice?',
        answer:
          'No. This guide is general information to help you pick a first tool. It is not tax, legal, licensing, or insurance advice. You still decide what to send and what to charge.',
      },
    ],
    related: [
      { href: '/guides/where-should-a-trades-business-start-with-ai', label: 'Where a trades business should start' },
      { href: '/guides/best-ai-tools-for-small-business', label: 'AI tools for a small business' },
    ],
  },
];

export const BANNED_SLUG_PATTERN = /(monica|musicgpt|chatllm)/i;

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}
