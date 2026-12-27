import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {preferredVoice} from '../lib/grace-dialogue';

test('a local enhanced voice takes priority over a default or network voice',()=>{
  const voices=['Default','Allison','Samantha (Enhanced)'].map((name,i)=>({name,lang:'en-US',localService:i!==1,default:i===0})) as SpeechSynthesisVoice[];
  expect(preferredVoice(voices)?.name).toBe('Samantha (Enhanced)');
  expect(preferredVoice([voices[1]])).toBeUndefined();
});

test('capture waits through thinking pauses and never sends partial audio on timeout',()=>{
  const messages:any[]=[];
  class Processor {port={postMessage:(data:unknown)=>messages.push(data)}}
  let capture:any;
  runInNewContext(readFileSync('public/grace-capture.js','utf8'),{
    AudioWorkletProcessor:Processor, sampleRate:48000,
    registerProcessor:(_:string,C:any)=>{capture=new C()}
  });
  function feed(seconds:number,level:number){
    const frame=new Float32Array(960).fill(level);
    for(let i=0;i<seconds*50;i++)capture.process([[frame]]);
  }
  capture.port.onmessage({data:'explain'});
  feed(5,0.1);feed(2,0);feed(7,0.1);
  expect(messages).toHaveLength(0);
  feed(4,0);
  expect(messages).toHaveLength(1);
  expect(messages[0].length).toBeGreaterThan(13*16000);
  capture.port.onmessage({data:'explain'});
  feed(46,0.1);
  expect(messages[1]).toEqual({tooLong:true});
});

test('opt-in rehearsal is private and separate from the microphone',async({page})=>{
  test.skip(process.env.VERCEL_ENV!=='preview','Preview-only control');
  const leaks:string[]=[];
  page.on('request',r=>{if((r.url()+(r.postData()||'')).includes('privatecanary'))leaks.push(r.url())});
  await page.addInitScript(()=>{
    localStorage.setItem('cookieConsent','declined');
    (window as any).requests=0;
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){(window as any).requests++;throw Error()}}});
  });
  await page.route('**/api/grace/catalog',r=>r.fulfill({json:[{slug:'writer',name:'Writer',tagline:'Email writing',has_free_tier:true,pricing_summary:'Free plan',last_verified_at:'2026-12-01'}]}));
  await page.goto('/');
  await page.getByText('Preview a more natural conversation').click();
  await page.getByRole('button',{name:'Try the simulation'}).click();
  await page.getByLabel('Your words').fill('I have to write an email to a client and I need something free privatecanary');
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page.getByText(/I’d start with Writer/)).toBeVisible();
  await page.getByRole('button',{name:'End simulation'}).click();
  expect(await page.evaluate(()=>(window as any).requests)).toBe(0);
  expect(leaks).toEqual([]);
});

import {interpretRequest} from '../lib/grace-dialogue';
test('corrections replace the task and retain device constraints until explicitly changed',()=>{
  const change=interpretRequest('Write an email, actually help me recap a call','write an email iphone');
  expect(change.task).toBe('summarize meeting notes iphone');
  expect(interpretRequest('on my iPad',change.task).task).toBe('summarize meeting notes ipad');
  expect(interpretRequest('I have no budget',change.task).free).toBe(true);
  expect(interpretRequest('I need to reply to a client').task).toBe('write an email');
});

test('a three-second thinking pause keeps task and filters in one response',()=>{
  for(const [command,rate] of [['explain',44100],['listen',48000]] as const){
    const messages:any[]=[];
    class Processor {port={postMessage:(data:unknown)=>messages.push(data)}}
    let capture:any;
    runInNewContext(readFileSync('public/grace-capture.js','utf8'),{
      AudioWorkletProcessor:Processor,sampleRate:rate,
      registerProcessor:(_:string,C:any)=>{capture=new C()}
    });
    const feed=(seconds:number,level:number)=>{
      const frame=new Float32Array(rate/50).fill(level);
      for(let i=0;i<seconds*50;i++)capture.process([[frame]]);
    };
    capture.port.onmessage({data:command});
    feed(2,0.1);feed(3,0);
    expect(messages).toHaveLength(0);
    feed(1,0.2);feed(4,0);
    expect(messages).toHaveLength(1);
    expect(messages[0].length).toBeGreaterThan(5.8*16000);
    expect(messages[0].at(-6000)).toBeGreaterThan(6000);
  }
});

import {removableDevice,requestTurn} from '../lib/grace-dialogue';
import {practiceFor} from '../lib/grace-practice';
test('removing a platform leaves accessibility and spending constraints in place',()=>{
  expect(removableDevice('Read aloud on my iPhone with VoiceOver under $5')).toEqual({query:'Read aloud with VoiceOver under $5',label:'iPhone'});
  expect(removableDevice('Email on Android and iOS')).toBeUndefined();
  const pending=requestTurn('on my android','',{free:true}).pending;
  const reset=requestTurn('any device','',pending).pending;
  expect(requestTurn('write an email','',reset)).toMatchObject({task:'write an email',free:true});
  expect(interpretRequest('write an email on my iphone actually on my android')).toMatchObject({task:'write an email android'});
  expect(interpretRequest('summarize meeting notes for free actually paid is fine')).toMatchObject({task:'summarize meeting notes',paid:true,free:false});
});

test('five practice tasks stay independent of personal text and match their guides',async()=>{
  const {getGuide}=await import('../lib/guides');
  const cases=[
    ['reply to a client','write-an-email'],['recap a call','summarize-meeting-notes'],
    ['read aloud','reading-help'],['plan a lesson','best-ai-tools-for-teachers']
  ];
  for(const [query,slug] of cases){
    const sample=practiceFor(query+' privatecanary');
    expect(sample.length).toBeGreaterThan(60);
    expect(sample).not.toContain('privatecanary');
    expect(getGuide(slug)?.problem.join(' ')).toContain(sample.slice(0,60));
  }
  expect(practiceFor('make a picture')).toContain('bicycles');
  expect(practiceFor('My Library')).toBe('');
});
