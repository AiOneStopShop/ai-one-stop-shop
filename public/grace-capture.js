// Capture only the response window, never Grace's audio. Downsample mono to 16 kHz.
class GraceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.port.onmessage=({data})=>{
      const explaining=data==='explain'||data==='explain-long';
      this.thinking=16000*(data==='explain-long'||data==='listen-long'?6.5:3.6);
      // Short navigation commands stay responsive. A longer follow-up can
      // become a new request, so allow the same pause as the opening turn.
      this.pause=explaining?this.thinking:16000*1.5;
      this.skip=Math.ceil(sampleRate*0.12);
      this.audio=new Int16Array(16000*(explaining?45:20));
      this.index=this.phase=this.sum=this.count=this.power=this.last=this.first=this.voiced=0;
    };
  }
  process(inputs) {
    const channel=inputs[0]?.[0];
    if(!channel || !this.audio) return true;
    for(const value of channel){
      if(this.skip>0){this.skip--;continue}
      this.sum+=value;
      this.count++;
      this.phase+=16000;
      if(this.phase<sampleRate) continue;
      this.phase-=sampleRate;
      const sample=this.sum/this.count;
      this.sum=this.count=0;
      this.audio[this.index++]=Math.max(-32768,Math.min(32767,sample*32767));
      this.power+=sample*sample;
      if(this.index%320) continue;
      if(this.power/320>0.0001){ if(!this.first)this.first=this.index; this.last=this.index; this.voiced++; }
      if(this.voiced===60)this.pause=this.thinking;
      this.power=0;
      if(this.index===this.audio.length && this.index-this.last<this.pause){
        // Never submit a truncated explanation as though it were a complete answer.
        this.audio=null;
        this.port.postMessage({tooLong:true});
        break;
      }
      if(this.index===this.audio.length || (!this.voiced && this.index>=16000*12) || (this.voiced>=6 && this.index-this.last>=this.pause)){
        const audio=this.audio.slice(Math.max(this.first-2240,0),this.voiced>=6?this.last+4800:0);
        this.audio=null;
        this.port.postMessage(audio,[audio.buffer]);
        break;
      }
    }
    return true;
  }
}
registerProcessor('grace-capture',GraceCapture);
