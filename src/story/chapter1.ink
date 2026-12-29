// Shown as chapter 1. Everybody sets off, nobody listens to the map.
=== w1_before
narrator: Chapter One. Aiko the stork has one parcel to deliver. # proud
map: Crane. # plain
narrator: The label says: The End of the Road. Nobody knows where that is. # sly
fox: I am going too! My cart says the end of the road is a noodle shop. # laughing
crane: Mine says it is left. Just finish, and we are home before the tea is cold. # plain
* [Go left]
  fox: Every cart says left. They all mean a different left. # sly
* [Go the other left]
  fox: The other left! Nobody ever looks there. # laughing
- -> DONE

=== w1_after
fox: We passed that bridge twice. # plain
crane: Different bridge. # proud
fox: It had my hat on it. # shocked
narrator: Also, somebody stole the needle of the Great Compass. Every cart is lost. # sly
map: That should have been your first line. # plain
-> DONE

=== bump_before
beetle: This bath is full. Tap DRIFT, quickly, to bump the cart beside you. # plain
crane: Bump people? That is rude. # shocked
beetle: Grandmother says it is fine if you say something nice. # proud
crane: What should I say? # plain
* ["Sorry!"]
  ~ cry = "Sorry!"
  beetle: Good. Say it before you bump. Then it is a warning. # plain
* ["Excuse me!"]
  ~ cry = "Excuse me!"
  beetle: Very good manners. Very bad for the other cart. # laughing
* ["Achoo!"]
  ~ cry = "Achoo!"
  beetle: Clever. Nobody can be angry at a cold. # laughing
- -> DONE

=== bump_after
beetle: You bumped me into a very hot bath. # dizzy
crane: I did say "{cry}" # plain
beetle: Lovely manners. I am still cooking. # laughing
beetle: Then an old lady in a towel threw a dumpling at me. It tasted like home. # shocked
beetle: A total stranger! She asked if I eat enough vegetables. # laughing
-> DONE

=== w2_before
tanuki: Lost? I sell maps! Very accurate. Only fifty gold. # sly
crane: I have a parcel and half a rice ball. # sad
tanuki: Lucky you, this noodle canal is full of gold. Grab thirty coins. # laughing
crane: Who drops gold in soup? # shocked
tanuki: My last customer. He was following my map. # proud
-> DONE

=== w2_after
crane: This map is a drawing of your face. # shocked
tanuki: And you found me right away. Accurate! # proud
map: That face looks a lot like me. # plain
narrator: Nobody asked you. # angry
map: Somebody should. I am the only one here who is a map. # sad
-> DONE

=== w3_before
koi: The road ends at the sea. Everything ends at the sea. Dinner is there. # plain
crane: This road goes over a rainbow, Namiko. # plain
koi: Then the sea is up. Hold BOOST on straight road, before dinner is cold. # proud
crane: And if I am last? # plain
koi: Then you wash up. In the sea. After dinner. # plain
-> DONE

=== w3_after
koi: We flew over a road just now. # plain
crane: I saw. It looked familiar. # plain
koi: It had us on it. We looked hungry. # shocked
map: The road is a circle. Look at me. I have a circle on me. # angry
narrator: That is from a teacup. # sly
-> DONE

=== w4_before
crane: A quiet drive at last. Just me, the parcel and a firework factory. # plain
crane: Cart, today we only race the clock. Tell me honestly. Do you know the way? # plain
crane: It rolled backwards. I will take that as a no. # sad
narrator: A sign on the factory says: No quiet drives. # sly
-> DONE

=== w4_after
crane: I chased a pale cart the whole way. It took all my favourite corners. # plain
crane: It was me, from earlier. Very rude. # shocked
crane: And a white bird at the start line keeps waving a form at me. So friendly! # laughing
narrator: Just a bird. Not important. Drive on. # sly
-> DONE

=== daruma_before
fox: A signpost! "Stolen needle this way. Signed, not the thief." # laughing
crane: How helpful. # plain
daruma: I am Dai! I have fallen over seven times and stood up nine! # proud
crane: That is not possible. # shocked
daruma: And yet! Want my needle piece? Beat me home. Bump me and bits fall off. # proud
crane: "{cry}" That was for later. # plain
-> DONE

=== daruma_after
daruma: I did not fall. I lay down. Very fast. # dizzy
crane: The piece says START on it. And it points at me. # plain
fox: You are standing in the way. # plain
crane: Oh, sorry. I will go over there. Now it points at me over there. # shocked
fox: You are really good at being in the way. # laughing
-> DONE
