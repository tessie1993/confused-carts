// What every road and every mode says for itself, and what every driver says after a race.
// Road: two signs (shown while it loads) and two excuses. Mode: a sign, two excuses, two brags.
// Driver: three excuses and three brags, in their own voice. Lines are split by |, at most 90 characters.
const road = (signs, excuses) => ({ signs: signs.split('|'), excuses: excuses.split('|') });
export const ROADSAID = {
  eight: road('Rainbow: one way. The other way is also the rainbow.|Please do not fall off the pretty part.', 'I was upside down and nobody told me which way was sorry.|The rainbow had too many colours. I picked the slow one.'),
  river: road('Carp Stream. The carp are not giving directions today.|Mud shortcut: short for some.', 'I took the shortcut. The shortcut took me.|A carp looked at me and I lost my train of thought.'),
  spine: road('This road is a dragon. Do not tell the dragon.|Highest road. Lowest hand rail.', 'The dragon moved. I am almost sure it moved.|I looked down, and down looked back.'),
  noodle: road('No swimming. The soup has had enough.|Today: broth, going both ways.', 'I drove in the slow broth. It was very tasty broth.|The noodles were longer than my plans.'),
  bath: road('Please wash your wheels before entering.|Hot water ahead. Cold water behind. Choose a towel.', 'My glasses steamed up and I am not even wearing any.|I stopped to soak. It seemed polite.'),
  bamboo: road('All bamboo looks different. To bamboo.|You have been here before. So has this sign.', 'I counted bamboo to find my way and lost count at four.|The gate I wanted was closed for the next lap only.'),
  kites: road('Windy. Hold on to your opinions.|Look up, not for too long.', 'The wind had a different idea, and the wind is bigger.|I waved at a kite and the road left.'),
  glass: road('Ice. The fish below are laughing quietly.|Brake here. It will not help.', 'I turned the wheel and the lake did not care.|A fish under the ice gave me bad advice.'),
  monkey: road('Monkeys bathing. Please do not join.|Downhill for a long time, then surprise.', 'A monkey splashed me and then acted innocent.|I rolled downhill and forgot to roll the right way.'),
  maple: road('Hairpin. Then another. Then we lose count.|The leaves are red. They are not embarrassed, just red.', 'By the fifth hairpin I was facing my own back.|I took the mud cut. Mostly the mud took it.'),
  petals: road('Short lap. Long party.|Please do not sweep the petals. They are busy.', 'A petal landed on my eye at the worst moment. All lap.|The lap was so short I finished the wrong one.'),
  teahouse: road('You are very small. This is not a comment on your driving.|Do not wake the cat. The cat is a hazard with feelings.', 'A chopstick started it.|I got lost under a saucer and lived there for a while.'),
  whale: road('Please do not tickle the road.|The road breathes. Stay calm.', 'The road took a deep breath at a bad moment.|I was thrown by a tail, which is not in the rules I did not read.'),
  drums: road('No loud driving. The road is loud enough.|Jump now. Land later. Think in between.', 'I was still in the air when the race carried on.|The drum said boom and I believed it.'),
  greatwave: road('Wave ahead. Also above.|Surfing not included.', 'The wave curled and so did my courage.|I came out of the tunnel the same way I went in.'),
  lanterns: road('One thousand lanterns. One of them knows the way.|The river flows left, unless you are on it.', 'The lights were very pretty and very in the way.|I rode the current that goes home.'),
  foxwed: road('Wedding in progress. Gifts welcome. Carts less so.|This gate is real. The next one says that too.', 'The bride looked at me and I drove into a paper door.|A door was there on lap one. It left on lap two.'),
  castle: road('Please keep off the roof. Except today.|The keep is that way. Round, and round.', 'I went round the keep until the keep got bored.|The roof tiles clapped and I thought it was for me.'),
  fireworks: road('No matches. No sparks. No jokes about matches.|You are now leaving the ground.', 'I was fired. From a cannon. It was not personal.|A rocket and I swapped lanes. It is winning.'),
  volcano: road('Mountain is in a bad mood. Please be nice.|Warm floor. Very warm. Keep moving.', 'The mountain sneezed on my half of the road.|I slowed down to apologise to the volcano.'),
  moon: road('No rice pounding after midnight. It is always midnight.|Gravity: sold separately.', 'I jumped and I am still waiting to come down.|A rabbit pounded the rice and also my lap time.'),
  ghost: road('Trains run on time. Which time is not stated.|Mind the gap. Mind the ghost in the gap.', 'The train was early. I was also early. That was the problem.|I lost to a train that is not even alive.'),
  palace: road('All doors lead somewhere. Regret is somewhere.|Visitors are kindly asked to be lost.', 'I came out of a room I had not gone into.|The palace moved the finish line to another floor.'),
  ring: road('No walls. No refunds.|The sea is deep and very welcoming.', 'The edge was closer than it promised.|I bumped bravely in the wrong direction.'),
};
const mode = (signs, excuses, brags) => ({ signs: signs.split('|'), excuses: excuses.split('|'), brags: brags.split('|') });
export const MODESAID = {
  race: mode('First across wins. Nobody said across what.', 'Everybody else started first, in front of me.|I was in first place in my head the whole time.', 'First! I checked twice and then once more.|I won, and I know which way I did it.'),
  trial: mode('Only you. Please do not argue with your ghost.', 'My ghost cheated. It knew everything I was going to do.|I was alone and still came second.', 'I beat me. I was very gracious about it.|My ghost wants a rematch. My ghost can wait.'),
  knockout: mode('Last cart gets a free ride. Nobody wants it.', 'The cloud and I have an understanding now.|I was only last for one second. It was the second.', 'The cloud looked at me and went to someone else.|Not last, never last, mostly not last.'),
  confusion: mode('Rules change often. Complaints box moves too.', 'I had mastered the old rule.|Left was right, and I am only one of those.', 'I did not understand a single rule and won anyway.|Confusion is easy if you were already confused.'),
  coins: mode('Gold on the road. Finders, keepers, droppers.', 'I had lots of gold. It is visiting other carts now.|The coins rolled away when they saw me.', 'I am rich and I cannot see over it.|Every coin picked itself up for me.'),
  ring: mode('Three lanterns each. Spend them badly.', 'I was bumping the sea and the sea bumped back.|My lanterns left early to get a good seat.', 'Everyone else is swimming. I am dry and smug.|Last one standing, mostly sitting.'),
  conquer: mode('Lost carts follow anyone who looks certain.', 'My helpers helped someone else.|I muddled myself and followed me.', 'Six carts follow me and not one knows why.|I am a leader now. Nobody tell them I am lost.'),
};
const who = (excuses, brags) => ({ excuses: excuses.split('|'), brags: brags.split('|') });
export const WHOSAID = {
  crane: who('The parcel wanted to stop.|I signalled politely. The others did not read it.|I would have won, but I had a delivery to think about.', 'Delivered! Well, one of us was.|The parcel is very proud. It is humming.|I won and I said sorry to everyone, in order.'),
  fox: who('I let them win so they trust me later.|My hat was leading. I followed the hat.|I turned into a second fox and it drove worse.', 'I won by being exactly where nobody looked.|First! My hat will not hear about this.|A trick, a turn, a noodle. That is how.'),
  koi: who('Water does not hurry. Carts should know that.|The road was going uphill to the sea, which is wrong.|I was following a very interesting puddle.', 'Downstream all the way. Even the uphill parts.|The sea said well done. It sounded like a wave.|I flowed past them all. Slowly. Then fast.'),
  dragon: who('I came second on purpose. It is more dramatic.|The finish line bowed too late.|A lesser cart was in my royal way. All of them.', 'As foretold, by me, this morning.|You may all clap. Twice.|I have added this road to my palace.'),
  beetle: who('I stopped for a dumpling. It was on my way. Nearly.|I was at the front, and then I was at the back. Magic.|Grandmother says second is a good place to think.', 'I did not notice anyone in front. There was no one.|Grandmother, look, I came first and I wiped my feet.|Slow and heavy wins. Also boost.'),
  tanuki: who('I sold my place to a very nice customer.|The map I used was one of mine. Big mistake.|It is not losing. It is a discount on winning.', 'First place! No refunds.|Buy the winning map. It is the same map.|I won fairly. That will cost extra.'),
  daruma: who('I did not lose. I lay down, very far back.|I rolled. It is a kind of driving.|One eye saw the road. The other eye is not painted yet.', 'I never fall! And today I never even wobbled much.|Seven times down, eight times round, first once.|Paint my second eye. No, wait, one more race.'),
  kappa: who('I bowed at the finish line, before the finish line.|I let everyone go first. They took me seriously.|My dish ran dry and so did I.', 'I am terribly sorry to have won.|Such an honour. I did not mean it at all.|I came first and held the gate for the others.'),
  cat: who('I gave my luck away by accident. Now I want it back.|I waved at the right moment for somebody else.|A black cart crossed my road. It was behind me.', 'Luck! It is mine and I am keeping it.|Wave, everyone. Wave at the winner.|I did nothing and it worked. As planned.'),
  rabbit: who('I thought I saw a rice ball. I did see a rice ball.|I hopped over the finish line and missed it.|Racing on an empty stomach is called bravery.', 'First to the finish, first to the snacks.|I won and now I am hungry in a winning way.|Hop, hop, gold.'),
  kasa: who('Forecast was sunny. I was not ready for sunny.|I blew the wrong way, which is the wind doing it.|I only have one leg. It was tired.', 'Forecast: me, first. I was right for once.|The wind and I are no longer arguing. Today.|I rained on their plans. Literally.'),
  tengu: who('I was letting the students practise.|I taught the winner everything. So I also won.|The road was not up to my standard.', 'As I taught myself this morning.|Observe: first place, with perfect posture.|I invented winning. You are welcome.'),
};
