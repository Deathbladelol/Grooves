"""Who speaks in Midnight Rain, and every word they say. The story lines are read from the game's own files, so they can't drift apart;
what people shout in the street is written here. voices.py turns this into sound."""
import re, os
D = os.path.dirname(os.path.abspath(__file__)) + '/../'
# mix: shares of the stock voices of the Kokoro model (all of them invented by mixing, nobody's own voice). pitch under 1 is a bigger person
def V(mix, speed=1., pitch=1., **k): return dict(mix=mix, speed=speed, pitch=pitch, **k)
CAST = {
    'Kaz': V({'am_michael': .75, 'am_onyx': .25}, .98, .96), 'Mika': V({'af_heart': .6, 'af_bella': .4}, 1.03, 1.), 'Ox': V({'am_onyx': .6, 'am_michael': .4}, .93, .88), 'Toma': V({'am_puck': .75, 'am_liam': .25}, 1.08, 1.1),
    'Crowe': V({'bm_george': .75, 'bm_lewis': .25}, .95, .89, lang='b'), 'Hale': V({'bm_fable': .55, 'bm_daniel': .45}, 1., .88, lang='b'), 'Collector': V({'am_fenrir': .6, 'am_onyx': .4}, .95, .96), 'Vance': V({'bm_fable': .7, 'am_puck': .3}, 1.05, 1.03, lang='b'), 'Guard': V({'am_fenrir': .7, 'am_echo': .3}, 1.12, 1.02), 'Clerk': V({'af_nova': .6, 'af_sarah': .4}, 1.08, 1.03),
    'Dispatch': V({'af_kore': .7, 'af_sarah': .3}, 1.1, 1.), 'Pilot': V({'am_fenrir': .5, 'am_eric': .5}, 1.05, .98),
    'cop1': V({'am_fenrir': .5, 'am_michael': .5}, 1.06, .96), 'cop2': V({'am_michael': .5, 'am_echo': .5}, 1.12, 1.05), 'cop3': V({'am_onyx': .5, 'am_puck': .5}, 1.1, .97),
    'gang1': V({'am_onyx': .5, 'am_fenrir': .5}, 1.1, .95), 'gang2': V({'am_puck': .5, 'am_echo': .5}, 1.14, 1.0), 'gang3': V({'am_eric': .5, 'am_michael': .5}, 1.1, .9),
    'm1': V({'am_michael': .6, 'am_puck': .4}, 1.08, 1.05), 'm2': V({'bm_george': .5, 'bm_fable': .5}, 1.05, 1.02, lang='b'), 'm3': V({'am_liam': .5, 'am_fenrir': .5}, 1.08, 1.0), 'f1': V({'af_sarah': .6, 'af_nova': .4}, 1.08, 1.02), 'f2': V({'bf_emma': .8, 'bf_isabella': .2}, 1.05, 1., lang='b'), 'f3': V({'af_bella': .5, 'af_kore': .5}, 1.08, .98),
}
# cue: who can say it, and what. Each voice of a group records every line
COP, GANG, TOWN = ['cop1', 'cop2', 'cop3'], ['gang1', 'gang2', 'gang3'], ['m1', 'm2', 'm3', 'f1', 'f2', 'f3']
CUES = {
    'cop.stop': (COP, ['This is the police! Stop!', 'Hands where I can see them!', 'On the ground! Now!', 'Do not move!']),
    'cop.shoot': (COP, ['Shots fired! Shots fired!', 'Move in! Move in!', 'Open fire!', 'Do not let him leave!']),
    'cop.armed': (COP, ['Drop the weapon!', 'He has a gun! Take cover!']),
    'cop.see': (COP, ['There! That is him!', 'I see him! Over here!']),
    'cop.lost': (COP, ['I lost him. Spread out.', 'Check the alleys.', 'Where did he go?']),
    'cop.down': (COP, ['Officer down! Officer down!', 'We need help here!']),
    'cop.got': (COP, ['You are under arrest.', 'Got him. It is over.']),
    'cop.pull': (['cop1', 'cop3'], ['Pull over! Right now!', 'Stop the car!', 'Pull the car over! Now!']),
    'gang.see': (GANG, ['There he is!', 'That is him! Get him!', 'Mister Crowe says hello!']),
    'gang.fight': (GANG, ['Go around! Go around!', 'Somebody hit him!', 'He is behind the car!', 'Keep shooting!', 'You should have stayed away!']),
    'gang.down': (GANG, ['He got Danny!', 'Man down! Man down!']),
    'gang.fist': (GANG, ['Come here!', 'Hold him still!', 'You asked for this.']),
    'town.bump': (TOWN, ['Hey! Watch it!', 'Excuse me!', 'Mind where you are going.']),
    'town.scared': (TOWN, ['Help! Somebody help!', 'Call the police!', 'Oh my God! Run!']),
    'town.gun': (TOWN, ['He has a gun! Run!', 'Gun! Get down!']),
    'town.road': (TOWN, ['Are you crazy?', 'Look where you are driving!', 'You nearly hit me!']),
    'town.robbed': (TOWN, ['Hey! That is my car!', 'Stop him! He took my car!', 'Take it! Just take it!']),
    'town.aim': (TOWN, ['Okay, okay! Do not shoot!', 'Please. I have a family.', 'Take my wallet. Please.']),
    'town.hello': (TOWN, ['Terrible night.', 'Does it ever stop raining?', 'Nice jacket.', 'I should have stayed home.']),
    'disp.1': (['Dispatch'], ['All units. We have trouble on the avenue. Please respond.', 'Any unit in the area. A man in a dark jacket. Check it out.']),
    'disp.2': (['Dispatch'], ['Suspect is wanted for arrest. All units, move in.', 'More units on the way. Do not lose him.']),
    'disp.3': (['Dispatch'], ['Suspect is dangerous. Air support is on the way.', 'Helicopter is in the air. Keep your eyes on him.']),
    'disp.4': (['Dispatch'], ['All units, close the roads. He does not leave this city.']),
    'disp.5': (['Dispatch'], ['Every unit. Every car. Stop him at any cost.']),
    'disp.0': (['Dispatch'], ['We have lost the suspect. All units, stand down.', 'Nothing here. Go back to your patrols.']),
    'heli': (['Pilot'], ['You on the ground. Stay where you are.', 'We can see you. Give it up.', 'Stop the vehicle. You have nowhere to go.']),
    'ox.hello': (['Ox'], ['Look with your eyes, little brother.', 'Back again? Something break?', 'Iron and advice. What do you need?']),
    'ox.buy': (['Ox'], ['Good choice. Do not tell Mika.', 'Come back in one piece.', 'That one kicks. Hold it like you mean it.']),
    'ox.poor': (['Ox'], ['No money, no iron. That is the rule.']),
    'mika.hello': (['Mika'], ['You are dripping on my floor.', 'I just mopped there.', 'There is coffee. It is old.', 'You are alive. Good. Shut the door.']),
    'mika.work': (['Mika'], ['She will like that.', 'Give me a minute.', 'That will do it.', 'Now it is a proper car.']),
    'mika.sell': (['Mika'], ['I will find it a good home.', 'I never saw this car. Neither did you.']),
    'mika.hurt': (['Mika'], ['What did you do to my car?', 'I fixed that yesterday.']),
    'toma.hello': (['Toma'], ['Do not touch the blue cable.', 'I can hear you thinking from here.', 'The sofa is mine now. Sorry.', 'Smile. You are on four cameras.']),
    'clerk.hello': (['Clerk'], ['Welcome to Moondrop.', 'Good evening. Still raining?', 'Hello. Mind the wet floor.']),
    'clerk.buy': (['Clerk'], ['Thank you. Stay dry.', 'Good night. Take care.']),
    'clerk.after': (['Clerk'], ['I am calling the police!', 'I quit. I really quit.']),
    'kaz.till': (['Kaz'], ['Open the till. Slowly.', 'Everything in the bag. Nobody gets hurt.']),
    'kaz.take': (['Kaz'], ['Sorry. I need this one.', 'You can have it back. Probably.', 'Out. Please.']),
    'kaz.lost': (['Kaz'], ['Lost them.', 'Too close.', 'And breathe.']),
    'kaz.hurt': (['Kaz'], ['I am hit.', 'That one hurt.', 'I need a minute.']),
    'kaz.cash': (['Kaz'], ['That is all of it. Time to go.', 'Got it. Moving.']),
}
# how a word is said when the spelling misleads, and lines that want another pace: text -> (what is read out, pace, pitch)
SPELL = [(r'\bMr\b', 'Mister'), (r'\bGT\b', 'G T'), (r'\bMoondrop 24\b', 'Moondrop twenty-four'), ('’', "'"), ('…', '...'), (r'\bten\. ', 'ten. ')]
PLAY = {'Three years. Same rain.': (None, .86, 1), 'Three years.': (None, .84, 1), 'Nobody move! Except you. You go!': (None, 1.05, 1.03), 'I left you something fast outside. Engine is running. Go, go!': (None, 1.15, 1.04), 'Three. Drive, please. Drive now.': (None, 1.12, 1.03), 'Who is that? You there!': (None, 1.12, 1.05), 'Stay off this road, boy! This is police business!': (None, 1.1, 1.05), 'You could have called.': (None, .92, 1), 'You wait. It is raining.': (None, .88, 1), 'Mr Kaz. That was my offer. There will not be another one.': (None, .9, 1), 'Fine. Fine! Take the card. I never liked those stairs.': (None, 1.1, 1.03), 'Okay. Okay! Do not shoot.': (None, 1.15, 1.05)}
LOUD = {'Nobody move! Except you. You go!', 'Who is that? You there!', 'Stay off this road, boy! This is police business!'}  # said with the whole chest
SLOW = {('gang1', 'You asked for this.'), ('f2', 'He has a gun! Run!'), ('m2', 'Gun! Get down!'), ('m3', 'Gun! Get down!')}  # hard to make out at full speed
NAMES = dict(kaz='Kaz', mika='Mika', ox='Ox', toma='Toma', crowe='Crowe', hale='Hale', boss='Collector')
def spoken(t):
    for a, b in SPELL: t = re.sub(a, b, t)
    return t
