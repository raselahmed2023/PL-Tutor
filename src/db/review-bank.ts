import cards from "./review-cards.json";
import type { BankQuestion } from "../server/quiz-service";

const decks: Record<string,string[][]> = cards;

// Five new associations and five prerequisite/review associations per checkpoint.
// Both recall directions are tested. The attempt service shuffles options again.
export function reviewBank(code:string,title:string):BankQuestion[] {
  const deck = decks[code+"/"+title];
  if (!deck || deck.length !== 10) throw Error("Missing review deck for "+title);
  const bn = /^PL-(ARA|CHN|TUR)-/.test(code);
  return deck.flatMap(([term,meaning],i) => [0,1].map(side => {
    const prompt = side === 0
      ? bn ? `“${meaning}” বোঝাতে কোনটি ব্যবহার করবে?` : `Which term or expression fits this description — ${meaning}?`
      : bn ? `“${term}” বলতে কী বোঝায়?` : `What does “${term}” mean in this context?`;
    const options = [1,3,4].map(n=>deck[5*Math.floor(i/5)+(i+n)%5][side]);
    const correctIndex = (i+side)%4;
    options.splice(correctIndex,0,deck[i][side]);
    return {id:"q"+(2*i+side+1),prompt,options,correctIndex};
  }));
}
