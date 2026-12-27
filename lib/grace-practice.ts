import {interpretRequest} from './grace-dialogue';

// Share the practice material with the guides. No visitor details enter the examples.
export const practice={
  email:'Try this prompt. “Write a friendly email under 60 words asking the garden club to move Saturday’s meeting from 10 to 11. Ask for confirmation by Thursday. Leave the location out.”',
  meeting:'Try these made-up notes. “Sam will order 12 chairs by Tuesday. Lee suggested blue. The group chose no color yet. Cost is still open.” Ask for decisions, actions with owners and dates, and unresolved questions.',
  reading:'Try the same short public paragraph twice. First read it at your usual pace. Then listen at a comfortable speed and pause after each sentence. Which way makes it easier to explain the main idea?',
  lesson:'Start with a fictional class. Ask for three questions about the water cycle and an answer key. Check the answers and adjust the reading level.',
  image:'Try asking for a picture of two blue bicycles by a yellow gate, with no words. Count the bicycles and check the colors before using the picture.'
};

export function practiceFor(input:string){
  switch(interpretRequest(input).topic){
    case 'write an email':return practice.email+' Check that the new time is a request, not a confirmed change.';
    case 'summarize meeting notes':return practice.meeting+' Check that blue is still a suggestion.';
    case 'plan a lesson':return practice.lesson;
    case 'read aloud':return practice.reading;
    case 'create an image':return practice.image;
    default:return '';
  }
}