def story():
    """(part of the story, who, line). Part 0 also holds what is said before the first part"""
    s = open(D + 'story.js').read(); starts = [m.start() for m in re.finditer(r"^  \{ name: '", s, re.M)]; assert len(starts) == 12; out = []; S = r"'((?:[^'\\]|\\.)*)'"; part = lambda i: max(0, min(11, sum(a <= i for a in starts) - 1)) if i < s.index('class Story') else 0
    s = s.replace("['mika', 'toma']", '[]')
    for m in re.finditer(r"'(" + '|'.join(NAMES) + r")',\s*(\[)?" + S + r"((?:, " + S + r")*\]\[n\])?", s):
        L = [m[3]] + re.findall(S, m[4] or '') if m[2] else [m[3]]; out += [(part(m.start()), NAMES[m[1]], t) for t in L]
    out += [(part(m.start()), m[2], m[1]) for m in re.finditer(r"say\(null, " + S + r", \{ name: '(\w+)'", s)]; seen = set(); return [x for x in sorted(out, key=lambda x: x[0]) if not (x in seen or seen.add(x))]
def rest():
    """lines outside the story that show on the screen"""
    out = []
    for f in ('jobs.js', 'shops.js', 'city.js'):
        s = open(D + f).read(); S = r"'((?:[^'\\]|\\.)*)'"; out += [(NAMES[m[1]], m[2]) for m in re.finditer(r"hud\.say\('(\w+)', " + S, s)]
        for m in re.finditer(r"hud\.say\(null, pick\(\[(.*?)\]\), \{ name: '(\w+)'", s): out += [(m[2], t) for t in re.findall(S, m[1])]
    return out
