// Shown as chapter 1, again: the same opening with small differences. The differences are the clues.
=== e1_before
narrator: Chapter One. Aiko the heron has one parcel to deliver. # proud
narrator: The label says: Inside, The End of the Road. # plain
map: Crane. And the label did not say "Inside" last time. # shocked
narrator: Forget I said Inside. # shocked
koi: I said the road ends at the sea. So the sea got up to meet us! # laughing
kappa: A ticking parcel and two gates. All go first. I insist on being sixth. # plain
-> DONE

=== e1_after
fox: We passed that bridge twice. # plain
crane: Different bridge. # proud
{
- scarf == "a hat": fox: My hat was on it, wearing a hat. Two hats, and still no head. # shocked
- scarf == "a scarf": fox: My hat was on it, wearing a scarf. A scarf, and no neck! # shocked
- else: fox: It had my hat on it. Still no head. It is taking it badly. # shocked
}
crane: Did we not have this talk before? # shocked
fox: Yes. You said "different bridge" last time too. # laughing
-> DONE

=== conquer_before
tanuki: Everybody is so lost, they will follow anyone who looks sure. # sly
dragon: I look sure! I have been sure in all the wrong places. Follow me! # proud
tanuki: Bump a cart three times. It gets muddled and works for you. # sly
tanuki: Every helper brings you rice. Most rice wins. # plain
crane: And what will they call me? # plain
* [Boss]
  ~ title = "boss"
  tanuki: Boss. Good. Even Ryo can remember that. # laughing
* [Captain Goose]
  ~ title = "Captain Goose"
  tanuki: Wrong bird. Great name. # laughing
* [Mum]
  ~ title = "Mum"
  tanuki: Perfect. Nobody says no to Mum. # laughing
- -> DONE

=== conquer_after
dragon: I am a prince. I follow nobody. Yes, {title}! # dizzy
crane: The race is over, Ryo. You can stop now. # plain
dragon: Stop what, {title}? # dizzy
crane: And all the carts are still behind me. They will not leave. # shocked
fox: They are not looking at you. They are looking at your luggage. # sly
-> DONE

=== e2_before
dragon: Before you face me, face yourself. Alone. On a haunted railway. # proud
crane: Is that wisdom? # plain
dragon: It is trains. When you hear a whistle, change sides. # plain
crane: And who do I race? # plain
dragon: The clock. And your own ghost. I need the time to practise. # shocked
-> DONE

=== e2_after
crane: I asked myself where the road ends. I said: ask the parcel. # plain
{shake == "shake": crane: So I asked. It turned round in its box and looked at my cart. # shocked|crane: So I asked. It hummed. My cart hummed back. # shocked}
crane: A white bird on the ghost train held up a sign: "PARCEL?" I waved back. # laughing
narrator: Still just a bird. Stop waving at the bird. # angry
-> DONE

=== tengu_before
beetle: The sign says: "The thief is over there, in the mask. Not me. Him." # plain
tengu: At last, my scene! I am Kuro. Where is the princess? # proud
crane: You stole the compass needle! Give it back, or I beat you to the line. # angry
tengu: Did I? My script says love story. Beautiful handwriting. # plain
dragon: Is this about me? I am the one with the palace. # proud
tengu: Princess! Stand still while I fan you off the roof! # laughing
-> DONE

=== tengu_after
tengu: I am no thief. I am an actor. That needle came with the costume. # sad
fox: This piece says MIDDLE, PART TWO. And it points at Aiko. # plain
crane: START. MIDDLE. MIDDLE, PART TWO. What could be missing? # plain
fox: We may never know. # sad
crane: Oh well. I still have to deliver The End of the Road. # plain
-> DONE
