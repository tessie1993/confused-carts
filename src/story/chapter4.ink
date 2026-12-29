// Shown as chapter 1, again: the same opening with small differences. The differences are the clues.
=== e1_before
narrator: Chapter One. Aiko the heron has one parcel to deliver. # proud
map: We did this one. Also, crane. # plain
narrator: The label says: Inside, The End of the Road. # plain
map: It did not say "Inside" last time. # shocked
narrator: Forget I said Inside. # shocked
koi: I told you the road ends at the sea. Look, the sea is on the road! # laughing
-> DONE

=== e1_after
fox: We passed that bridge twice. # plain
crane: Different bridge. # proud
{scarf == "": fox: It had my hat on it. The hat has a small hat now. # shocked|fox: It had my hat on it. My hat was wearing {scarf}. # shocked}
crane: Did we not have this talk before? # shocked
fox: Yes. You said "different bridge" last time too. # laughing
-> DONE

=== conquer_before
tanuki: Everybody is so lost, they will follow anyone who looks sure. # sly
dragon: I look sure! Follow me! # proud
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
beetle: Yes, {title}! Who are you? # dizzy
crane: The race is over, Goro. You can stop now. # plain
beetle: Stop what, {title}? # dizzy
crane: And all the carts are still behind me. They will not leave. # shocked
fox: They are not looking at you. They are looking at your luggage. # sly
-> DONE

=== e2_before
dragon: Before you face me, face yourself. Alone. On a haunted railway. # proud
crane: Is that wisdom? # plain
dragon: I need the time to practise. # shocked
-> DONE

=== e2_after
crane: I asked myself where the road ends. I said: ask the parcel. # plain
{shake == "shake": crane: So I asked. It turned round in its box and looked at my cart. # shocked|crane: So I asked. It hummed. My cart hummed back. # shocked}
crane: A white bird on the ghost train held up a sign: "PARCEL?" I waved back. # laughing
-> DONE

=== tengu_before
beetle: The sign says: "The thief is over there, in the mask. Not me. Him." # plain
tengu: At last, my scene! I am Kuro. Where is the princess? # proud
crane: You stole the compass needle! # angry
tengu: Did I? My script says love story. Beautiful handwriting. # plain
dragon: Is this about me? I am the one with the palace. # proud
tengu: Princess! # laughing
-> DONE

=== tengu_after
tengu: I am no thief. I am an actor. That needle came with the costume. # sad
fox: This piece says MIDDLE, PART TWO. And it points at Aiko. # plain
crane: START. MIDDLE. MIDDLE, PART TWO. What could be missing? # plain
fox: We may never know. # sad
crane: Oh well. I still have to deliver The End of the Road. # plain
-> DONE