def clips():
    """everything to record: pack, key, voice, line, what is read out, pace, pitch"""
    out = []
    for pack, who, t in [(f'p{p}', w, t) for p, w, t in story()] + [('city', w, t) for w, t in rest()]: say, pace, pit = PLAY.get(t, (None, 1, 1)); out.append(dict(pack=pack, key=f'{who}|{t}', voice=who, text=t, say=spoken(say or t), pace=pace, pitch=pit, loud=t in LOUD))
    for cue, (who, L) in CUES.items():
        for w in who:
            for t in L: loud = '!' in t and cue.split('.')[0] in ('cop', 'gang', 'town'); out.append(dict(pack='city', key='#' + cue, voice=w, text=t, say=spoken(t), pace=.92 if (w, t) in SLOW else 1.04 if loud else 1, pitch=1.07 if loud else 1, loud=loud))
    return out
# what is said in the trailer: shot, seconds into it, who, line, pace
TRAILER = [('walk', .60, 'Kaz', 'Three years. Same rain.', .88), ('boss', .14, 'Collector', 'Mr Crowe can wait until Friday. The building cannot.', 1.06), ('mika', .10, 'Mika', 'Crowe bought the loan on this place.', 1.04), ('mika', 2.04, 'Mika', 'Do something about it.', 1),
    ('ox', .06, 'Ox', 'Buy a vest first. I mean it.', 1.06), ('clerk', .04, 'Clerk', 'Okay. Okay! Do not shoot.', 1.1), ('face', .10, 'Crowe', 'You have the money. What else is there?', 1), ('kaz', .62, 'Kaz', 'Three years.', .80)]
def trailer(): return [dict(pack='trailer', key=f'{w}|{t}', shot=s, at=a, voice=w, text=t, say=spoken(t), pace=p, pitch=1, loud=False) for s, a, w, t, p in TRAILER]
if __name__ == '__main__':
    from collections import Counter; C = clips(); print(len(C), 'clips,', sum(len(c['say'].split()) for c in C), 'words'); print(Counter(c['pack'] for c in C)); print(Counter(c['voice'] for c in C)); [print(c['pack'], c['key']) for c in C if c['key'][0] != '#'][:0]
