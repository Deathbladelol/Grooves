// Event deck for Globe President.
// fx keys: a = approval, e = economy, s = security, d = diplomacy (world relations)
// A choice with `night` uses those effects instead when it is between 10 PM and 6 AM where the event is.
window.EVENTS = [
  { id: 'hurricane', kind: 'storm', city: 'Miami', title: 'Hurricane heading for Florida',
    text: 'A Category 3 hurricane is turning toward the Florida coast. Landfall is expected within two days.',
    choices: [
      { t: 'Order evacuations now', fx: { a: 6, e: -4, s: 3 }, r: 'Highways jammed, but the coast was empty when the storm hit. Lives saved.' },
      { t: 'Pre-position FEMA, no evacuation', fx: { a: -2, e: 1, s: 1 }, r: 'Supplies were ready, but some towns were caught off guard.' },
      { t: 'Leave it to the governor', fx: { a: -8, s: -3 }, r: 'Cable news is asking where the President was.' } ] },
  { id: 'wildfire', kind: 'fire', city: 'Los Angeles', title: 'Wildfires near Los Angeles',
    text: 'Santa Ana winds are pushing wildfires toward neighborhoods in Southern California.',
    choices: [
      { t: 'Send the National Guard and aircraft', fx: { a: 5, e: -3, s: 2 }, r: 'Air tankers held the fire line. The state thanks you.' },
      { t: 'Declare a federal disaster area', fx: { a: 3, e: -5 }, r: 'Aid money is flowing to rebuild.' },
      { t: 'Blame state forest policy', fx: { a: -6, d: 0 }, r: 'That went over badly while houses were burning.' } ] },
  { id: 'grid', kind: 'power', city: 'Houston', title: 'Texas power grid failing',
    text: 'A deep freeze is overloading the Texas grid. Millions could lose heat tonight.',
    choices: [
      { t: 'Emergency generators and fuel airlifts', fx: { a: 5, e: -4 }, r: 'Warming centers opened across the state.' },
      { t: 'Ask neighboring states to share power', fx: { a: 2, e: -1 }, r: 'Some help arrived, but outages lasted days.' },
      { t: 'Do nothing, it is a state grid', fx: { a: -9, s: -2 }, r: 'Pipes burst across Texas. Your approval froze too.' } ] },
  { id: 'autos', kind: 'money', city: 'Detroit', title: 'Auto plants may close',
    text: 'A major carmaker says it will close three Michigan plants unless it gets help converting to electric cars.',
    choices: [
      { t: 'Offer loans tied to keeping jobs', fx: { a: 4, e: 3 }, r: 'The plants stay open and start building EVs.' },
      { t: 'Let the market decide', fx: { a: -5, e: 1 }, r: 'Shareholders are happy. Workers are not.' } ] },
  { id: 'stocks', kind: 'money', city: 'New York', title: 'Stock market plunges',
    text: 'Wall Street dropped 7% this morning on fears of a recession. Traders want to hear from you.',
    choices: [
      { t: 'Calm speech from the Oval Office', fx: { a: 2, e: 3 }, r: 'Markets steadied after your address.' },
      { t: 'Announce a tax cut', fx: { a: 4, e: 2, s: -1 }, r: 'Stocks bounced back. The deficit grew.' },
      { t: 'Say nothing', fx: { a: -3, e: -6 }, r: 'Silence spooked investors further.' } ] },
  { id: 'protest', kind: 'people', city: 'Washington, D.C.', title: 'Huge protest on the National Mall',
    text: 'Hundreds of thousands are marching outside the White House over rising rent and housing costs.',
    choices: [
      { t: 'Meet with the organizers', fx: { a: 6, e: -1 }, r: 'Organizers left with a housing plan to review.' },
      { t: 'Announce a housing construction plan', fx: { a: 4, e: -3 }, r: 'Builders cheer. Budget hawks groan.' },
      { t: 'Ignore it', fx: { a: -7 }, r: 'The crowds have doubled.' } ] },
  { id: 'drought', kind: 'storm', city: 'Kansas City', title: 'Drought hits the Midwest',
    text: 'Corn and wheat crops are failing across the Great Plains. Food prices are climbing.',
    choices: [
      { t: 'Emergency aid for farmers', fx: { a: 5, e: -3 }, r: 'Farm towns are grateful.' },
      { t: 'Import more grain', fx: { e: 2, d: 2, a: -2 }, r: 'Prices fell, but farmers feel abandoned.' } ] },
  { id: 'ufo', kind: 'science', city: 'Las Vegas', title: 'Strange lights over Nevada',
    text: 'Thousands filmed glowing objects over the desert last night. The internet wants answers.',
    choices: [
      { t: 'Release the files', fx: { a: 6, s: -3 }, r: 'It was a classified drone test. Everyone is a bit disappointed.' },
      { t: '"No comment"', fx: { a: -2, s: 2 }, r: 'Conspiracy theories are trending.' },
      { t: 'Joke about it at a press conference', fx: { a: 3 }, r: 'Late-night hosts loved it.' } ] },
  { id: 'arctic', kind: 'science', city: 'Anchorage', title: 'Oil drilling in Alaska',
    text: 'Energy companies want to drill in the Arctic refuge. Environmental groups are ready to sue.',
    choices: [
      { t: 'Approve drilling', fx: { e: 5, a: -4, d: -2 }, r: 'Gas prices dipped. Protesters chained themselves to the gates.' },
      { t: 'Protect the refuge', fx: { a: 3, e: -3, d: 2 }, r: 'Caribou everywhere celebrate.' } ] },
  { id: 'chip', kind: 'money', city: 'Phoenix', title: 'Chip factory wants to build here',
    text: 'A chipmaker will build a giant factory in Arizona, if the government helps pay for it.',
    choices: [
      { t: 'Offer subsidies', fx: { e: 5, s: 3, a: 1 }, r: 'Ground broken on thousands of jobs.' },
      { t: 'Refuse', fx: { e: -3, s: -2 }, r: 'They built it overseas instead.' } ] },
  { id: 'tokyo', kind: 'call', city: 'Tokyo', title: 'Japan’s Prime Minister wants a call',
    text: 'Japan wants to talk about a new trade deal for cars and electronics.',
    choices: [
      { t: 'Call right now', fx: { d: 6, e: 3 }, r: 'Great call. The trade deal is moving.',
        night: { fx: { d: -4 }, r: 'You woke the Prime Minister up in the middle of the night. Awkward.' } },
      { t: 'Schedule it for their morning', fx: { d: 3, e: 2 }, r: 'A polite, productive call.' } ] },
  { id: 'beijing', kind: 'diplomacy', city: 'Beijing', title: 'Tariff showdown with China',
    text: 'China has raised tariffs on American soybeans. Your trade team wants a response.',
    choices: [
      { t: 'Raise tariffs back', fx: { a: 2, e: -4, d: -5 }, r: 'Tough talk at home, higher prices at the store.' },
      { t: 'Open negotiations', fx: { e: 2, d: 4, a: -1 }, r: 'Talks begin in Geneva next month.' },
      { t: 'Help farmers find new buyers', fx: { e: 1, d: 1, a: 2 }, r: 'Soybeans are heading to new markets.' } ] },
  { id: 'brussels', kind: 'diplomacy', city: 'Brussels', title: 'Emergency NATO summit',
    text: 'NATO allies are meeting in Brussels and asking whether America will increase its commitment.',
    choices: [
      { t: 'Attend in person and pledge support', fx: { d: 7, s: 4, e: -3 }, r: 'Allies applauded your speech.' },
      { t: 'Send the Vice President', fx: { d: -1, s: 1 }, r: 'Allies noticed you weren’t there.' },
      { t: 'Demand allies pay more', fx: { d: -4, a: 3, e: 1 }, r: 'Some allies agreed. Others are fuming.' } ] },
  { id: 'london', kind: 'call', city: 'London', title: 'British Prime Minister on the line',
    text: 'The UK wants to coordinate on sanctions and a new tech partnership.',
    choices: [
      { t: 'Call right now', fx: { d: 5, s: 2 }, r: 'The special relationship is in good shape.',
        night: { fx: { d: -3 }, r: 'It was the middle of the night in London. Very un-British of you.' } },
      { t: 'Send a letter instead', fx: { d: 1 }, r: 'Polite, but a bit cold.' } ] },
  { id: 'moscow', kind: 'security', city: 'Moscow', title: 'Warships near Alaska',
    text: 'Russian warships are holding drills close to US waters in the Bering Sea.',
    choices: [
      { t: 'Send the Navy to shadow them', fx: { s: 5, d: -3, e: -2 }, r: 'The ships left after a tense week.' },
      { t: 'Open a hotline to Moscow', fx: { d: 3, s: 1, a: -2 }, r: 'Tensions cooled. Critics call it weak.' } ] },
  { id: 'kyiv', kind: 'diplomacy', city: 'Kyiv', title: 'Ukraine asks for aid',
    text: 'Ukraine is requesting more aid to rebuild power plants before winter.',
    choices: [
      { t: 'Approve a large aid package', fx: { d: 6, s: 2, e: -4, a: -1 }, r: 'Lights stay on in Kyiv this winter.' },
      { t: 'Ask Europe to lead', fx: { d: 1, e: 1 }, r: 'Europe stepped up, slowly.' } ] },
  { id: 'mexico', kind: 'diplomacy', city: 'Mexico City', title: 'Border and trade talks',
    text: 'Mexico’s President proposes a joint plan on border security and trade.',
    choices: [
      { t: 'Sign a joint plan', fx: { d: 5, e: 3, s: 2, a: -1 }, r: 'Trucks are moving faster at the border.' },
      { t: 'Threaten tariffs', fx: { a: 3, e: -4, d: -5 }, r: 'Avocado prices just doubled.' } ] },
  { id: 'amazon', kind: 'fire', city: 'Manaus', title: 'Amazon fires spreading',
    text: 'Fires are burning across the Amazon rainforest. Brazil is asking for help.',
    choices: [
      { t: 'Send firefighting aircraft', fx: { d: 5, e: -2, a: 2 }, r: 'Brazil thanks you for the help.' },
      { t: 'Fund a rainforest protection deal', fx: { d: 4, e: -3, a: 1 }, r: 'A new deal protects millions of acres.' },
      { t: 'Not our problem', fx: { d: -5 }, r: 'The world noticed.' } ] },
  { id: 'lagos', kind: 'money', city: 'Lagos', title: 'African tech summit invite',
    text: 'Nigeria invites America to invest in Africa’s fastest-growing tech hub.',
    choices: [
      { t: 'Lead a trade delegation', fx: { e: 4, d: 4, a: -1 }, r: 'Billions in new deals were signed.' },
      { t: 'Decline', fx: { d: -3 }, r: 'Rivals filled the gap.' } ] },
  { id: 'delhi', kind: 'call', city: 'New Delhi', title: 'India wants a climate partnership',
    text: 'India’s Prime Minister wants to discuss solar power and clean energy.',
    choices: [
      { t: 'Call right now', fx: { d: 5, e: 2 }, r: 'A solar partnership is announced.',
        night: { fx: { d: -3 }, r: 'It was past midnight in New Delhi. The call did not go well.' } },
      { t: 'Schedule for their daytime', fx: { d: 3, e: 1 }, r: 'Talks are on track.' } ] },
  { id: 'sydney', kind: 'security', city: 'Sydney', title: 'Pacific alliance offer',
    text: 'Australia proposes a new submarine and defense partnership in the Pacific.',
    choices: [
      { t: 'Sign the partnership', fx: { s: 6, d: 3, e: -3 }, r: 'Shipyards are hiring.' },
      { t: 'Hold off', fx: { d: -2 }, r: 'Australia is looking elsewhere.' } ] },
  { id: 'missile', kind: 'security', city: 'Pyongyang', title: 'Missile test over the sea',
    text: 'North Korea launched a missile into the Sea of Japan. Seoul and Tokyo are alarmed.',
    choices: [
      { t: 'New sanctions with allies', fx: { s: 3, d: 3 }, r: 'Allies stand together.' },
      { t: 'Offer a summit', fx: { d: 2, a: -3, s: -1 }, r: 'Bold move. Critics are skeptical.' },
      { t: 'Move an aircraft carrier', fx: { s: 5, d: -2, e: -2 }, r: 'A show of strength in the Pacific.' } ] },
  { id: 'antarctica', kind: 'science', city: 'McMurdo Station', title: 'Ice shelf cracking',
    text: 'Scientists at McMurdo report a huge crack in an Antarctic ice shelf.',
    choices: [
      { t: 'Fund more climate research', fx: { d: 3, e: -2, a: 2 }, r: 'New satellites will track the ice.' },
      { t: 'Cut the research budget', fx: { e: 2, d: -3, a: -2 }, r: 'Scientists are protesting.' } ] },
  { id: 'geneva', kind: 'science', city: 'Geneva', title: 'New virus outbreak',
    text: 'The World Health Organization warns a new flu strain is spreading in several countries.',
    choices: [
      { t: 'Fund vaccines and testing', fx: { s: 4, d: 3, e: -3 }, r: 'Vaccines were ready in record time.' },
      { t: 'Restrict travel', fx: { s: 3, e: -4, d: -3 }, r: 'Airlines are furious.' },
      { t: 'Wait and see', fx: { s: -6, a: -4 }, r: 'Cases are rising at home.' } ] },
  { id: 'panama', kind: 'money', city: 'Panama City', title: 'Panama Canal drought',
    text: 'Low water levels mean ships are stuck waiting to cross the Panama Canal.',
    choices: [
      { t: 'Help fund a new reservoir', fx: { e: 3, d: 3, a: -1 }, r: 'Ships are moving again.' },
      { t: 'Reroute shipping', fx: { e: -3 }, r: 'Shipping costs went up.' } ] },
  { id: 'somalia', kind: 'security', city: 'Mogadishu', title: 'Pirates seize a cargo ship',
    text: 'Pirates hijacked a cargo ship with 20 crew off the Horn of Africa, including two Americans.',
    choices: [
      { t: 'Navy rescue mission', fx: { s: 5, a: 5 }, r: 'All crew rescued safely.' },
      { t: 'Negotiate', fx: { s: -2, a: -1, e: -1 }, r: 'Crew released after weeks of talks.' } ] },
  { id: 'capetown', kind: 'storm', city: 'Cape Town', title: 'Cape Town water crisis',
    text: 'Cape Town is weeks from running out of water and asks for technical help.',
    choices: [
      { t: 'Send engineers', fx: { d: 4, e: -1 }, r: 'A desalination plant is being built.' },
      { t: 'Offer sympathy', fx: { d: -1 }, r: 'Thoughts and prayers.' } ] },
  { id: 'tsunami', kind: 'storm', city: 'Jakarta', title: 'Tsunami in Indonesia',
    text: 'An undersea earthquake caused a tsunami along Indonesia’s coast. Thousands need help.',
    choices: [
      { t: 'Send the Navy with aid', fx: { d: 6, s: 1, e: -3 }, r: 'US ships delivered food and water within days.' },
      { t: 'Donate money', fx: { d: 3, e: -2 }, r: 'Aid groups welcome the funds.' } ] },
  { id: 'volcano', kind: 'storm', city: 'Reykjavík', title: 'Volcano grounds flights',
    text: 'An Icelandic volcano is spewing ash across the Atlantic. Flights to Europe are canceled.',
    choices: [
      { t: 'Help stranded travelers', fx: { a: 4, e: -2 }, r: 'Military planes are bringing Americans home.' },
      { t: 'Wait for it to clear', fx: { e: -3, a: -2 }, r: 'Airports are packed.' } ] },
  { id: 'paris', kind: 'diplomacy', city: 'Paris', title: 'Climate summit in Paris',
    text: 'World leaders are meeting in Paris to agree on new emissions targets.',
    choices: [
      { t: 'Sign ambitious targets', fx: { d: 7, e: -3, a: 1 }, r: 'America is leading on climate.' },
      { t: 'Sign modest targets', fx: { d: 2 }, r: 'A cautious deal.' },
      { t: 'Walk out', fx: { d: -7, e: 2, a: 1 }, r: 'Headlines around the world.' } ] },
  { id: 'gulf', kind: 'security', city: 'Dubai', title: 'Oil tanker attacked',
    text: 'A tanker was attacked in the Gulf. Oil prices are jumping.',
    choices: [
      { t: 'Escort tankers with the Navy', fx: { s: 4, e: 2, d: -1 }, r: 'Shipping lanes are open.' },
      { t: 'Release the oil reserve', fx: { e: 3, s: -1 }, r: 'Gas prices steadied.' } ] },
  { id: 'seoul', kind: 'call', city: 'Seoul', title: 'South Korea’s President calls',
    text: 'South Korea wants to talk about the missile threat and a battery factory deal.',
    choices: [
      { t: 'Call right now', fx: { d: 5, e: 2, s: 1 }, r: 'Allies aligned and a factory deal signed.',
        night: { fx: { d: -3 }, r: 'It was the middle of the night in Seoul. Not great.' } },
      { t: 'Schedule for their morning', fx: { d: 3, e: 1 }, r: 'A productive call.' } ] },
  { id: 'canada', kind: 'diplomacy', city: 'Ottawa', lat: 45.42, lon: -75.70, tz: 'America/Toronto', country: 'Canada', title: 'Lumber dispute with Canada',
    text: 'Canada and the US are fighting over lumber prices again.',
    choices: [
      { t: 'Cut a deal', fx: { e: 3, d: 4, a: -1 }, r: 'Home builders are happy.' },
      { t: 'Protect US lumber mills', fx: { a: 2, d: -3, e: -1 }, r: 'Canada is not amused.' } ] },
  { id: 'chicago', kind: 'people', city: 'Chicago', title: 'Teachers’ strike spreads',
    text: 'Teachers in Chicago and other cities are striking for better pay.',
    choices: [
      { t: 'Back a federal education fund', fx: { a: 5, e: -3 }, r: 'Schools reopen with higher pay.' },
      { t: 'Stay neutral', fx: { a: -3 }, r: 'Parents are frustrated.' } ] }
];
