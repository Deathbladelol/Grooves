// The screenplay: every cutscene, every call and every line people say during the story. film.js plays it, make/script.py reads it to record the voices.
//   == name | part | cut, call or say      cut: a filmed scene. call: on the phone while you play on. say: out loud while you play on
//   @ place                                where the numbers count from: x along the front of the house, y into it, in metres; turns in degrees, 90 looks into the house
//   * direction                            see film.js: at, walk, turn, do, pose, mood, look, hold, cam, shot, wait, music, sound, fade, title, tint, car, prop
//   who [mood, shot, gesture, pause] words   shot: cu ecu mcu ots two wide low high push back react. pause: "after 1.5" or "before 1"
//   <sigh> <laugh> <gasp> <sniff> <cough> <groan> <chuckle> are sounds, not words. They are not shown
export default String.raw`
== door | 0 | cut
@ bank
* tint past
* black
* music dark
* kaz at 7.5 -1.5 -90
* kaz hold phone
* kaz mood tense
* wait .5
* title Three years ago | 
* cam 11.5 -9.5 1.1 to 10.0 -6.2 1.35 look kaz fov 36 secs 8
* fade in 2
* wait 2.6
kaz [tense, keep, after .5] Ox. I'm at the door. Where's the car?
kaz [worried, cu, look away, after .3] You said two minutes. It's been six.
* kaz look -6 -14 1
kaz [scared, push, whisper, after .6] Come on, man. Pick up. Pick up.
* sound siren
* car cop1 cop 19 -7.6 158 lights
* car cop2 cop -4 -8.0 22 lights
* cop1 drive 7
* cop2 drive 7
* cam 7.5 1.0 2.2 to 7.5 1.4 1.7 look 7.5 -8 .9 fov 48 secs 3
* wait 1.5
* cop1 stop
* cop2 stop
* extra copA cop 11.8 -5.9 128 aim
* extra copB cop 3.4 -6.1 52 aim
* extra hale hale 8.6 -6.6 97 none
hale [angry, wide, shout, after .2] Police! Down on your knees! Let me see those hands!
* kaz hold none
* kaz pose hands
* shot cu kaz
* wait 1.6
* kaz pose kneel
* wait .8
* hale walk 7.7 -3.4 1.3
* shot low hale
* wait 1.6
hale [cold, low] All on our own, are we? That's a shame. Where are your friends?
* kaz look hale
kaz [cold, cu, before .7, after .8] What friends?
hale [smirk, cu, after .3] Oh, you'll like it inside. They've got a whole wing for the loyal ones.
* shot ecu kaz
* kaz look -14 -10 1
* kaz mood sad
* wait 1.8
* sound celldoor
* black
* wait 1.4

== back | 0 | cut
@ garage
* tint none
* fade out 0
* kaz at -9.5 -5.2 0
* music rain
* cam -26 -9.5 1.3 to -14 -8.2 1.6 look -3 -3 2.6 fov 40 secs 8
* fade in 1.6
* title Kurohama, twenty to twelve | Midnight Rain
* kaz walk 1.0 -4.6 1.25
* wait 4.4
* shot cu kaz
* kaz look up
kaz [calm, cu, quiet, after 1.0] Three years. Same rain.
* cam 5.2 -9.0 .55 to 4.6 -7.6 .7 look 6 -.2 3.5 fov 44 secs 4
* wait 2.8

== loan | 0 | cut
@ garage
* kaz at 7.5 1.2 90
* mika at 8.5 10.9 -140
* boss at 7.4 9.7 50
* goon at 5.9 9.2 40
* mika pose cross
* goon pose cross
* music tense
* cam 5.6 6.2 1.5 to 6.3 7.0 1.5 look 8.1 10.4 1.45 fov 38 secs 5
boss [calm, keep] Two hundred and fifty thousand, Miss Sorano. By Friday.
mika [angry, cu] I can count.
boss [smirk, ots] Can you? Your father couldn't. And look where that got him.
* mika pose none
* mika walk 8.0 10.4 1.6
mika [angry, ecu, quiet, point, after .3] Say one more word about my father.
boss [cold, cu, open] Mister Crowe's a patient man. This building isn't. Old wires. Dry wood. All this oil lying around.
* kaz walk 7.5 6.2 1.3
* shot back kaz
* wait 1.3
kaz [cold, low, before .2] Is there a problem?
* boss turn kaz
* goon turn kaz
* boss look kaz
boss [cold, mcu] We're closed.
kaz [cold, push] So was I. For three years.
* mika look kaz
* mika mood shocked
* shot cu mika
* wait .6
mika [shocked, cu, whisper, after .6] Kaz?
boss [smirk, two] <chuckle> Well. He said you might turn up. He said you'd be thinner.
kaz [cold, cu, slow] Walk out. While you still know how.
* boss mood happy
boss [happy, low, wave] Break something of his. Start with the hands.
* goon walk 6.6 8.0 2

== home | 0 | cut
@ garage
* kaz at 7.9 8.6 60
* mika at 9.0 10.6 -120
* music sad
* cam 5.4 11.9 1.7 to 5.9 11.2 1.6 look 8.5 9.6 1.4 fov 40 secs 7
* wait 1.4
kaz [warm, keep, look down, neck] You changed the locks.
mika [cold, cu, after .3] You could've called.
kaz [sad, ots, shrug] They kept my phone.
mika [angry, mcu, open] For three years? They've got phones in there, Kaz. They've got paper. They've got stamps.
kaz [sad, cu, look down, quiet, after .4] I know.
mika [sad, push, slow] He died in March. I stood there on my own, with a hundred people telling me how sorry they were. And I kept looking at the gate.
* shot ecu kaz
* wait 1.2
kaz [sad, ecu, look down, quiet, before .3] I heard.
mika [angry, cu, after .4] You heard.
* mika turn 30
* mika walk 10.3 11.9 1.2
* shot wide kaz mika
* wait 1.2
* mika pose lean
mika [tired, mcu] <sigh> Crowe bought the loan the week I buried him. A quarter of a million. It grows while I sleep.
* kaz walk 9.2 11.0 1.2
kaz [cold, cu, fist] It was his job I went down for. And somebody called the cops. Somebody told them which door.
* mika pose none
* mika turn kaz
mika [worried, ots] And you're going to find out who.
kaz [cold, cu, slow] I'm going to ask him why.
mika [plead, push, look kaz, before .3, after .8] Just don't end up back in there. I'm all out of people, Kaz.
* kaz do nod
* shot two kaz mika
* wait 1.3
* music warm
mika [warm, mcu, toss] Your coupe still runs. I turned her over every Sunday. Don't read anything into it.
kaz [warm, cu, small nod] I won't.
mika [calm, two, wave] Go see Ox. He's got a shop now. With a cash register and everything. He's been waiting to see you. He won't say it.

== dry | 1 | cut
@ guns
* kaz at 3.4 6.3 90
* ox at 3.4 9.3 -90
* cam 1.0 3.2 1.6 to 1.6 4.0 1.6 look 3.4 8.6 1.5 fov 42 secs 5
* ox mood shocked
* wait .8
ox [shocked, keep, after .5] No.
ox [happy, cu, open, loud] <laugh> No! Look at you! There's nothing left of you!
kaz [warm, ots] You got a shop.
ox [happy, mcu, chest] I got a shop! Iron, vests and advice. I pay taxes, Kaz. Me! I got a little stamp.
kaz [happy, cu] <chuckle> You got a stamp.
* ox mood sad
* ox look down
* music sad
* shot cu ox
* wait 1.4
ox [sad, cu, look down, quiet] I should've come to see you.
kaz [calm, ots] It's four hours on the bus.
ox [sad, cu, look away, after .3] Yeah. Yeah, that's what I told myself.
kaz [calm, push, slow, after .3] That night. I called you. You didn't pick up.
ox [worried, cu, neck, look away, fast] The engine died on me. I told them that. I told Ren that. By the time I got it going, there were blue lights from one end of the street to the other.
kaz [warm, mcu] I know. It's okay.
ox [pain, ecu, look down, quiet, after .9] It's not okay, little brother.
* music tense
* prop pistol 3.35 7.95 1.02 0
* sound gun
* ox do slam
* cam 3.9 6.2 1.5 to 3.8 6.6 1.35 look 3.35 7.95 1.03 fov 34 secs 3
ox [calm, keep, before .3] Here. That one's on the house. Because I missed you.
kaz [cold, cu, shake] I didn't come for that.
* ox look 5 -4 1.4
* light 4 -3 1 9 1 .95 .8
ox [cold, cu, slow, after .2] No. But they did.
* kaz turn -60
* shot back kaz
* wait .7
ox [tense, mcu, point] Black sedan. Engine running. You've been out one hour, and you already got an audience.

== dry_out | 1 | call
ox [happy] <laugh> And that was the quiet part of town!
kaz [calm] You always get customers like that?
ox [warm] Only since you walked in. Mika's got something for you. She's at the garage. And hey. Pick up what they dropped. I'm a shop, not a charity.

== book | 2 | cut
@ garage
* mika at 11.6 14.2 90 work
* kaz at 9.0 10.8 60
* kaz walk 10.4 12.6 1.2
* cam 8.0 13.8 1.5 to 8.6 13.5 1.5 look 11.0 13.6 1.4 fov 38 secs 6
* wait .8
mika [calm, keep] Did you eat?
kaz [calm, mcu] I'm fine.
* mika pose none
* mika turn kaz
mika [smirk, cu] That's not what I asked. There's noodles. They're horrible.
kaz [warm, cu] Worse than inside?
mika [warm, ots, after .3] <chuckle> No. Okay. Not worse than inside.
* music tense
mika [calm, two, wipe] Crowe's bookkeeper drives a silver GT. East side, every night, same spot. He trusts the alarm.
kaz [calm, cu] You want his car.
mika [cold, push, count] I want what's in the trunk. The loan book. Every name, every number, every street he's got his hands around.
kaz [worried, cu, slow] When did you start stealing cars?
mika [cold, ecu, before .2, after .5] When I ran out of things to sell.

== alarm | 2 | call
mika [worried] Okay. So the alarm works.
kaz [tense] Yeah. I noticed.
mika [tense, fast] If you can't shake them, there's a paint shop. Fresh Coat. New color, new plates, no questions.

== names | 2 | cut
@ garage
* kaz at 8.0 12.6 20
* mika at 9.5 13.2 200
* mika hold book
* music dark
* cam 8.9 11.0 1.75 to 9.2 11.4 1.6 look 9.3 13.1 1.25 fov 34 secs 6
mika [shocked, keep, look down, slow] Two thousand names. The bakery. The old man with the newspapers.
mika [shocked, cu, look down, after .4] The school. Kaz. The school.
kaz [cold, ots] Then half this street's on our side.
mika [sad, cu, shake] Half this street doesn't know there's a side.
* kaz walk 8.7 12.9 1
* kaz do point
kaz [calm, two] What's this one? It's crossed out.
* mika look down
* shot cu mika
* wait 1.2
mika [sad, cu, look down, quiet] That's Dad.
mika [shocked, push, look down, slow] He paid it. Look. He paid the whole thing off. Two weeks before he died.
kaz [cold, ecu, slow] Then what the hell have you been paying for?
mika [scared, ecu, whisper, before .5, after 1.2] I don't know.

== wash | 3 | cut
@ garage
* mika at 8.6 14.6 90
* kaz at 7.0 13.6 60
* mika do point
* cam 5.8 11.6 1.6 to 6.4 12.0 1.6 look 8.2 14.6 1.5 fov 40 secs 5
mika [calm, keep] He washes his money in corner stores. Moondrop 24, on the avenue. One bag in, one bag out. Every night.
kaz [smirk, cu] So tonight the bag goes out with me.
* mika turn kaz
* mika walk 7.8 14.2 1
mika [worried, mcu, stop] Show them the gun. Don't use it. The girl behind that counter makes less in a month than you've got in your pocket.
kaz [warm, ots] You think I forgot how to behave.
mika [sad, cu] I think three years is a long time.
* music sad
* kaz look down
kaz [sad, push, look down, slow, after .4] I never pointed a gun at anybody. Not before that place. I'd like you to know that.
mika [warm, cu, quiet, before .5] I know that, idiot.

== wires_call | 3 | call
toma [happy, fast] That was beautiful! The bag, the door, eleven seconds! I've watched it four times.
kaz [tense] Who is this?
toma [happy] Toma. I live in the wires. Crowe's wires, mostly. You've got a great walk, did anyone ever tell you that?
kaz [cold] What do you want?
toma [worried] To not get killed, ideally. He knows somebody's been reading his mail. Come find me before he does.
toma [plead] Please. That was the important part. I should've started with the please.

== office1 | 3 | cut
@ office
* tint none
* music dark
* fade out 0
* crowe at 4.6 6.9 90
* boss at 4.4 2.5 90
* vance at 7.1 5.0 200
* vance pose cross
* boss look down
* cam 4.4 .7 1.2 to 4.4 1.3 1.35 look 4.6 6.9 1.45 fov 40 secs 7
* fade in 1
* title Crowe Maritime, the top floor | 
* wait 1.4
crowe [calm, keep, slow, after .3] Tell me again. Slowly. I do enjoy a story.
boss [scared, cu, neck, fast] It was him, sir. The Kaz kid. He took the book, and the car, and...
crowe [calm, back] And the shop.
boss [scared, cu, look down] And the shop.
* crowe turn boss
* crowe look boss
crowe [cold, push, slow] In one night. Three years we feed him, and he comes home with ideas.
vance [smirk, mcu, shrug] Want me to have a word? I'm rather good with that family.
* crowe turn vance
crowe [cold, ecu, quiet, slow, after .9] You will do precisely nothing, Vance. You did quite enough last time.
* vance mood tense
* shot cu vance
* wait .9
* crowe walk 4.4 4.6 1.1
* crowe turn boss
crowe [warm, two, open] Let him bark. A barking dog tells you which gate is open. Find me who's opening the gate.
* crowe do wipe
crowe [calm, cu, before .4, after .8] Oh, and do step off the carpet. You're dripping on it.
* fade out .8
* wait .9

== wires | 4 | cut
@ alley
* toma at 0 0 40 type
* kaz at -3.4 -1.2 20
* kaz walk -1.5 -.5 1.2
* cam 1.9 -1.9 1.0 to 1.4 -1.6 1.2 look -.4 -.1 1.4 fov 42 secs 4
* wait 1.3
* toma turn kaz
* toma pose hands
toma [scared, cu, loud, fast] <gasp> Don't shoot! I've got asthma!
kaz [calm, mcu] I'm Kaz.
* toma pose none
toma [happy, cu, chest] Oh, thank God. You look taller on camera.
kaz [tired, ots] How old are you?
toma [smirk, cu, shrug] Twenty. Ish. How old are you?
kaz [tired, cu] Tonight? About sixty.
toma [calm, two, count, fast] Okay. So. Crowe's whole network hangs off three junction boxes. I put a little something in each one, and he works for us and never knows it.
kaz [calm, cu] And the guys guarding them?
toma [worried, cu] That's why I called you, and not a cab.
* music sad
kaz [calm, push] Why do you hate him?
toma [sad, cu, look down, quiet, slow] My mom cleaned his offices. Nineteen years. Then she got sick. He sent flowers.
toma [sad, ecu, look down, quiet, before .5, after .9] And a bill.
kaz [cold, cu, after .3] Get in the car.

== wires_ride1 | 4 | call
toma [happy] Can I touch the radio?
kaz [calm] No.
toma [smirk] Is that a real no, or a prison no?
kaz [cold] What's the difference?
toma [worried] I don't know. I'm not going to touch the radio.

== wires_box1 | 4 | call
toma [happy] One! It said hello to me. That's either very good, or very bad.

== wires_box2 | 4 | call
toma [scared, fast] Two! Are those people always this angry?
kaz [tense] You should see them on a Monday.

== wires_ride2 | 4 | call
toma [warm] You're good at this. The being shot at.
kaz [calm] You get used to it.
toma [sad] Do you?
kaz [tired] No.

== wires_box3 | 4 | call
toma [scared, shout, fast] Three! Drive, please! Drive now! Now would be good!

== wires_out | 4 | call
toma [calm] So. I don't really have anywhere to go now. That's not a hint. It's a bit of a hint.
kaz [warm] There's a sofa. It's mine.
toma [happy] It was yours. Thank you. Hey, when the cops are on you, call me. I can send them somewhere else. It costs, because it's hard. And because I like noodles.

== card | 5 | cut
@ garage
* toma at 2.9 13.3 -30 type
* kaz at 5.0 12.4 160
* mika at 5.7 13.8 200
* mika pose cross
* cam 6.6 11.0 1.5 to 6.1 11.4 1.5 look 3.4 13.3 1.3 fov 40 secs 5
toma [happy, keep] Crowe's driver is called Vance. Violet GT, very pleased with himself. He races the harbor loop for money. Any night, anybody.
kaz [calm, cu] Do we need money that bad?
* toma pose none
toma [smirk, cu, point] We need his glove box. He's got a pass card in there. Opens the back stairs at the bank.
mika [cold, mcu] What bank?
toma [worried, cu] Oh. Did I not say the part about the bank?
* kaz look mika
* shot two kaz mika
* wait .8
mika [worried, cu, stop] Kaz. No.
kaz [calm, push, slow] It's just a race.
mika [sad, ecu, look away, quiet, before .4, after .6] It's always just something.

== vance | 5 | cut
@ line
* kaz at 1.0 -3.2 90
* vance at -.4 -1.2 -60
* vance pose cross
* music tense
* cam 4.6 -5.4 .7 to 3.8 -4.6 .9 look -.2 -1.6 1.3 fov 38 secs 5
vance [happy, keep, open] Ah! The famous Kaz. I'd pictured somebody with better shoes.
kaz [cold, cu] I'm here to race.
vance [smirk, mcu, hips] Everybody's here to race, darling. One lap. My road, my rules. If you win, and you won't, you take what's in my glove box.
kaz [cold, ots] And if I lose?
* vance walk .3 -2.2 1
* wait .5
vance [smirk, ecu, quiet, slow, after .3] Then you go home to your pretty mechanic. And you tell her the old man was a terrible driver, too.
* kaz mood angry
* shot ecu kaz
* wait .7
kaz [angry, ecu, quiet, slow] What did you say?
* vance turn -10
* vance walk -1.4 -.4 1.5
vance [happy, wide, loud, wave] Engines, please!

== vance_race | 5 | call
vance [happy] You brake like a man with something to lose!
vance [smirk] Is that all of it? Really? That's all of it?

== vance_near | 5 | call
vance [angry] Who built that engine? Nobody builds them like that any more!
kaz [cold] She does.

== vance_lost | 5 | cut
@ line
* kaz at 1.2 -3.0 90
* vance at -.2 -1.3 -60
* vance mood angry
* shot low vance
vance [angry, low, throw] Fine. Fine! Take the card. I never liked those stairs.
kaz [cold, cu, slow] What did you mean? About the old man.
* vance mood smirk
* shot cu vance
* wait .8
vance [cold, push, quiet, slow] You've been asking the wrong people the wrong question. Ask your friends where they were that night.
vance [smirk, ecu, whisper, after .8] Ask the big one.
* vance turn 90
* vance walk -1.4 .6 1.5
* shot ecu kaz
* wait 1.2

== nineteenth | 6 | cut
@ garage
* mika at 7.4 3.4 -90
* kaz at 7.9 9.2 -90
* kaz walk 8.3 5.4 1.2
* music sad
* cam 6.4 8.4 1.6 to 6.7 7.4 1.6 look 7.4 3.4 1.45 fov 38 secs 6
* wait 1.8
mika [sad, keep, quiet] Drive me somewhere.
kaz [calm, cu] Where?
* mika look 2 -6 1
mika [sad, cu, look away, slow, before .4, after 1] It's the nineteenth.
* shot ecu kaz
* wait 1.2
kaz [sad, ecu, look down, quiet, after .4] I'll get the car.

== ride1 | 6 | say
mika [warm] You still drive like him. Both hands. Like somebody's grading you.
kaz [warm] He did grade me. Out of ten.
mika [happy] <chuckle> What did you get?
kaz [warm] Four. Once. He said it was for the parking.
mika [warm] <laugh> He gave me a three. I was nine. I hit the soda machine.

== ride2 | 6 | say
mika [sad, quiet] I wrote to you.
kaz [sad, quiet] I know.
mika [sad] Eleven times.
kaz [sad, quiet] I know, Mika.
mika [cold, quiet] It's the next corner. By the lamp.

== corner | 6 | cut
@ corner
* prop flowers .1 .34 0 10
* prop candle -.22 .30 0 0
* prop candle .36 .24 0 40
* mika at .35 1.75 -90
* kaz at 1.9 2.4 -130
* mika hold flowers
* music sad
* cam -3.5 1.5 .42 to -2.7 1.3 .62 look .25 1.0 .95 fov 40 secs 7
* fade in .8
* wait 1.4
* mika pose kneel
* wait 1.4
mika [sad, keep, quiet, slow, after .6] He was carrying milk. He went out for milk.
* mika hold none
* prop flowers2 -.12 .62 0 -30
mika [sad, cu, look down, slow] They said the driver can't have seen him. They said it was raining.
kaz [sad, cu, look down, quiet, after .6] It's always raining.
* mika pose none
* mika turn kaz
* wait .5
mika [angry, mcu, open] Eleven letters, Kaz. I told you about the funeral. I told you about the bank. I told you I couldn't sleep in that building any more.
mika [angry, cu, point, loud] I got nothing! Not one word! Not even stop writing to me!
kaz [sad, cu, look down, quiet, before .5] I read them.
* mika mood shocked
mika [shocked, ecu, quiet] You what?
kaz [sad, push, slow, after .4] Every one. I know them by heart. Dear Kaz, the roof is leaking again, and I'm out of buckets.
* mika do mouth
* shot ecu mika
* wait 1.6
mika [plead, ecu, cry] Then why?
kaz [pain, ecu, slow, before .6] Because he took me off the street. He gave me a bed, and a trade, and a name. And I did a job for Crowe behind his back.
kaz [pain, keep, look down, cry, after .3] And four months later he's dead. And I'm in there. Warm, and dry. Three meals a day. What was I supposed to write?
mika [plead, cu, cry, quiet, after .5] I'm sorry would've been fine.
mika [sad, keep, cry, quiet, after .9] I'm sorry would've been enough.
* shot two kaz mika
* wait .7
kaz [pain, ecu, look mika, cry, quiet, after .8] I'm sorry.
* kaz walk .75 1.95 .9
* wait .5
* mika do hit
* sound thump
* wait .7
* mika do hug kaz
* kaz do hug mika
* music warm
* cam 2.9 .3 1.5 to 3.3 .8 1.6 look .6 1.8 1.45 fov 32 secs 8
* wait 1.6
mika [sad, keep, cry, quiet] You're such an idiot.
kaz [sad, keep, quiet, after .4] I know.
mika [plead, cu, cry, quiet, after .8] Don't you leave me alone in it again.
kaz [warm, cu, quiet, after 1.2] I won't.
* mika do none
* kaz do none
* mika walk .45 1.5 .8
* mika turn -60
* music dark
* wait .6
mika [cold, mcu, look -6 -4 0, slow] There weren't any skid marks. I came back the next morning. I looked for an hour.
* shot ecu kaz
mika [cold, ecu, slow, before .3, after 1.4] Nobody braked, Kaz.
* cam -1.5 5.4 1.8 to -1.9 6.6 4.2 look .6 1.6 1.1 fov 44 secs 5
* wait 3.4

== tail | 6 | say
mika [scared] Kaz. Headlights. They've been behind us since the corner.
kaz [tense] Seat belt.
mika [angry] It's Friday already?
kaz [cold] Hold on to something.

== tail_out | 6 | say
mika [tense] <sigh> Are they gone?
kaz [calm] They're gone. You okay?
mika [warm] Six out of ten.
kaz [happy] Six?
mika [smirk] You lost points for the mirror.

== glass | 7 | cut
@ garage
* ox at 6.6 13.6 -20
* kaz at 8.4 13.2 170
* cam 9.9 11.2 1.6 to 9.3 11.5 1.6 look 6.8 13.5 1.6 fov 40 secs 5
ox [happy, keep, open] Lumen. On the avenue. Eight glass cases, and every stone in them belongs to Crowe.
kaz [calm, cu] And the alarm?
ox [smirk, mcu] Very loud. So you go in fast, you come out faster, and you change cars. They look for the one they saw.
kaz [calm, cu, after .4] Sounds easy.
* kaz walk 7.9 13.3 .8
* music tense
kaz [cold, push, slow] Vance said something. He said I should ask you where you were that night.
* ox mood scared
* shot ecu ox
* wait .7
ox [worried, cu, look away, neck, fast] Vance is a snake. Snakes talk.
kaz [cold, cu, quiet] Ox.
ox [worried, cu, look away] The engine died. I told you. It died.
* shot ecu kaz
* wait 1.3
kaz [cold, ecu, slow, after .3] Yeah. You told me.
* kaz turn -90
* kaz walk 8.0 10.4 1.3
* shot two ox kaz
* wait .7
ox [sad, cu, quiet, slow] Kaz. When you get back. There's a thing I want to...
* kaz turn ox
kaz [calm, mcu] Tell me now.
* ox look down
* wait 1.0
ox [sad, ecu, look down, before .2, after .3] <sigh> It'll keep.
ox [happy, mcu, wave] Go on. Go break some glass.
* kaz turn -90
* kaz walk 7.6 6.0 1.4
* shot ecu ox
* ox mood sad
* wait 1.4

== glass_out | 7 | call
ox [happy] I can hear that bell from here! <laugh> Beautiful!
kaz [calm] What was the thing, Ox? The thing you wanted to tell me.
ox [worried] It's nothing. It's late. Get some sleep, little brother.

== hale | 8 | cut
@ garage
* toma at 3.0 13.3 -20 type
* kaz at 4.9 12.5 160
* cam 1.9 11.6 1.3 to 2.4 11.7 1.35 look 3.9 13.0 1.4 fov 42 secs 5
* music tense
toma [tense, keep, fast] Okay. Don't be mad. I went looking for your phone call.
kaz [calm, cu] What phone call?
* toma pose none
* toma turn kaz
toma [worried, cu] The one that put you away. There's a record. It went straight to one desk. One guy.
kaz [cold, push, quiet] Who?
toma [calm, mcu, count] Inspector Hale. Medals. Church choir. Runs marathons for sick kids. He's got a meeting tonight that isn't in his calendar.
kaz [cold, ecu, slow] He's the one who put the cuffs on me.
toma [scared, cu, stop] So follow him. Follow, Kaz. Not hit. Not shoot. Follow. And not too close. He's not stupid.

== hale_car | 8 | call
toma [tense] Navy sedan. That's him. Stay two or three cars back.

== hale_drive | 8 | call
toma [calm] What are you going to do? When you find out who it was?
kaz [cold] I don't know yet.
toma [worried] That's the scariest thing you've ever said.

== listen | 8 | cut
@ meet
* hale at 3.4 1.6 0
* crowe at 5.1 1.9 180
* kaz at -18.6 -5.6 15
* kaz pose crouch
* kaz hold phone
* crowe hold umbrella
* music dark
* cam -20.2 -6.3 1.5 to -19.9 -6.1 1.45 look 4.2 1.8 1.4 fov 22 secs 5
* wait 1.0
crowe [cold, keep] Three years ago, you told me the boy would get ten.
hale [worried, cu, shrug] He behaved himself. I can hardly be blamed for that.
crowe [cold, cu, slow] He is in my shops, Inspector. He is in my cars. Last night, he was in my jeweller's.
hale [smirk, ots] Then I'll find something else for him to confess to.
crowe [calm, mcu] Do. And the garage. Friday. With or without people in it.
* shot cu kaz
* kaz mood angry
* wait .6
hale [worried, mcu, look away, neck] That'll cost more.
crowe [calm, cu] It always does. It's why I keep a bank.
hale [worried, cu, quiet] And what if he finds out who made the call?
crowe [smirk, push, slow] From the garage? <chuckle> Oh, I do hope so. Can you imagine his face?
* kaz mood shocked
* shot ecu kaz
* wait .9
kaz [shocked, ecu, whisper, slow, after .8] From the garage.
* sound can
* hale turn kaz
* crowe turn kaz
* cam 1.0 3.6 1.5 to .8 3.6 1.5 look 3.6 1.4 1.5 fov 36 secs 3
hale [angry, keep, shout, point] Who's that? You there! Stay where you are!

== listen_out | 8 | call
toma [happy, fast] Got it! Every word! That's the two of them on one tape! That's everything!
toma [worried] Kaz? You went quiet.
kaz [cold, quiet] The call came from the garage.
toma [worried] Who was in the garage?
kaz [sad, quiet] Ox was with the car. Ren was asleep. He was always asleep by ten.
toma [scared, quiet] Oh. Oh no.

== wall | 9 | cut
@ garage
* mika at 10.6 13.4 90 work
* toma at 2.3 13.7 -60 sit
* kaz at 7.6 4.4 90
* kaz walk 8.6 11.2 1.2
* music none
* cam 12.4 11.6 1.5 to 12.0 11.9 1.5 look 9.6 12.8 1.4 fov 40 secs 7
* wait 3.2
mika [happy, keep] She's running better. You've been nice to the clutch for once.
kaz [cold, cu, quiet, after .4] Who used the phone?
* mika pose none
* mika turn kaz
mika [calm, mcu] What?
* kaz do point
kaz [cold, push, slow] The phone on the wall. The night I went down. The call came from here, Mika. From that phone.
mika [shocked, cu, slow, after .3] What are you asking me?
kaz [cold, cu, look away] Ox was with the car. Ren was asleep.
* music dark
mika [pain, ecu, whisper, before .6, after .4] Say it.
* kaz look down
* shot cu kaz
* wait .9
* mika walk 9.7 12.4 1.8
mika [angry, ecu, shout, after .3] Say it! Look at me, and say it!
* kaz look mika
kaz [pain, ecu, quiet, slow, after 2.2] Did you call them?
* shot ecu mika
* mika mood pain
* wait 1.6
mika [sad, ecu, cry, quiet, slow, after .5] Eleven letters.
mika [sad, keep, cry, slow, after .5] I kept your car alive. I kept your room. I told everyone you were coming home.
* mika turn 60
* mika do slam
* sound keys
mika [cold, cu, cry, look away] The roof leaks in two places. The buckets are under the stairs.
* mika turn -100
* mika walk 7.5 -4.5 1.7
* shot wide kaz mika
* wait 1.6
kaz [sad, cu, quiet, after .5] Mika.
* kaz walk 8.2 9.6 1.2
kaz [plead, two, loud, after .3] Mika!
* cam 7.5 11.6 1.5 to 7.5 12.4 1.6 look 7.5 0 1.4 fov 40 secs 5
* wait 2.0
* shot mcu toma
toma [sad, mcu, look down, quiet, after .8] I was asleep. I didn't hear any of that.
toma [sad, cu, look kaz, quiet, after .9] She didn't do it, Kaz.

== tape | 9 | cut
@ garage
* tint none
* music none
* kaz hide
* fade out 0
* cam 3.4 -6.4 1.0 to 3.7 -6.0 1.0 look car 1.0 fov 32 secs 16
* fade in .8
* sound tape
* wait 1.6
ren [calm, keep, tape, slow, after .4] Is it on? The little red light's on. Okay.
ren [warm, keep, tape, slow, after .3] Kaz. It's me. It's Ren. If you're hearing this, you're home. And you're sitting in that silly car. And I'm not there to tell you myself.
* fade out .8
* wait .8
* tint past
* music sad
* ren at 6.4 14.9 0 sit
* prop recorder 7.4 14.9 .75 0
* cam 9.3 13.0 1.5 to 8.8 13.3 1.4 look 6.6 14.9 1.1 fov 34 secs 9
* fade in 1
ren [sad, keep, tape, slow, after .8] It was me, son. I made the call.
* fade out .4
* wait .4
* extra m2 m2 6.4 3.2 60 talk
* extra m3 m3 8.0 3.6 190 none
* extra ren2 ren 9.8 10.9 -110 cower
* cam 10.9 11.9 1.2 to 10.7 11.5 1.15 look 7.4 4 1.3 fov 34 secs 8
* fade in .4
ren [tense, keep, tape] I was in the back that night. Crowe's boys didn't know. They were laughing. They said, once the kid's got the door open, we don't need the kid.
* shot ecu ren2
* wait .8
* fade out .3
* wait .3
* extra ren2 ren 10.45 15.2 90 none
* ren2 hold phone
* cam 8.7 13.3 1.45 to 9.1 13.7 1.5 look 10.3 15.1 1.5 fov 34 secs 9
* fade in .3
ren [pain, keep, tape] So I ran for the phone. Sixty-eight years old, and I ran. I thought, a boy in prison is alive. You can visit a boy in prison.
* shot ecu ren2
ren [sad, ecu, tape, slow, after .6] I asked for Inspector Hale. He's a good man, I thought. I gave him my name.
* fade out .5
* wait .5
* extra ren2 gone
* cam 8.4 13.4 1.4 to 7.9 13.9 1.35 look 6.5 14.9 1.15 fov 30 secs 20
* fade in .5
ren [tired, keep, tape, slow, after .4] There's been a violet car outside since Tuesday. I guess that's my answer.
ren [warm, keep, tape, slow] Don't you go blaming Mika. She doesn't know. And don't go blaming yourself. You'll be good at that.
ren [warm, ecu, tape, cry, slow, before .5, after .6] You were the best thing that ever broke into my garage.
ren [sad, ecu, tape, cry, quiet, slow, after .5] Look after my girl. And check the oil.
* sound tapeoff
* wait .8
* fade out 1.2
* wait 1.3
* tint none
* ren gone
* kaz show
* kaz at 5.6 -5.0 -90
* music none
* cam 5.4 -7.0 1.4 to 5.45 -6.7 1.45 look kaz fov 28 secs 8
* kaz mood pain
* kaz look down
* fade in 1
* kaz do face
* wait 3.2
kaz [pain, ecu, cry, whisper, slow, after 1.2] It was you.

== find | 9 | call
toma [tense, fast] Kaz, I've got her phone. She's at that corner. And she's not alone. Two of Crowe's cars. Go!

== sorry | 9 | cut
@ corner
* prop flowers .1 .34 0 10
* prop flowers2 -.12 .62 0 -30
* prop candle -.22 .30 0 0
* prop candle .36 .24 0 40
* mika at .2 1.7 -90
* kaz at 2.6 2.6 200
* mika pose cross
* music sad
* cam 3.6 3.6 1.6 to 3.2 3.4 1.6 look .4 1.8 1.4 fov 38 secs 6
* wait .8
kaz [worried, keep] Are you hurt?
mika [cold, cu, look away] Go away, Kaz.
kaz [sad, cu, slow, after .3] It was Ren.
* mika mood shocked
* mika turn kaz
* mika pose none
* shot ecu mika
* wait .6
kaz [sad, push, slow] He called them. To save me. They were going to kill me at that door, and he knew it. So he picked up the phone.
kaz [sad, cu, look down] He left a tape. In the coupe. It's been in there the whole time.
mika [shocked, ecu, cry, quiet, slow] I turned that engine over every Sunday.
kaz [pain, cu, look mika, after .2] I should never have asked you that.
mika [cold, cu, cry] No. You shouldn't.
* mika look down
* wait 1.2
mika [plead, ecu, cry, quiet, after .6] Is it his voice?
kaz [sad, ecu, quiet, nod] Yeah.
mika [plead, ecu, cry, whisper, slow, before .5, after 1.2] Can I hear it?
* music warm
* kaz walk 1.1 2.0 .9
* shot two kaz mika
* wait 1.2
* mika do hug kaz
* kaz do hug mika
* cam -2.4 4.2 1.4 to -3.6 5.8 2.8 look .7 1.8 1.1 fov 40 secs 6
* wait 2.4
mika [cold, keep, quiet, slow, after .5] Kaz. Who drives a violet car?
* fade out 1.6
* wait 1.8

== hinges | 10 | cut
@ garage
* mika at 8.4 14.5 -90
* kaz at 6.9 13.2 40
* toma at 9.9 13.4 150
* ox at 5.6 13.9 0
* ox pose cross
* music tense
* cam 11.2 11.2 1.6 to 10.4 11.4 1.6 look 7.8 13.9 1.5 fov 42 secs 5
mika [cold, keep, slow] I don't want to pay him back any more. I want to take everything he has.
toma [worried, cu] Everything, everything?
mika [cold, push, count] His money moves by van on nights like this. Crowe Maritime. Green doors. Two men up front.
kaz [calm, cu] Armored?
mika [smirk, cu, quiet, after .3] All but the back doors. Dad put those on. He never liked the hinges.
ox [happy, mcu] <chuckle> God rest him.
* kaz turn ox
* kaz look ox
* music dark
kaz [calm, cu, slow] He called the cops, Ox. That night. It was Ren.
* ox pose none
ox [shocked, cu] Ren did?
kaz [cold, push, slow] They were going to shoot me, at the door. He heard them say it.
* ox mood shocked
* ox do brow
* shot ecu ox
* wait 1.0
ox [shocked, ecu, quiet, slow, after .4] They were going to what?
kaz [calm, cu] You didn't know.
ox [pain, ecu, look down, cry] No. No, I didn't know that. I didn't...
* ox turn 200
* ox walk 7.0 6.0 1.5
ox [pain, two, look away] I need some air.
* wait 1.0
* toma look ox
toma [worried, cu, quiet] Is he okay?
* shot ecu kaz
* wait .6
kaz [sad, ecu, slow, after .7] No.

== van_out | 10 | call
mika [happy] He's already called the insurance company, the newspapers and his mother.
kaz [warm] He's got a mother?
mika [smirk] They think so. Come home.
mika [worried, quiet] And drive careful. I don't like how quiet the street is.

== office2 | 10 | cut
@ office
* fade out 0
* crowe at 6.3 6.85 215
* hale at 4.0 4.4 20
* vance at .40 3.6 0
* vance pose lean
* music dark
* prop glass 6.6 6.0 .80 0
* cam 8.0 3.4 1.3 to 7.7 3.8 1.35 look 5.4 5.8 1.4 fov 40 secs 7
* fade in .8
hale [worried, keep, open, fast] Six hundred thousand! On the open road! It's in the papers, for God's sake!
crowe [calm, cu, look down, slow] Do you know what my father did, Inspector? He drowned kittens. For the neighbours. He used to say it isn't cruel, if you're quick.
* crowe mood angry
* wait .5
* crowe do sweep
* sound glass
* prop glass gone
crowe [angry, ecu, shout, after .8] I have been slow!
* shot cu hale
* hale mood scared
* wait .8
* crowe do wipe
crowe [cold, cu, quiet, slow, after .4] Vance.
vance [calm, mcu] Sir?
crowe [cold, cu, quiet] That word you wanted to have.
* vance pose none
* vance mood smirk
vance [happy, cu, quiet, slow] With the family?
crowe [cold, push, quiet, slow, after 1.4] With all of them.
* fade out .8
* wait .9

== quiet | 11 | cut
@ garage
* kaz at 7.2 8.8 70
* mika at 8.4 10.2 -110
* toma at 9.6 9.0 170
* ox at 5.7 9.8 -30
* music tense
* cam 7.5 5.4 1.0 to 7.5 6.1 1.15 look 7.6 9.6 1.45 fov 46 secs 5
mika [tense, keep] Four cars went by twice. Slowly.
toma [scared, cu, fast] I've got nine phones around the corner. None of them moving. I don't like phones that don't move.
kaz [cold, cu, point] Toma. In the back. Stay low.
* toma walk 3.0 13.4 2.6
* ox hold shotgun
ox [cold, mcu] I'll take the left side.
kaz [worried, cu, look mika] Mika.
mika [cold, cu, stop] It's my garage, Kaz.
kaz [plead, cu] Then it needs you alive on Friday.
* mika hold bat
mika [smirk, ecu, slow, after .3] Then you'd better shoot straight.
* sound engines
* kaz turn -90
* ox turn -90
* mika turn -90
* light 7.5 -7 1.2 14 1 .93 .8
* cam 7.5 -5.4 .6 to 7.5 -4.6 .7 look 7.4 9 1.5 fov 36 secs 4
* wait 2.8

== siege1 | 11 | say
ox [angry, loud] That all you brought?
== siege2 | 11 | say
mika [scared, loud] Left side! Left side!
kaz [tense, loud] Stay down!
== siege3 | 11 | say
ox [tense, loud] I'm out! Somebody throw me something!
toma [scared, loud, fast] I hate this! I hate this! I hate this!

== shot | 11 | cut
@ garage
* kaz at 7.3 6.4 -90
* mika at 9.3 9.4 -100
* ox at 5.2 8.2 -80
* toma at 4.0 12.8 -70
* vance at 8.6 -3.0 95
* car vcar gt -1.4 -6.8 10 violet lights
* music dark
* cam 6.0 9.6 1.5 to 6.3 8.8 1.45 look 8.2 -3 1.3 fov 40 secs 6
* wait .8
* vance do clap
* vance walk 7.9 1.6 1.2
vance [happy, keep] Bravo! No, really. Bravo.
* vance hold pistol
* vance do none
* wait .4
vance [cold, mcu, slow] He asked about the milk, you know. The old man. Lying there in the road.
* shot ecu mika
* mika mood shocked
vance [smirk, react mika, slow] He was worried about the milk.
mika [pain, ecu, cry, whisper, after .3] You.
vance [smirk, cu, slow] Nobody braked, darling. That was rather the point.
* kaz mood angry
kaz [cold, ecu, quiet, slow] Vance. Look at me. Look at me.
* vance look kaz
* vance aim kaz
vance [cold, ecu, quiet, slow, after .7] Oh, I am.
* ox walk 7.2 5.2 4.6
ox [scared, low, shout] Kaz!
* sound shot
* flash vance
* ox do hurt
* ox fall
* shot ecu kaz
* kaz mood shocked
* wait .4
mika [scared, wide, shout] Ox!
* vance hold none
* vance turn -100
* vance walk .8 -5.0 5
* wait .8
* vance gone
* sound tyres
* vcar drive 16
* kaz walk 7.0 5.9 3.4
* wait .5
* kaz pose kneel
* cam 9.0 7.4 .55 to 8.7 7.0 .6 look 7.2 5.4 .45 fov 40 secs 7
kaz [scared, keep, loud] Ox! Ox. Hey. Look at me. Look at me, man.
ox [pain, keep, weak] <groan> That was a good jacket.
* mika walk 8.0 6.2 3
mika [scared, cu, cry, fast] He needs a doctor. Kaz, he needs a doctor right now!
kaz [cold, ecu] Help me get him in the car.

== red1 | 12 | say
ox [pain, weak] <cough> You're going to ruin the seats.
kaz [scared] Stay awake. You hear me? Stay awake!
ox [sad, weak] The engine didn't die.
kaz [tense] Don't talk.
== red2 | 12 | say
ox [pain, cry, weak] It didn't die, Kaz. It was running. I was at the corner. I could see you.
ox [sad, cry, weak] I saw the lights coming, and I put it in gear. And I went home. I went home, and I made a sandwich.
== red3 | 12 | say
kaz [sad, quiet] I know.
ox [shocked, weak] What?
kaz [sad, quiet] I always knew. I saw your headlights. One's brighter than the other.
ox [pain, cry] Three years. And you never said.
== red4 | 12 | say
kaz [warm] You stood in front of me tonight. That's the one I'm counting.
ox [sad, cry, weak] <chuckle> I still can't fix that light.
kaz [scared, loud] Ox? Ox! Talk to me! What was in the sandwich?
ox [tired, weak] Cheese.

== clinic | 12 | cut
@ clinic
* kaz at 7.2 -2.8 80
* ox at 7.6 -2.2 -90
* ox pose hurt
* doc at 7.5 -.7 -90
* music sad
* cam 10.8 -4.8 1.2 to 10.2 -4.4 1.3 look 7.5 -1.9 1.2 fov 40 secs 5
doc [tense, keep, fast] What happened to him?
kaz [tense, cu, look down] He fell.
doc [cold, cu] On what?
kaz [scared, ecu, quiet, before .5, after .3] On a bullet.
doc [tired, mcu] <sigh> Get his other arm.
* ox look kaz
ox [warm, cu, weak, slow] Don't let Toma run my register.
kaz [sad, cu, cry, quiet] He'd give it all away.
* ox walk 7.5 -.2 .7
* doc turn 90
* doc walk 7.9 0 .7
* wait 1.4
* sound door
* ox gone
* doc gone
* kaz look 7.5 1 1.4
* cam 7.5 -6.4 1.5 to 7.5 -8.6 1.9 look 7.3 -2 1.2 fov 40 secs 8
* wait 2.2
* kaz pose kneel
* kaz do face
* wait 3.2
* fade out 1.4
* wait 1.5

== ward | 13 | cut
@ ward
* fade out 0
* ox at 4.1 2.62 -90 lie
* kaz at 3.12 3.55 25 sit
* mika at 5.3 3.2 160
* doc at 5.2 1.3 110
* mika pose cross
* music sad
* cam 1.0 1.0 1.55 to 1.5 1.35 1.4 look 4.1 3.6 .95 fov 44 secs 7
* fade in 1
* title The clinic, an hour before closing time | 
* wait 1.2
doc [tired, keep, point] Ten minutes. And nobody makes him laugh.
* doc walk 1.1 .5 1.2
* ox look kaz
* wait .5
* doc gone
ox [tired, cu, weak, slow] Did you bring me a sandwich?
mika [sad, cu, cry] <laugh> You're not funny.
ox [smirk, cu, weak] I'm a little funny.
* wait .5
* ox mood calm
* music tense
ox [calm, push, weak, slow] Crowe Maritime. Everything he took from that street is behind one door.
kaz [cold, cu] Vance's card opens the stairs. Toma holds the elevator.
ox [sad, cu, weak] And I drive. That was always the job. I was supposed to be the one with the car.
* mika pose none
* mika walk 4.95 3.5 .8
mika [calm, mcu, stop] Not tonight. Tonight it's me.
kaz [worried, cu, look mika, quiet] Mika.
mika [cold, ecu, cry, quiet, slow, after .9] He asked about the milk, Kaz.
* kaz look down
* shot cu kaz
* wait .8
* kaz do nod
* ox do reach
ox [warm, cu, weak] Buy a vest first. I mean it. And hey. Two minutes.
* music warm
kaz [warm, ecu, quiet, slow, before .4, after 1.0] Two minutes.
* fade out 1
* wait 1.1

== bank_in | 13 | say
guard [angry, shout] Nobody move! Except you! You go!

== bank_drill | 13 | call
toma [tense, fast] Elevator's stopped. Stairs are locked. The front door, I can't help you with.
kaz [tense] How long have I got?
toma [scared] You know when people say, a lot? The opposite of that.

== bank_hold | 13 | call
toma [scared, fast] There's more of them! There's always more of them!
mika [tense] Kaz, talk to me.
kaz [tense, loud] Still here!

== bank_go | 13 | call
mika [calm] I'm at the door. The engine's running.
kaz [warm] You said two minutes.
mika [smirk] It's been one.

== bank_ride | 13 | say
mika [happy, loud] <laugh> Did we just rob a bank?
kaz [tense] Not yet. Now we're just people being chased.
mika [happy, loud] Left! Go left!

== office3 | 13 | cut
@ office
* fade out 0
* crowe at 5.6 6.85 -90
* hale at 3.6 3.8 45
* prop suitcase 5.5 5.98 .78 -90
* music dark
* cam 2.2 1.6 1.4 to 2.7 2.1 1.4 look 5.0 6.2 1.35 fov 40 secs 6
* fade in .8
hale [scared, keep, fast] It's gone. All of it. They've got the vault, they've got the book, they've got us on tape!
crowe [calm, cu, look down] I know, Inspector. I can also read.
hale [scared, cu, brow] I've got a wife. I've got a choir on Sundays.
* crowe turn hale
crowe [cold, push, slow] There's a boat before it gets light. You're going to send every policeman in this city home. And then you're going to drive me to it.
hale [plead, cu, shake] And if I don't?
* wait .5
crowe [smirk, ecu, quiet, slow, after 1.0] Then I'll tell them what you got for the old man.
* fade out .8
* wait .9

== last | 14 | cut
@ garage
* mika at 7.8 12.0 -90
* kaz at 7.4 9.9 90
* toma at 5.6 11.6 -20
* toma hold phone
* music tense
* cam 10.4 9.4 1.5 to 9.9 9.8 1.5 look 7.4 11.0 1.4 fov 42 secs 5
toma [tense, keep, fast] One suitcase. Two cars. A boat before it gets light.
kaz [cold, cu] And Hale?
toma [shocked, cu] Hale's driving him! Can you believe that? He sent every cop in the city home.
kaz [cold, push, slow] Then there's nobody in the way.
* kaz turn -90
* kaz walk 7.5 8.2 1.3
mika [plead, mcu, loud] Kaz.
* kaz turn mika
* mika walk 7.6 9.7 1.3
* music sad
* wait .6
mika [cold, cu, slow] Don't kill him.
kaz [cold, cu, quiet] After everything he did?
* mika do give
* mika hold cassette
mika [sad, push, cry, slow] I want him to hear it. I want him to stand there in the rain, and listen to my father.
* kaz do give
* kaz look down
* shot ecu kaz
* wait 1.0
kaz [warm, ecu, look mika, quiet, slow] I'll be back before it stops raining.
mika [warm, ecu, cry, quiet, before .3, after .9] It never stops raining.
kaz [warm, two, quiet, after .6] Then I've got time.

== chase1 | 14 | call
hale [scared, shout] Stay off this road! This is police business!
crowe [cold] Drive, Inspector.
== chase2 | 14 | call
vance [happy] Miss me, darling? I do hope the big one's all right!
kaz [cold] You're next to a wall, Vance.
== chase3 | 14 | call
vance [scared, shout, fast] No, no, no! The brakes! The brakes have gone!
kaz [cold, slow] Yeah. Nobody braked.
== chase4 | 14 | say
hale [scared, loud] That's the engine! That's the engine gone!

== final | 14 | cut
@ here
* kaz at 0 -3.2 90
* crowe at -.7 0 -90
* hale at 1.6 .2 -100
* hale pose hands
* kaz hold pistol
* music dark
* cam 3.4 -4.9 .6 to 2.7 -4.4 .75 look -.2 -.6 1.3 fov 40 secs 6
* wait 1.2
crowe [tired, keep, slow] Well. Here we are. In the rain. How much do you want?
kaz [cold, cu, slow, before .3] Three years.
crowe [calm, cu, shrug] Nobody can give you those.
kaz [cold, push, slow] No. And nobody can give her father back.
crowe [cold, cu, slow] He made the call, you know. Your precious Ren. I did so want to be the one to tell you.
kaz [cold, ecu, quiet, after .4] I know.
* kaz hold cassette
* sound tape
* music none
* wait .7
ren [warm, react crowe, tape, again] You were the best thing that ever broke into my garage.
* crowe look down
* shot cu hale
* hale mood sad
* wait .8
* music sad
hale [plead, cu, cry, fast] I didn't know what he'd do. I gave him a name! That's all I did! I gave him a name!
kaz [angry, ecu, quiet, slow, after .3] You knew.
* hale pose kneel
* wait .6
crowe [tired, cu, slow] So shoot me. It's what I would do.
* kaz hold pistol
* kaz aim crowe
* cam 1.5 -4.2 1.5 to 1.0 -3.9 1.5 look -.6 0 1.45 fov 30 secs 7
* wait 1.4
* shot ecu kaz
* wait 1.6
mika [sad, react kaz, phone, quiet, cry, slow, before .4, after .8] Kaz. Come home.
* kaz aim none
* wait .7
* shot low kaz
* kaz hold none
* wait .8
kaz [tired, low, slow, after .5] Do you know what the worst part of prison is? It's boring.

== final_send | 14 | cut
@ here
* music warm
kaz [cold, cu, slow] Send it, Toma.
toma [smirk, react kaz, phone] I already did. I got bored.
* crowe mood shocked
* shot ecu crowe
* wait 1.0
crowe [tired, cu, look down, quiet] Then I suppose we wait here.
kaz [cold, cu, slow] You wait.
* kaz turn -90
* kaz walk 0 -9 1.4
* cam 1.6 1.6 1.7 to 1.9 2.4 2.0 look 0 -8 1.2 fov 40 secs 6
kaz [calm, keep, slow, after 2.0] It's raining.
* fade out 1.4
* wait 1.5

== final_keep | 14 | cut
@ here
* music tense
kaz [cold, cu, slow] You sign the loans over. All two thousand of them. Tonight.
crowe [worried, cu] And the recording?
kaz [cold, push, quiet, slow] Stays with me. And if one window on that street gets broken, one, I press a button.
crowe [smirk, cu, slow] You'd have made a very good banker.
kaz [angry, ecu, quiet, slow] Take that back.
* kaz turn -90
* kaz walk 0 -9 1.4
* cam 1.6 1.6 1.7 to 1.9 2.4 2.0 look 0 -8 1.2 fov 40 secs 6
* wait 2.6
* fade out 1.4
* wait 1.5

== dawn | 14 | cut
@ garage
* fade out 0
* weather dawn
* music warm
* kaz at 6.6 -2.0 -90
* mika at 8.0 -2.1 -90
* toma at 9.7 -1.7 -110
* ox at 5.0 -1.6 -70 sit
* prop chair 5.0 -1.5 .15 -70
* cam 7.4 -9.5 1.2 to 7.3 -7.8 1.35 look 7.3 -2 1.4 fov 40 secs 9
* fade in 2.4
* title Kurohama, ten to seven | Dry morning
* wait 4.6
mika [warm, cu, quiet, look up] Listen.
kaz [calm, cu] To what?
mika [happy, ecu, quiet, after .6] It stopped.
* kaz look up
* toma look up
* ox look up
* shot low kaz
* wait 1.6
toma [worried, cu, look up] I don't like it. It's too quiet.
ox [warm, cu] <chuckle> I should get shot more often. The weather's great.
mika [happy, two, wipe] The bank called. A very polite young man. We don't owe anybody anything.
kaz [warm, cu] So what now?
mika [smirk, cu] Now you fix the roof.
kaz [happy, ots] <chuckle> It stopped raining.
mika [happy, cu] It'll start again.
* mika hold letter
* mika do give
* wait .5
kaz [calm, two, look down] What's this?
* music theme
mika [warm, ecu, quiet, slow, before .4] Number twelve.
* mika hold none
* kaz hold letter
* kaz look down
* cam 7.3 -3.6 1.55 to 7.0 -3.1 1.55 look kaz fov 26 secs 8
* wait 1.8
mika [warm, react kaz, over, quiet, slow, before .2, after 1.6] Dear Kaz. Welcome home.
* cam 7.3 -8 1.3 to 7.3 -14 5.2 look 7.3 -1 2.4 fov 42 secs 9
* wait 5.5
* title  | Midnight Rain
* wait 3
* fade out 1.6
* wait 1.8
* weather rain
`;
