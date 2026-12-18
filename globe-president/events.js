// Event deck for Globe President.
//
// fx: a = approval, e = economy, s = security, d = world relations (points, roughly -10..10)
// c:  cost in billions of dollars (negative = money coming in)
// then: [[eventId, monthsLater, chance]] schedules a follow-up event (chance defaults to 1)
// set: a flag remembered for the rest of the game; need / not: only draw the event when a flag is / isn't set
// night: alternative outcome when it is between 10 PM and 6 AM where the event happens (phone calls)
// trip: the choice sends Air Force One to the event's city
// when: 'night' or 'day' — the event only appears at that local time
// follow: true — only appears as a follow-up, never at random
window.EVENTS = [
  // ---------------------------------------------------------------- at home
  { id: 'hurricane', kind: 'storm', city: 'Miami', title: 'Hurricane heading for Florida',
    text: 'A Category 3 hurricane is turning toward the Florida coast. Landfall is expected within two days.',
    choices: [
      { t: 'Order evacuations now', c: 20, fx: { a: 6, e: -2, s: 3 }, r: 'Highways jammed, but the coast was empty when the storm hit. Lives saved.', then: [['florida_rebuild', 3]] },
      { t: 'Pre-position FEMA, no evacuation', c: 8, fx: { a: -2, s: 1 }, r: 'Supplies were ready, but some towns were caught off guard.' },
      { t: 'Leave it to the governor', fx: { a: -8, s: -3 }, r: 'Cable news is asking where the President was.', then: [['hurricane_hearing', 4]] } ] },
  { id: 'florida_rebuild', follow: true, kind: 'money', city: 'Miami', title: 'Florida asks for rebuilding money',
    text: 'After the evacuation you ordered, the storm damage was mostly to buildings. Florida wants federal help to rebuild.',
    choices: [
      { t: 'Fund the rebuild', c: 30, fx: { a: 4, e: 2 }, r: 'Cranes are up all along the coast.' },
      { t: 'Offer low-interest loans', c: 8, fx: { a: 1, e: 1 }, r: 'Slower, but cheaper.' } ] },
  { id: 'hurricane_hearing', follow: true, kind: 'people', city: 'Washington, D.C.', title: 'Congress grills you on the hurricane',
    text: 'Remember the hurricane you left to the governor? Congress is holding hearings on the federal response.',
    choices: [
      { t: 'Take responsibility', fx: { a: 3 }, r: 'Owning it helped. The story faded.' },
      { t: 'Blame the governor', fx: { a: -4 }, r: 'The feud made it worse.', set: 'florida_feud' } ] },

  { id: 'wildfire', kind: 'fire', city: 'Los Angeles', title: 'Wildfires near Los Angeles',
    text: 'Santa Ana winds are pushing wildfires toward neighborhoods in Southern California.',
    choices: [
      { t: 'Send the National Guard and aircraft', c: 8, fx: { a: 5, s: 2 }, r: 'Air tankers held the fire line. The state thanks you.' },
      { t: 'Declare a federal disaster area', c: 25, fx: { a: 3, e: -1 }, r: 'Aid money is flowing to rebuild.' },
      { t: 'Blame state forest policy', fx: { a: -6 }, r: 'That went over badly while houses were burning.', then: [['calif_feud', 3]] } ] },
  { id: 'calif_feud', follow: true, kind: 'people', city: 'San Francisco', title: 'California sues the White House',
    text: 'Still angry about your wildfire comments, California is suing over federal disaster rules.',
    choices: [
      { t: 'Settle and send fire money', c: 15, fx: { a: 3 }, r: 'Peace with Sacramento, at a price.' },
      { t: 'Fight it in court', fx: { a: -3, e: -1 }, r: 'This will drag on for years.' } ] },

  { id: 'grid', kind: 'power', city: 'Houston', title: 'Texas power grid failing',
    text: 'A deep freeze is overloading the Texas grid. Millions could lose heat tonight.',
    choices: [
      { t: 'Emergency generators and fuel airlifts', c: 6, fx: { a: 5, e: -2 }, r: 'Warming centers opened across the state.' },
      { t: 'Ask neighboring states to share power', fx: { a: 2, e: -1 }, r: 'Some help arrived, but outages lasted days.' },
      { t: 'Do nothing, it is a state grid', fx: { a: -9, s: -2 }, r: 'Pipes burst across Texas. Your approval froze too.', then: [['grid_reform', 2]] } ] },
  { id: 'grid_reform', follow: true, kind: 'power', city: 'Dallas', title: 'Texans demand grid reform',
    text: 'After last winter’s blackout, Texas lawmakers now want federal money to winterize power plants.',
    choices: [
      { t: 'Fund winterization', c: 20, fx: { a: 5, e: 2 }, r: 'The grid is ready for next winter.' },
      { t: 'Refuse again', fx: { a: -5 }, r: 'Texans will remember this at the polls.' } ] },

  { id: 'autos', kind: 'money', city: 'Detroit', title: 'Auto plants may close',
    text: 'A major carmaker says it will close three Michigan plants unless it gets help converting to electric cars.',
    choices: [
      { t: 'Offer loans tied to keeping jobs', c: 30, fx: { a: 4, e: 3 }, r: 'The plants stay open and start building EVs.', then: [['ev_boom', 8]] },
      { t: 'Let the market decide', fx: { a: -5, e: 1 }, r: 'Shareholders are happy. Workers are not.', then: [['detroit_layoffs', 4]] } ] },
  { id: 'ev_boom', follow: true, kind: 'money', city: 'Detroit', title: 'Your EV bet pays off',
    text: 'The Michigan plants you saved just shipped their millionth electric truck. The company wants you at the ceremony.',
    choices: [
      { t: 'Go and take a victory lap', fx: { a: 5, e: 2 }, r: 'Great pictures for the campaign.' },
      { t: 'Send a video message', fx: { a: 2, e: 1 }, r: 'Workers appreciated it.' } ] },
  { id: 'detroit_layoffs', follow: true, kind: 'people', city: 'Detroit', title: 'Layoffs hit Michigan',
    text: 'The plants you didn’t help just closed. Ten thousand workers are out of a job.',
    choices: [
      { t: 'Fund job retraining', c: 12, fx: { a: 3, e: 1 }, r: 'Some workers are moving into new jobs.' },
      { t: 'Say the market will recover', fx: { a: -5 }, r: 'Michigan is furious.' } ] },

  { id: 'stocks', kind: 'money', city: 'New York', title: 'Stock market plunges',
    text: 'Wall Street dropped 7% this morning on fears of a recession. Traders want to hear from you.',
    choices: [
      { t: 'Calm speech from the Oval Office', fx: { a: 2, e: 3 }, r: 'Markets steadied after your address.' },
      { t: 'Announce a tax cut', c: 60, fx: { a: 4, e: 3 }, r: 'Stocks bounced back. The deficit grew.', then: [['deficit_warning', 5]] },
      { t: 'Say nothing', fx: { a: -3, e: -6 }, r: 'Silence spooked investors further.' } ] },
  { id: 'deficit_warning', follow: true, kind: 'money', city: 'New York', title: 'Credit rating warning',
    text: 'A ratings agency warns that last year’s tax cut has pushed the deficit too high.',
    choices: [
      { t: 'Announce spending cuts', c: -30, fx: { a: -3, e: 2 }, r: 'The agency kept the rating.' },
      { t: 'Ignore the warning', fx: { e: -5 }, r: 'Rating cut. Borrowing just got more expensive.' } ] },

  { id: 'protest', kind: 'people', city: 'Washington, D.C.', title: 'Huge protest on the National Mall',
    text: 'Hundreds of thousands are marching outside the White House over rising rent and housing costs.',
    choices: [
      { t: 'Meet with the organizers', fx: { a: 6 }, r: 'Organizers left with a housing plan to review.' },
      { t: 'Announce a housing construction plan', c: 40, fx: { a: 4, e: 1 }, r: 'Builders cheer. Budget hawks groan.' },
      { t: 'Ignore it', fx: { a: -7 }, r: 'The crowds have doubled.' } ] },
  { id: 'drought', kind: 'storm', city: 'Kansas City', title: 'Drought hits the Midwest',
    text: 'Corn and wheat crops are failing across the Great Plains. Food prices are climbing.',
    choices: [
      { t: 'Emergency aid for farmers', c: 15, fx: { a: 5, e: -1 }, r: 'Farm towns are grateful.' },
      { t: 'Import more grain', fx: { e: 2, d: 2, a: -2 }, r: 'Prices fell, but farmers feel abandoned.' } ] },
  { id: 'ufo', kind: 'science', city: 'Las Vegas', title: 'Strange lights over Nevada', when: 'night',
    text: 'Right now, thousands are filming glowing objects over the desert. The internet wants answers.',
    choices: [
      { t: 'Release the files', fx: { a: 6, s: -3 }, r: 'It was a classified drone test. Everyone is a bit disappointed.', then: [['ufo_fans', 5]] },
      { t: '"No comment"', fx: { a: -2, s: 2 }, r: 'Conspiracy theories are trending.' },
      { t: 'Joke about it at a press conference', fx: { a: 3 }, r: 'Late-night hosts loved it.' } ] },
  { id: 'ufo_fans', follow: true, kind: 'science', city: 'Las Vegas', title: 'UFO fans want more',
    text: 'Since you released the drone files, a million people signed a petition for the rest of the secret files.',
    choices: [
      { t: 'Open a public archive', c: 2, fx: { a: 4, s: -2 }, r: 'The archive crashed from traffic on day one.' },
      { t: 'That’s all there is', fx: { a: -1 }, r: 'Nobody believes you.' } ] },
  { id: 'arctic', kind: 'science', city: 'Anchorage', title: 'Oil drilling in Alaska',
    text: 'Energy companies want to drill in the Arctic refuge. Environmental groups are ready to sue.',
    choices: [
      { t: 'Approve drilling', c: -25, fx: { e: 4, a: -4, d: -2 }, r: 'Gas prices dipped. Protesters chained themselves to the gates.', then: [['oil_spill', 6, 0.6]] },
      { t: 'Protect the refuge', fx: { a: 3, e: -2, d: 2 }, r: 'Caribou everywhere celebrate.' } ] },
  { id: 'oil_spill', follow: true, kind: 'fire', city: 'Anchorage', title: 'Oil spill in the Arctic',
    text: 'One of the Alaska wells you approved is leaking into the tundra.',
    choices: [
      { t: 'Shut it down and clean up', c: 15, fx: { a: 2, e: -2, d: 1 }, r: 'Cleanup crews are on site.' },
      { t: 'Let the company handle it', fx: { a: -6, d: -3 }, r: 'Photos of oily wildlife are everywhere.' } ] },
  { id: 'chip', kind: 'money', city: 'Phoenix', title: 'Chip factory wants to build here',
    text: 'A chipmaker will build a giant factory in Arizona if the government helps pay for it.',
    choices: [
      { t: 'Offer subsidies', c: 50, fx: { e: 4, s: 3, a: 1 }, r: 'Ground broken on thousands of jobs.', then: [['chip_opening', 10]] },
      { t: 'Refuse', fx: { e: -3, s: -2 }, r: 'They built it overseas instead.' } ] },
  { id: 'chip_opening', follow: true, kind: 'money', city: 'Phoenix', title: 'Chip factory opens',
    text: 'The Arizona chip factory you paid for just opened, a year early.',
    choices: [
      { t: 'Cut the ribbon in person', fx: { a: 4, e: 3 }, r: 'Arizona loves you today.' },
      { t: 'Let them celebrate', fx: { e: 3 }, r: 'Chips are rolling off the line.' } ] },
  { id: 'chicago', kind: 'people', city: 'Chicago', title: 'Teachers’ strike spreads',
    text: 'Teachers in Chicago and other cities are striking for better pay.',
    choices: [
      { t: 'Back a federal education fund', c: 35, fx: { a: 5, e: -1 }, r: 'Schools reopen with higher pay.' },
      { t: 'Stay neutral', fx: { a: -3 }, r: 'Parents are frustrated.' } ] },
  { id: 'cyber', kind: 'security', city: 'Atlanta', title: 'Overnight cyberattack', when: 'night',
    text: 'Hackers have taken down power company computers across the Southeast while people sleep.',
    choices: [
      { t: 'Cyber Command strikes back', fx: { s: 5, d: -2 }, r: 'Systems restored by sunrise.' },
      { t: 'Restore quietly, investigate', c: 4, fx: { s: 2, a: 1 }, r: 'Lights back on. The hunt continues.' },
      { t: 'Wait until morning', fx: { s: -5, a: -4 }, r: 'Millions woke up without power.' } ] },
  { id: 'seattle_quake', kind: 'storm', city: 'Seattle', title: 'Earthquake shakes Seattle',
    text: 'A strong earthquake hit the Pacific Northwest. Bridges are closed and power is out.',
    choices: [
      { t: 'Send federal disaster teams', c: 18, fx: { a: 5, s: 2 }, r: 'Search teams were on the ground within hours.' },
      { t: 'Wait for damage reports', fx: { a: -4 }, r: 'Locals felt forgotten.' } ] },
  { id: 'nola_flood', kind: 'storm', city: 'New Orleans', title: 'Flood walls straining',
    text: 'Heavy rain has the Mississippi River rising fast near New Orleans.',
    choices: [
      { t: 'Army Corps reinforces the levees', c: 12, fx: { a: 4, s: 2 }, r: 'The levees held.' },
      { t: 'Evacuate low areas', c: 5, fx: { a: 2, e: -1 }, r: 'Safe, but costly for businesses.' } ] },

  // ---------------------------------------------------------------- abroad
  { id: 'tokyo', kind: 'call', city: 'Tokyo', title: 'Japan’s Prime Minister wants a call',
    text: 'Japan wants to talk about a new trade deal for cars and electronics.',
    choices: [
      { t: 'Call right now', fx: { d: 6, e: 3 }, r: 'Great call. The trade deal is moving.',
        night: { fx: { d: -4 }, r: 'You woke the Prime Minister up in the middle of the night. Awkward.' } },
      { t: 'Schedule it for their morning', fx: { d: 3, e: 2 }, r: 'A polite, productive call.' } ] },
  { id: 'tokyo_quake', kind: 'storm', city: 'Tokyo', title: 'Earthquake near Tokyo',
    text: 'A powerful earthquake struck near Tokyo. Japan is asking allies for help.',
    choices: [
      { t: 'Send the Navy and rescue teams', c: 10, fx: { d: 6, s: 1 }, r: 'US sailors are helping clear the rubble.' },
      { t: 'Send condolences', fx: { d: 1 }, r: 'Japan noticed the help was small.' } ] },
  { id: 'beijing', kind: 'diplomacy', city: 'Beijing', title: 'Tariff showdown with China',
    text: 'China has raised tariffs on American soybeans. Your trade team wants a response.',
    choices: [
      { t: 'Raise tariffs back', fx: { a: 2, e: -4, d: -5 }, r: 'Tough talk at home, higher prices at the store.', then: [['trade_war', 3]] },
      { t: 'Open negotiations', fx: { e: 2, d: 4, a: -1 }, r: 'Talks begin in Geneva soon.', then: [['geneva_talks', 2]] },
      { t: 'Help farmers find new buyers', c: 10, fx: { e: 1, d: 1, a: 2 }, r: 'Soybeans are heading to new markets.' } ] },
  { id: 'trade_war', follow: true, kind: 'money', city: 'Shanghai', title: 'The trade war escalates',
    text: 'After your tariffs, China blocked US electronics and cars. Prices are rising at home.',
    choices: [
      { t: 'Back down quietly', fx: { e: 3, a: -3, d: 3 }, r: 'Tariffs lifted. Some call it a loss.' },
      { t: 'Double the tariffs', fx: { e: -6, a: 2, d: -5 }, r: 'Store shelves are emptier.', set: 'trade_war' } ] },
  { id: 'geneva_talks', follow: true, kind: 'diplomacy', city: 'Geneva', title: 'Trade talks in Geneva',
    text: 'The China trade talks you opened are close to a deal. Your negotiators need one final decision.',
    choices: [
      { t: 'Accept a balanced deal', fx: { e: 4, d: 4 }, r: 'Soybean farmers are celebrating.' },
      { t: 'Push for more', fx: { e: 1, d: -2, a: 1 }, r: 'Talks paused. Maybe next year.' } ] },
  { id: 'brussels', kind: 'diplomacy', city: 'Brussels', title: 'Emergency NATO summit',
    text: 'NATO allies are meeting in Brussels and asking whether America will increase its commitment.',
    choices: [
      { t: 'Fly there and pledge support', c: 15, trip: true, fx: { d: 7, s: 4 }, r: 'Air Force One is on its way. Allies are cheering.' },
      { t: 'Send the Vice President', fx: { d: -1, s: 1 }, r: 'Allies noticed you weren’t there.' },
      { t: 'Demand allies pay more', fx: { d: -4, a: 3, e: 1 }, r: 'Some allies agreed. Others are fuming.', then: [['nato_rift', 4]] } ] },
  { id: 'nato_rift', follow: true, kind: 'security', city: 'Berlin', title: 'Allies drift away',
    text: 'After your demands at the NATO summit, Germany and France are planning a European army without the US.',
    choices: [
      { t: 'Patch things up with a visit', trip: true, c: 2, fx: { d: 5, s: 2 }, r: 'Your trip to Berlin calmed things down.' },
      { t: 'Let them', fx: { d: -4, s: -3 }, r: 'The alliance is weaker.' } ] },
  { id: 'london', kind: 'call', city: 'London', title: 'British Prime Minister on the line',
    text: 'The UK wants to coordinate on sanctions and a new tech partnership.',
    choices: [
      { t: 'Call right now', fx: { d: 5, s: 2 }, r: 'The special relationship is in good shape.',
        night: { fx: { d: -3 }, r: 'It was the middle of the night in London. Very un-British of you.' } },
      { t: 'Send a letter instead', fx: { d: 1 }, r: 'Polite, but a bit cold.' } ] },
  { id: 'moscow', kind: 'security', city: 'Moscow', title: 'Warships near Alaska',
    text: 'Russian warships are holding drills close to US waters in the Bering Sea.',
    choices: [
      { t: 'Send the Navy to shadow them', c: 5, fx: { s: 5, d: -3 }, r: 'The ships left after a tense week.' },
      { t: 'Open a hotline to Moscow', fx: { d: 3, s: 1, a: -2 }, r: 'Tensions cooled. Critics call it weak.' } ] },
  { id: 'moscow_night', kind: 'security', city: 'Moscow', title: 'Late-night hotline call', when: 'night',
    text: 'The Moscow hotline is ringing. It’s the middle of the night there, which is never a good sign.',
    choices: [
      { t: 'Answer and listen', fx: { s: 3, d: 2 }, r: 'A misunderstanding over a satellite. Crisis avoided.' },
      { t: 'Put the military on alert', fx: { s: 2, d: -4, a: -1 }, r: 'Markets wobbled overnight.' } ] },
  { id: 'kyiv', kind: 'diplomacy', city: 'Kyiv', title: 'Ukraine asks for aid',
    text: 'Ukraine is requesting more aid to rebuild power plants before winter.',
    choices: [
      { t: 'Approve a large aid package', c: 40, fx: { d: 6, s: 2, a: -1 }, r: 'Lights stay on in Kyiv this winter.' },
      { t: 'Ask Europe to lead', fx: { d: 1, e: 1 }, r: 'Europe stepped up, slowly.' } ] },
  { id: 'mexico', kind: 'diplomacy', city: 'Mexico City', title: 'Border and trade talks',
    text: 'Mexico’s President proposes a joint plan on border security and trade.',
    choices: [
      { t: 'Sign a joint plan', c: 5, fx: { d: 5, e: 3, s: 2, a: -1 }, r: 'Trucks are moving faster at the border.' },
      { t: 'Threaten tariffs', fx: { a: 3, e: -4, d: -5 }, r: 'Avocado prices just doubled.', then: [['border_backup', 2]] } ] },
  { id: 'border_backup', follow: true, kind: 'money', city: 'Monterrey', title: 'Trucks stuck at the border',
    text: 'After your tariff threat, Mexico slowed customs checks. Ten-mile truck lines are forming.',
    choices: [
      { t: 'Drop the threat', fx: { e: 3, d: 3, a: -2 }, r: 'Traffic is moving again.' },
      { t: 'Hold firm', fx: { e: -4, a: 1 }, r: 'Factories in Texas are running out of parts.' } ] },
  { id: 'amazon', kind: 'fire', city: 'Manaus', title: 'Amazon fires spreading',
    text: 'Fires are burning across the Amazon rainforest. Brazil is asking for help.',
    choices: [
      { t: 'Send firefighting aircraft', c: 6, fx: { d: 5, a: 2 }, r: 'Brazil thanks you for the help.' },
      { t: 'Fund a rainforest protection deal', c: 12, fx: { d: 4, a: 1 }, r: 'A new deal protects millions of acres.' },
      { t: 'Not our problem', fx: { d: -5 }, r: 'The world noticed.' } ] },
  { id: 'lagos', kind: 'money', city: 'Lagos', title: 'African tech summit invite',
    text: 'Nigeria invites America to invest in Africa’s fastest-growing tech hub.',
    choices: [
      { t: 'Fly there with a trade delegation', c: 2, trip: true, fx: { e: 4, d: 4, a: -1 }, r: 'Air Force One is heading to Lagos. Billions in deals expected.' },
      { t: 'Decline', fx: { d: -3 }, r: 'Rivals filled the gap.' } ] },
  { id: 'lagos_blackout', kind: 'power', city: 'Lagos', title: 'Blackout across Lagos', when: 'night',
    text: 'The power grid in Lagos collapsed tonight. Nigeria asks for engineers and generators.',
    choices: [
      { t: 'Send engineers and generators', c: 4, fx: { d: 5 }, r: 'Hospitals are back on power.' },
      { t: 'Offer a loan', c: 1, fx: { d: 2, e: 1 }, r: 'Nigeria accepted, grudgingly.' } ] },
  { id: 'delhi', kind: 'call', city: 'New Delhi', title: 'India wants a climate partnership',
    text: 'India’s Prime Minister wants to discuss solar power and clean energy.',
    choices: [
      { t: 'Call right now', fx: { d: 5, e: 2 }, r: 'A solar partnership is announced.',
        night: { fx: { d: -3 }, r: 'It was past midnight in New Delhi. The call did not go well.' } },
      { t: 'Schedule for their daytime', fx: { d: 3, e: 1 }, r: 'Talks are on track.' } ] },
  { id: 'mumbai_heat', kind: 'storm', city: 'Mumbai', title: 'Record heat wave in India', when: 'day',
    text: 'It’s 47°C in the shade. India is asking for cooling aid and power equipment.',
    choices: [
      { t: 'Send aid and generators', c: 6, fx: { d: 5 }, r: 'Cooling centers opened across Mumbai.' },
      { t: 'Offer climate funding', c: 10, fx: { d: 4, e: -1 }, r: 'A long-term fix, slowly.' } ] },
  { id: 'sydney', kind: 'security', city: 'Sydney', title: 'Pacific alliance offer',
    text: 'Australia proposes a new submarine and defense partnership in the Pacific.',
    choices: [
      { t: 'Sign the partnership', c: 25, fx: { s: 6, d: 3, e: 1 }, r: 'Shipyards are hiring.' },
      { t: 'Hold off', fx: { d: -2 }, r: 'Australia is looking elsewhere.' } ] },
  { id: 'missile', kind: 'security', city: 'Pyongyang', title: 'Missile test over the sea',
    text: 'North Korea launched a missile into the Sea of Japan. Seoul and Tokyo are alarmed.',
    choices: [
      { t: 'New sanctions with allies', fx: { s: 3, d: 3 }, r: 'Allies stand together.' },
      { t: 'Offer a summit', fx: { d: 2, a: -3, s: -1 }, r: 'Bold move. Critics are skeptical.' },
      { t: 'Move an aircraft carrier', c: 5, fx: { s: 5, d: -2 }, r: 'A show of strength in the Pacific.' } ] },
  { id: 'seoul', kind: 'call', city: 'Seoul', title: 'South Korea’s President calls',
    text: 'South Korea wants to talk about the missile threat and a battery factory deal.',
    choices: [
      { t: 'Call right now', fx: { d: 5, e: 2, s: 1 }, r: 'Allies aligned and a factory deal signed.',
        night: { fx: { d: -3 }, r: 'It was the middle of the night in Seoul. Not great.' } },
      { t: 'Schedule for their morning', fx: { d: 3, e: 1 }, r: 'A productive call.' } ] },
  { id: 'antarctica', kind: 'science', city: 'McMurdo Station', title: 'Ice shelf cracking',
    text: 'Scientists at McMurdo report a huge crack in an Antarctic ice shelf.',
    choices: [
      { t: 'Fund more climate research', c: 6, fx: { d: 3, a: 2 }, r: 'New satellites will track the ice.' },
      { t: 'Cut the research budget', c: -4, fx: { d: -3, a: -2 }, r: 'Scientists are protesting.' } ] },
  { id: 'geneva', kind: 'science', city: 'Geneva', title: 'New virus outbreak',
    text: 'The World Health Organization warns a new flu strain is spreading in several countries.',
    choices: [
      { t: 'Fund vaccines and testing', c: 30, fx: { s: 4, d: 3 }, r: 'Vaccines were ready in record time.' },
      { t: 'Restrict travel', fx: { s: 3, e: -4, d: -3 }, r: 'Airlines are furious.' },
      { t: 'Wait and see', fx: { s: -4, a: -3 }, r: 'Cases are rising.', then: [['outbreak_us', 2]] } ] },
  { id: 'outbreak_us', follow: true, kind: 'science', city: 'New York', title: 'The virus reaches America',
    text: 'The flu strain you decided to wait on is now spreading in New York.',
    choices: [
      { t: 'Emergency vaccine program', c: 45, fx: { s: 4, a: 2 }, r: 'It worked, but it was expensive.' },
      { t: 'Close schools for a month', fx: { s: 3, e: -4, a: -3 }, r: 'Parents are not happy.' } ] },
  { id: 'panama', kind: 'money', city: 'Panama City', title: 'Panama Canal drought',
    text: 'Low water levels mean ships are stuck waiting to cross the Panama Canal.',
    choices: [
      { t: 'Help fund a new reservoir', c: 10, fx: { e: 3, d: 3 }, r: 'Ships are moving again.' },
      { t: 'Reroute shipping', fx: { e: -3 }, r: 'Shipping costs went up.' } ] },
  { id: 'somalia', kind: 'security', city: 'Mogadishu', title: 'Pirates seize a cargo ship',
    text: 'Pirates hijacked a cargo ship with 20 crew off the Horn of Africa, including two Americans.',
    choices: [
      { t: 'Navy rescue mission', c: 2, fx: { s: 5, a: 5 }, r: 'All crew rescued safely.' },
      { t: 'Negotiate', fx: { s: -2, a: -1, e: -1 }, r: 'Crew released after weeks of talks.' } ] },
  { id: 'capetown', kind: 'storm', city: 'Cape Town', title: 'Cape Town water crisis',
    text: 'Cape Town is weeks from running out of water and asks for technical help.',
    choices: [
      { t: 'Send engineers', c: 3, fx: { d: 4 }, r: 'A desalination plant is being built.' },
      { t: 'Offer sympathy', fx: { d: -1 }, r: 'Thoughts and prayers.' } ] },
  { id: 'tsunami', kind: 'storm', city: 'Jakarta', title: 'Tsunami in Indonesia',
    text: 'An undersea earthquake caused a tsunami along Indonesia’s coast. Thousands need help.',
    choices: [
      { t: 'Send the Navy with aid', c: 8, fx: { d: 6, s: 1 }, r: 'US ships delivered food and water within days.' },
      { t: 'Donate money', c: 5, fx: { d: 3 }, r: 'Aid groups welcome the funds.' } ] },
  { id: 'volcano', kind: 'storm', city: 'Reykjavík', title: 'Volcano grounds flights',
    text: 'An Icelandic volcano is spewing ash across the Atlantic. Flights to Europe are canceled.',
    choices: [
      { t: 'Help stranded travelers', c: 3, fx: { a: 4 }, r: 'Military planes are bringing Americans home.' },
      { t: 'Wait for it to clear', fx: { e: -3, a: -2 }, r: 'Airports are packed.' } ] },
  { id: 'paris', kind: 'diplomacy', city: 'Paris', title: 'Climate summit in Paris',
    text: 'World leaders are meeting in Paris to agree on new emissions targets.',
    choices: [
      { t: 'Fly in and sign ambitious targets', c: 10, trip: true, fx: { d: 7, e: -2, a: 1 }, r: 'Air Force One is heading to Paris. America is leading on climate.' },
      { t: 'Sign modest targets', fx: { d: 2 }, r: 'A cautious deal.' },
      { t: 'Walk out', fx: { d: -7, e: 2, a: 1 }, r: 'Headlines around the world.', then: [['eu_carbon_tax', 3]] } ] },
  { id: 'eu_carbon_tax', follow: true, kind: 'money', city: 'Brussels', title: 'Europe taxes US imports',
    text: 'After you walked out of the Paris summit, Europe put a carbon tax on American steel and cars.',
    choices: [
      { t: 'Negotiate an exemption', fx: { e: 2, d: 3, a: -1 }, r: 'A partial deal was reached.' },
      { t: 'Retaliate', fx: { e: -4, d: -4, a: 2 }, r: 'A transatlantic trade fight begins.' } ] },
  { id: 'gulf', kind: 'security', city: 'Dubai', title: 'Oil tanker attacked',
    text: 'A tanker was attacked in the Gulf. Oil prices are jumping.',
    choices: [
      { t: 'Escort tankers with the Navy', c: 6, fx: { s: 4, e: 2, d: -1 }, r: 'Shipping lanes are open.' },
      { t: 'Release the oil reserve', c: -8, fx: { e: 3, s: -1 }, r: 'Gas prices steadied.' } ] },
  { id: 'canada', kind: 'diplomacy', city: 'Ottawa', lat: 45.42, lon: -75.70, tz: 'America/Toronto', country: 'Canada', title: 'Lumber dispute with Canada',
    text: 'Canada and the US are fighting over lumber prices again.',
    choices: [
      { t: 'Cut a deal', fx: { e: 3, d: 4, a: -1 }, r: 'Home builders are happy.' },
      { t: 'Protect US lumber mills', fx: { a: 2, d: -3, e: -1 }, r: 'Canada is not amused.' } ] },
  { id: 'arctic_route', kind: 'diplomacy', city: 'Longyearbyen', title: 'Race for Arctic shipping lanes',
    text: 'Melting sea ice opened a new Arctic shipping route. Several countries are claiming it.',
    choices: [
      { t: 'Build new icebreakers', c: 20, fx: { s: 4, e: 2 }, r: 'America has a seat at the top of the world.' },
      { t: 'Push for an international treaty', fx: { d: 4 }, r: 'Negotiations begin in Oslo.' } ] },
  { id: 'sao_paulo', kind: 'money', city: 'São Paulo', title: 'Brazil offers a trade pact',
    text: 'Brazil wants lower tariffs on beef and ethanol in exchange for buying American aircraft.',
    choices: [
      { t: 'Sign it', fx: { e: 3, d: 3, a: -1 }, r: 'Aircraft orders are rolling in.' },
      { t: 'Protect US ranchers', fx: { a: 2, d: -2 }, r: 'Ranchers are pleased.' } ] },
];
