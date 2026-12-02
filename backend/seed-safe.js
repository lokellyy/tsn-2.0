/**
 * Safe seed script — adds demo users/posts WITHOUT wiping the database.
 * Then connects every non-demo account (your new account) to all demo users.
 *
 * Usage: node seed-safe.js
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import User from './src/models/User.js';
import Post from './src/models/Post.js';
import Story from './src/models/Story.js';
import Reel from './src/models/Reel.js';
import Event from './src/models/Event.js';
import Conversation from './src/models/Conversation.js';
import Message from './src/models/Message.js';
import Match from './src/models/Match.js';
import { locationUpdate, LOCATION_TTL_HOURS } from './src/services/location.js';
import { QUESTIONNAIRE } from './src/services/matching.js';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });
await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/tsn');
console.log('Connected to MongoDB');

const DEMO_USERNAMES = [
  'demo','jordanwu','taylorblake','miafontes','marcosdiaz','zorawalker',
  'jamielee','caseykim','lukeevans','ellabright','sampark','alexmorgan',
  'rileychen','devpatel','noahbrenner','priyasharma',
];

const pw = await bcrypt.hash('password123', 10);

const usersData = [
  { username:'demo',        email:'demo@tsn.example',    displayName:'Demo User',       bio:'This is the demo account 👋 Try it out!',                          avatar:'https://i.pravatar.cc/150?img=3',  headline:'Software Engineer',        company:'TSN',                industry:'Technology',        skills:['React','Node.js','Design'],            matchingProfile:{ questionnaireDone:false, interests:['Tech','Music','Travel'],            lookingFor:'all'          } },
  { username:'jordanwu',    email:'jordan@tsn.example',  displayName:'Jordan Wu',       bio:'Designer by day, DJ by night 🎨🎵 Creative soul looking for someone who appreciates both art and a good beat', avatar:'https://i.pravatar.cc/150?img=15', headline:'Senior Product Designer', company:'Adobe',              industry:'Design',            skills:['UI/UX','Figma','Motion Design'],        matchingProfile:{ questionnaireDone:true, interests:['Music','Art','Gaming','Travel'],      lookingFor:'dating',        values:['creativity','fun','independence'] } },
  { username:'taylorblake', email:'taylor@tsn.example',  displayName:'Taylor Blake',    bio:'Music producer & songwriter 🎵 Making beats in LA — looking for someone to share the quiet moments between the loud ones', avatar:'https://i.pravatar.cc/150?img=30', headline:'Music Producer',   company:'Independent',        industry:'Music',             skills:['Production','Songwriting','Mixing'],    matchingProfile:{ questionnaireDone:true, interests:['Music','Art','Travel','Food'],        lookingFor:'dating',        values:['passion','creativity','loyalty'] } },
  { username:'miafontes',   email:'mia@tsn.example',     displayName:'Mia Fontes',      bio:'ER doctor by day, home baker by night 🏥🍰 I save lives and make sourdough. Looking for someone grounded and kind', avatar:'https://i.pravatar.cc/150?img=47', headline:'Emergency Physician', company:'NYC Health',        industry:'Healthcare',        skills:['Medicine','Research','Baking'],          matchingProfile:{ questionnaireDone:true, interests:['Food','Fitness','Books','Travel'],    lookingFor:'dating',        values:['kindness','ambition','humor'] } },
  { username:'marcosdiaz',  email:'marcos@tsn.example',  displayName:'Marcos Diaz',     bio:'Pro soccer player ⚽ I work hard and play harder. Looking for someone adventurous who can keep up 😄',        avatar:'https://i.pravatar.cc/150?img=57', headline:'Professional Footballer', company:'Red Bulls NYC',  industry:'Sports',            skills:['Soccer','Fitness','Leadership'],          matchingProfile:{ questionnaireDone:true, interests:['Fitness','Travel','Food','Music'],    lookingFor:'dating',        values:['loyalty','adventure','health'] } },
  { username:'zorawalker',  email:'zora@tsn.example',    displayName:'Zora Walker',     bio:'Visual artist & muralist 🎨 Find my work across Brooklyn walls — and maybe find me at a gallery opening',      avatar:'https://i.pravatar.cc/150?img=49', headline:'Muralist & Visual Artist', company:'Freelance',    industry:'Fine Arts',         skills:['Painting','Illustration','Spray Art'],   matchingProfile:{ questionnaireDone:true, interests:['Art','Music','Travel','Food'],        lookingFor:'all',           values:['creativity','freedom','authenticity'] } },
  { username:'jamielee',    email:'jamie@tsn.example',   displayName:'Jamie Lee',       bio:'Photographer & traveler 📸 Always down for a spontaneous road trip or a chill coffee catch-up',             avatar:'https://i.pravatar.cc/150?img=5',  headline:'Freelance Photographer',   company:'Self',              industry:'Creative Arts',     skills:['Photography','Editing','Lightroom'],     matchingProfile:{ questionnaireDone:true, interests:['Travel','Art','Food','Nature'],       lookingFor:'friends',       values:['adventure','creativity','loyalty'] } },
  { username:'caseykim',    email:'casey@tsn.example',   displayName:'Casey Kim',       bio:'Book lover, coffee addict ☕📚 Always exploring new neighborhoods. Best friend material fr',                  avatar:'https://i.pravatar.cc/150?img=20', headline:'Content Writer',           company:'Medium',            industry:'Media',             skills:['Writing','Editing','SEO'],               matchingProfile:{ questionnaireDone:true, interests:['Books','Music','Travel','Art'],       lookingFor:'friends',       values:['humor','kindness','curiosity'] } },
  { username:'lukeevans',   email:'luke@tsn.example',    displayName:'Luke Evans',      bio:'History teacher & stand-up comic 😂 I will make you laugh and then quiz you on the French Revolution',       avatar:'https://i.pravatar.cc/150?img=53', headline:'History Teacher',          company:'Brooklyn Academy',  industry:'Education',         skills:['Teaching','Public Speaking','Comedy'],   matchingProfile:{ questionnaireDone:true, interests:['Books','Gaming','Music','Travel'],    lookingFor:'friends',       values:['humor','loyalty','fun'] } },
  { username:'ellabright',  email:'ella@tsn.example',    displayName:'Ella Bright',     bio:'Coffee entrepreneur ☕ Opening my third location soon. Always up for trying new cafes and chatting life',    avatar:'https://i.pravatar.cc/150?img=41', headline:'Founder, Bright Roasts',   company:'Bright Roasts',     industry:'Food & Beverage',   skills:['Hospitality','Roasting','Business'],     matchingProfile:{ questionnaireDone:true, interests:['Food','Art','Travel','Music'],        lookingFor:'friends',       values:['ambition','warmth','creativity'] } },
  { username:'sampark',     email:'sam@tsn.example',     displayName:'Sam Park',        bio:'Head Chef & food blogger 🍳 Life is too short for bad food. Come eat with me sometime',                     avatar:'https://i.pravatar.cc/150?img=12', headline:'Head Chef',                company:'Harvest',           industry:'Food & Beverage',   skills:['Cooking','Photography','Plating'],       matchingProfile:{ questionnaireDone:true, interests:['Food','Travel','Art','Music'],        lookingFor:'all',           values:['passion','creativity','warmth'] } },
  { username:'alexmorgan',  email:'alex@tsn.example',    displayName:'Alex Morgan',     bio:'Fitness coach 💪 I will push you past your limits in the gym and be your biggest hype person outside it',  avatar:'https://i.pravatar.cc/150?img=25', headline:'Personal Trainer',         company:'FitLife Studio',    industry:'Health & Fitness',  skills:['Fitness','Nutrition','Coaching'],         matchingProfile:{ questionnaireDone:true, interests:['Fitness','Nature','Food','Travel'],   lookingFor:'all',           values:['health','discipline','loyalty'] } },
  { username:'rileychen',   email:'riley@tsn.example',   displayName:'Riley Chen',      bio:'Founder & CEO 🚀 Building TechFlow. I talk startups, strategy, and occasionally complain about sleep deprivation', avatar:'https://i.pravatar.cc/150?img=9', headline:'CEO at TechFlow',        company:'TechFlow',          industry:'Technology',        skills:['Leadership','Strategy','Python'],         matchingProfile:{ questionnaireDone:true, interests:['Tech','Books','Fitness','Travel'],    lookingFor:'professional',  values:['ambition','integrity','growth'] } },
  { username:'devpatel',    email:'dev@tsn.example',     displayName:'Dev Patel',       bio:'ML engineer at DeepMind 🤖 Trying to make AI actually useful. Always happy to talk shop or collaborate',   avatar:'https://i.pravatar.cc/150?img=59', headline:'ML Engineer',              company:'DeepMind',          industry:'Technology',        skills:['Python','ML','TensorFlow'],               matchingProfile:{ questionnaireDone:true, interests:['Tech','Photography','Books','Gaming'],lookingFor:'professional',  values:['curiosity','growth','integrity'] } },
  { username:'noahbrenner', email:'noah@tsn.example',    displayName:'Noah Brenner',    bio:'Lead Architect 🏛️ Designing buildings that outlast us. Open to collabs with creatives and technologists',  avatar:'https://i.pravatar.cc/150?img=51', headline:'Lead Architect',           company:'Studio Bren',       industry:'Architecture',      skills:['AutoCAD','Revit','Sketching'],             matchingProfile:{ questionnaireDone:true, interests:['Art','Travel','Tech','Books'],        lookingFor:'all',           values:['creativity','precision','vision'] } },
  { username:'priyasharma', email:'priya@tsn.example',   displayName:'Priya Sharma',    bio:'Civil rights attorney ⚖️ Dog mom 🐕 Chai obsessed. Looking to connect with driven, values-aligned people',  avatar:'https://i.pravatar.cc/150?img=44', headline:'Civil Rights Attorney',    company:'Sharma & Associates',industry:'Legal',            skills:['Litigation','Research','Writing'],         matchingProfile:{ questionnaireDone:true, interests:['Books','Travel','Fitness','Art'],     lookingFor:'all',           values:['justice','integrity','ambition'] } },
];

// ── 1. Insert demo users (skip any that already exist) ──────────────────────
const insertedUsers = {};
let created = 0;
for (const data of usersData) {
  const existing = await User.findOne({ username: data.username });
  if (existing) {
    insertedUsers[data.username] = existing;
  } else {
    // insertMany skips the model's save hook. `pw` is already hashed, and
    // User.create would hash it a second time so nobody could log in.
    const [user] = await User.insertMany([{ ...data, password: pw, isVerified: true }]);
    insertedUsers[data.username] = user;
    created++;
  }
}
console.log(`Demo users: ${created} created, ${usersData.length - created} already existed`);

const [demo, jordan, taylor, mia, marcos, zora, jamie, casey, luke, ella, sam, alex, riley, dev, noah, priya] =
  DEMO_USERNAMES.map((u) => insertedUsers[u]);

// ── 1b. Questionnaire answers for demo users (fixed per user, so re-runs match) ──
for (const [i, username] of DEMO_USERNAMES.entries()) {
  if (username === 'demo') continue; // leave the demo account's quiz for you to take
  const answers = Object.fromEntries(
    QUESTIONNAIRE.map((q, qi) => [q.id, q.options[(i * 7 + qi * 3 + (i % 3) * qi) % q.options.length]])
  );
  await User.updateOne({ username }, { 'matchingProfile.questionnaireAnswers': answers });
}

// ── 2. Set up follow/friend graph between demo users (idempotent) ────────────
const demoFollows = [
  [demo,jamie],[demo,riley],[demo,sam],[demo,jordan],[demo,casey],[demo,mia],[demo,noah],[demo,marcos],
  [jamie,demo],[jamie,riley],[riley,demo],[riley,jordan],[riley,dev],
  [sam,demo],[sam,casey],[jordan,demo],[jordan,taylor],[jordan,zora],
  [casey,demo],[casey,jamie],[alex,demo],[taylor,jordan],[mia,demo],[mia,priya],
  [noah,demo],[noah,zora],[priya,demo],[luke,demo],[luke,casey],
  [zora,jordan],[zora,noah],[marcos,demo],[marcos,alex],[ella,demo],[ella,sam],[dev,riley],[dev,demo],
];
for (const [a, b] of demoFollows) {
  await User.findByIdAndUpdate(a._id, { $addToSet: { following: b._id } });
  await User.findByIdAndUpdate(b._id, { $addToSet: { followers: a._id } });
}
for (const [a, b] of [[demo,jamie],[demo,riley],[demo,sam],[demo,jordan],[demo,mia],[demo,noah]]) {
  await User.findByIdAndUpdate(a._id, { $addToSet: { friends: b._id } });
  await User.findByIdAndUpdate(b._id, { $addToSet: { friends: a._id } });
}
console.log('Demo follow/friend graph set');

// ── 3. Insert demo posts if none exist yet ───────────────────────────────────
const existingPostCount = await Post.countDocuments({ author: { $in: Object.values(insertedUsers).map(u => u._id) } });

if (existingPostCount === 0) {
  const imgs = n => `https://picsum.photos/seed/post${n}/600/400`;
  await Post.insertMany([
    { author:jamie._id,  type:'post',  caption:"Golden hour hits different when you're in the mountains 🏔️ Absolutely breathtaking views today #travel #nature #mountains #photography", media:[{url:imgs(1),type:'image'}], hashtags:['travel','nature','mountains','photography'], visibility:'public', likes:[demo._id,riley._id,sam._id,casey._id] },
    { author:riley._id,  type:'post',  caption:'Just launched TechFlow 2.0! 🚀 Six months of late nights finally paid off. Thank you to everyone who believed in us #startup #tech #launch', media:[{url:imgs(2),type:'image'}], hashtags:['startup','tech','launch'], visibility:'public', likes:[demo._id,jordan._id,alex._id,taylor._id,jamie._id] },
    { author:sam._id,    type:'post',  caption:'Sunday brunch done right ☕️ New menu dropping next week at Harvest — you wont want to miss it 🍳 #foodie #brunch #chef', media:[{url:imgs(3),type:'image'}], hashtags:['foodie','brunch','chef'], visibility:'public', likes:[demo._id,casey._id,jamie._id] },
    { author:jordan._id, type:'post',  caption:'NYC never sleeps and neither do I 😅 Shot this at 3am after finishing a client project. The city is magical at night 🌃 #nyc #photography', media:[{url:imgs(4),type:'image'}], hashtags:['nyc','photography','design'], visibility:'public', likes:[demo._id,riley._id,taylor._id,jamie._id,sam._id] },
    { author:casey._id,  type:'post',  caption:'Reading in Central Park on a Sunday. This is what happiness looks like 📚☀️ DM me for the book rec! #books #reading #weekend', media:[{url:imgs(5),type:'image'}], hashtags:['books','reading','weekend'], visibility:'public', likes:[demo._id,jamie._id,riley._id] },
    { author:alex._id,   type:'post',  caption:'Morning workout complete 💪 5am club is no joke but the energy for the rest of the day is unmatched #fitness #gym #motivation', media:[{url:imgs(6),type:'image'}], hashtags:['fitness','gym','motivation'], visibility:'public', likes:[demo._id,jordan._id,riley._id] },
    { author:taylor._id, type:'post',  caption:'New track dropping Friday 🎵 Been working on this one for 3 months. Stay tuned! #music #producer #newmusic', media:[{url:imgs(7),type:'image'}], hashtags:['music','producer','newmusic'], visibility:'public', likes:[demo._id,jordan._id,casey._id] },
    { author:jamie._id,  type:'post',  caption:'Street photography in Tokyo 🗼 There is something magical about capturing candid moments in a city you dont speak the language #tokyo #travel', media:[{url:imgs(8),type:'image'}], hashtags:['tokyo','travel','streetphotography'], visibility:'public', likes:[demo._id,casey._id,alex._id] },
    { author:mia._id,    type:'post',  caption:'48-hour shift done 😮‍💨 Grateful for my team every single day. Healthcare workers are superheroes 🏥 #medicine #healthcare #grateful', media:[{url:imgs(9),type:'image'}], hashtags:['medicine','healthcare','grateful'], visibility:'public', likes:[demo._id,priya._id,casey._id,jamie._id] },
    { author:noah._id,   type:'post',  caption:"Just broke ground on our biggest project yet 🏛️ Can't share details but Chicago's skyline is about to get more interesting #architecture #design", media:[{url:imgs(10),type:'image'}], hashtags:['architecture','design','chicago'], visibility:'public', likes:[demo._id,jordan._id,zora._id] },
    { author:zora._id,   type:'post',  caption:'Finished the Bushwick mural today 🎨 800 square feet of pure joy. Thank you to the whole community for the love #art #mural #brooklyn', media:[{url:imgs(11),type:'image'}], hashtags:['art','mural','brooklyn'], visibility:'public', likes:[demo._id,noah._id,jordan._id,jamie._id,casey._id] },
    { author:marcos._id, type:'post',  caption:'Hat trick last night 🎯⚽ This city gives me energy like nowhere else. Red Bulls till I die #soccer #nyc #redbulls', media:[{url:imgs(12),type:'image'}], hashtags:['soccer','nyc','redbulls'], visibility:'public', likes:[demo._id,alex._id,riley._id] },
    { author:ella._id,   type:'post',  caption:'The secret to our new single origin? Patience ☕ Roasted this batch for 11 minutes. Nuttier than anything I have ever tasted. #coffee #smallbusiness', media:[{url:imgs(13),type:'image'}], hashtags:['coffee','smallbusiness','brightroasts'], visibility:'public', likes:[demo._id,sam._id,casey._id,mia._id] },
    { author:dev._id,    type:'post',  caption:'Fine-tuned a model today that can caption photos better than most humans. Wild times we live in 🤖 #ml #ai #tech', media:[{url:imgs(14),type:'image'}], hashtags:['ml','ai','tech'], visibility:'public', likes:[demo._id,riley._id,noah._id] },
    { author:riley._id,  type:'tweet', text:"Hot take: the best startup advice is to just start. Analysis paralysis kills more ideas than failure ever will.", visibility:'public', likes:[demo._id,alex._id,jordan._id,dev._id] },
    { author:jordan._id, type:'tweet', text:"Design tip: white space is not empty space. It's breathing room for your content. Use it generously 🎨", visibility:'public', likes:[demo._id,riley._id,noah._id] },
    { author:sam._id,    type:'tweet', text:"PSA: if a restaurant's menu has more than 2 pages, the food is probably mid. Fight me on this.", visibility:'public', likes:[demo._id,casey._id,taylor._id,jamie._id,ella._id] },
    { author:priya._id,  type:'tweet', text:"Reminder that knowing your rights is a superpower. I teach one new legal fact on here every week. Save this and DM me questions. ⚖️", visibility:'public', likes:[demo._id,mia._id,casey._id] },
    { author:luke._id,   type:'tweet', text:"Student asked me why we study history. I said 'so we can laugh at the same mistakes with better WiFi.' Got a detention slip.", visibility:'public', likes:[demo._id,casey._id,jamie._id,ella._id] },
    { author:mia._id,    type:'tweet', text:"You will not believe the number of people who come into the ER because of TikTok health trends. PLEASE just go to sleep and drink water.", visibility:'public', likes:[demo._id,priya._id,alex._id,casey._id] },
    { author:dev._id,    type:'tweet', text:"GPT-5 dropped and I still can't get my roomba to stop attacking my chair legs. Technology is a lie.", visibility:'public', likes:[demo._id,riley._id,luke._id,jordan._id] },
  ]);
  console.log('Demo posts created');
} else {
  console.log(`Posts already exist (${existingPostCount} found), skipping`);
}

// ── 4. Insert stories if none exist ─────────────────────────────────────────
const storyCount = await (await import('./src/models/Story.js')).default.countDocuments({});
if (storyCount === 0) {
  const Story = (await import('./src/models/Story.js')).default;
  await Story.insertMany([
    { author:jamie._id,  items:[{ url:'https://picsum.photos/seed/story1/400/700', type:'image', duration:5000 }], expiresAt:new Date(Date.now()+24*3600*1000) },
    { author:riley._id,  items:[{ url:'https://picsum.photos/seed/story2/400/700', type:'image', duration:5000 }], expiresAt:new Date(Date.now()+24*3600*1000) },
    { author:sam._id,    items:[{ url:'https://picsum.photos/seed/story3/400/700', type:'image', duration:5000 }], expiresAt:new Date(Date.now()+24*3600*1000) },
    { author:jordan._id, items:[{ url:'https://picsum.photos/seed/story4/400/700', type:'image', duration:5000 }], expiresAt:new Date(Date.now()+24*3600*1000) },
    { author:casey._id,  items:[{ url:'https://picsum.photos/seed/story5/400/700', type:'image', duration:5000 }], expiresAt:new Date(Date.now()+24*3600*1000) },
    { author:mia._id,    items:[{ url:'https://picsum.photos/seed/story6/400/700', type:'image', duration:5000 }], expiresAt:new Date(Date.now()+24*3600*1000) },
    { author:zora._id,   items:[{ url:'https://picsum.photos/seed/story7/400/700', type:'image', duration:5000 }], expiresAt:new Date(Date.now()+24*3600*1000) },
    { author:ella._id,   items:[{ url:'https://picsum.photos/seed/story8/400/700', type:'image', duration:5000 }], expiresAt:new Date(Date.now()+24*3600*1000) },
  ]);
  console.log('Demo stories created');
}

// ── 5. Connect your account(s) to all demo users ─────────────────────────────
const yourAccounts = await User.find({ username: { $nin: DEMO_USERNAMES } });

if (yourAccounts.length === 0) {
  console.log('No non-demo accounts found to connect');
} else {
  for (const yourUser of yourAccounts) {
    let connected = 0;
    for (const demoUser of Object.values(insertedUsers)) {
      const alreadyFollowing = demoUser.followers.some(id => id.toString() === yourUser._id.toString());
      if (!alreadyFollowing) {
        await User.findByIdAndUpdate(demoUser._id, { $addToSet: { followers: yourUser._id } });
        await User.findByIdAndUpdate(yourUser._id, { $addToSet: { following: demoUser._id } });
        connected++;
      }
    }
    console.log(`@${yourUser.username} → now following ${connected} new demo users`);
  }
}

// ── 6. Reels ─────────────────────────────────────────────────────────────────
const reelCount = await Reel.countDocuments({});
if (reelCount === 0) {
  await Reel.insertMany([
    { author:jordan._id, videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',      thumbnailUrl:'https://picsum.photos/seed/reel1/400/700', caption:'When the beat drops 🔥 #dance #viral #music',           hashtags:['dance','viral','music'],     views:48200, likes:[demo._id,riley._id,sam._id,casey._id] },
    { author:sam._id,    videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',    thumbnailUrl:'https://picsum.photos/seed/reel2/400/700', caption:'5 min pasta that will change your life 🍝 #food',        hashtags:['food','cooking','recipe'],   views:31500, likes:[demo._id,casey._id,jordan._id,ella._id] },
    { author:alex._id,   videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',   thumbnailUrl:'https://picsum.photos/seed/reel3/400/700', caption:'Morning workout routine 💪 #fitness #gym',               hashtags:['fitness','gym','workout'],   views:89000, likes:[demo._id,riley._id,jordan._id,jamie._id,marcos._id] },
    { author:taylor._id, videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',  thumbnailUrl:'https://picsum.photos/seed/reel4/400/700', caption:'Studio session 🎵 New track Friday! #music #producer',    hashtags:['music','producer'],          views:22100, likes:[demo._id,casey._id] },
    { author:zora._id,   videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',      thumbnailUrl:'https://picsum.photos/seed/reel5/400/700', caption:'Time-lapse of the Bushwick mural 🎨 #art #timelapse',    hashtags:['art','timelapse','mural'],   views:67300, likes:[demo._id,noah._id,jordan._id,jamie._id] },
    { author:marcos._id, videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4', thumbnailUrl:'https://picsum.photos/seed/reel6/400/700', caption:'Training highlights ⚽🔥 #soccer #redbulls #skills',      hashtags:['soccer','fitness','sports'], views:104500, likes:[demo._id,alex._id,riley._id,casey._id] },
  ]);
  console.log('Reels created');
} else {
  console.log(`Reels already exist (${reelCount}), skipping`);
}

// ── 7. Events ────────────────────────────────────────────────────────────────
const eventCount = await Event.countDocuments({});
if (eventCount === 0) {
  const now = Date.now();
  const d = (days, hour = 20) => new Date(now + days * 24 * 3600 * 1000 + (hour - 20) * 3600 * 1000);
  await Event.insertMany([
    { creator:jordan._id, title:'Rooftop Summer Party',            description:'DJ sets, craft cocktails, and skyline views. 21+ only. Smart casual.',                                                                    category:'party',      startDate:d(0,21),  location:{ type:'Point', coordinates:[-73.989,40.745], venue:'The Sky Lounge',             address:'230 5th Ave',                 city:'New York'  }, coverImage:'https://picsum.photos/seed/ev1/600/300',  attendees:[{user:jordan._id,status:'going'},{user:demo._id,status:'going'},{user:riley._id,status:'interested'},{user:casey._id,status:'going'},{user:sam._id,status:'interested'},{user:taylor._id,status:'going'}],   visibility:'public' },
    { creator:ella._id,   title:'Bright Roasts Late Night Pop-up', description:'Midnight coffee tasting. Free espresso shots, pastries, good vibes only.',                                                               category:'food',       startDate:d(0,22),  location:{ type:'Point', coordinates:[-73.957,40.718], venue:'Bright Roasts Williamsburg',   address:'154 Bedford Ave',             city:'Brooklyn'  }, coverImage:'https://picsum.photos/seed/ev2/600/300',  attendees:[{user:ella._id,status:'going'},{user:sam._id,status:'going'},{user:casey._id,status:'interested'},{user:demo._id,status:'interested'}],                                                                           visibility:'public' },
    { creator:riley._id,  title:'Tech & Startup Networking Night', description:'Mingle with founders, engineers, and investors. Pitch your idea or just make friends in the industry.',                                  category:'networking', startDate:d(1,18),  location:{ type:'Point', coordinates:[-74.003,40.728], venue:'WeWork SoHo',                  address:'175 Varick St',               city:'New York'  }, coverImage:'https://picsum.photos/seed/ev3/600/300',  attendees:[{user:riley._id,status:'going'},{user:demo._id,status:'interested'},{user:alex._id,status:'going'},{user:jordan._id,status:'going'},{user:dev._id,status:'going'},{user:noah._id,status:'interested'}],        maxAttendees:150, visibility:'public' },
    { creator:marcos._id, title:'Soccer Skills Clinic',            description:'Pro tips from a Red Bulls player. Open to all levels. Bring your cleats!',                                                               category:'sports',     startDate:d(1,10),  location:{ type:'Point', coordinates:[-74.010,40.729], venue:'Pier 40 Soccer Fields',        address:'Pier 40, Hudson River Park',  city:'New York'  }, coverImage:'https://picsum.photos/seed/ev4/600/300',  attendees:[{user:marcos._id,status:'going'},{user:alex._id,status:'going'},{user:demo._id,status:'interested'},{user:luke._id,status:'going'}],                                                                               maxAttendees:30,  visibility:'public' },
    { creator:taylor._id, title:'Live Jazz in the Park',           description:'Bring a blanket and enjoy live jazz. Food trucks on site. Free admission!',                                                              category:'music',      startDate:d(3,17),  location:{ type:'Point', coordinates:[-73.969,40.772], venue:'Central Park Bandshell',       address:'Central Park at 72nd St',     city:'New York'  }, coverImage:'https://picsum.photos/seed/ev5/600/300',  attendees:[{user:taylor._id,status:'going'},{user:casey._id,status:'going'},{user:jamie._id,status:'going'},{user:sam._id,status:'interested'},{user:demo._id,status:'interested'},{user:ella._id,status:'going'}],       visibility:'public' },
    { creator:sam._id,    title:'Brooklyn Street Food Festival',   description:'50+ vendors, live music, craft beer garden. Rain or shine. Free entry.',                                                                  category:'food',       startDate:d(4,12),  location:{ type:'Point', coordinates:[-73.997,40.699], venue:'Brooklyn Bridge Park',         address:'Pier 2, Brooklyn Bridge Park', city:'Brooklyn'  }, coverImage:'https://picsum.photos/seed/ev6/600/300',  attendees:[{user:sam._id,status:'going'},{user:demo._id,status:'going'},{user:jamie._id,status:'going'},{user:casey._id,status:'going'},{user:alex._id,status:'going'},{user:ella._id,status:'going'}],                  visibility:'public' },
    { creator:priya._id,  title:'Know Your Rights Workshop',       description:'Free legal literacy: tenant rights, employment law, what to do if stopped by police.',                                                   category:'education',  startDate:d(4,18),  location:{ type:'Point', coordinates:[-73.968,40.672], venue:'Brooklyn Public Library',      address:'10 Grand Army Plaza',         city:'Brooklyn'  }, coverImage:'https://picsum.photos/seed/ev7/600/300',  attendees:[{user:priya._id,status:'going'},{user:demo._id,status:'interested'},{user:casey._id,status:'going'},{user:luke._id,status:'going'}],                                                                                visibility:'public' },
    { creator:zora._id,   title:'Bushwick Open Studios Art Walk',  description:'Explore 100+ studios across Bushwick. Free wine at select studios.',                                                                     category:'culture',    startDate:d(5,13),  location:{ type:'Point', coordinates:[-73.921,40.705], venue:'Bushwick Collective',          address:'Jefferson St & Wyckoff Ave',   city:'Brooklyn'  }, coverImage:'https://picsum.photos/seed/ev8/600/300',  attendees:[{user:zora._id,status:'going'},{user:noah._id,status:'going'},{user:jordan._id,status:'going'},{user:jamie._id,status:'interested'},{user:demo._id,status:'interested'}],                                          visibility:'public' },
    { creator:dev._id,    title:'AI & Machine Learning Meetup',    description:'Monthly ML meetup. Lightning talks, demos, open discussion. Pizza included.',                                                            category:'networking', startDate:d(5,19),  location:{ type:'Point', coordinates:[-74.005,40.742], venue:'Google NYC Office',            address:'111 8th Ave',                 city:'New York'  }, coverImage:'https://picsum.photos/seed/ev9/600/300',  attendees:[{user:dev._id,status:'going'},{user:riley._id,status:'going'},{user:demo._id,status:'interested'},{user:noah._id,status:'interested'}],                                                                             maxAttendees:80,  visibility:'public' },
    { creator:mia._id,    title:'5K Charity Run — City Health',    description:'Run through Central Park to fund free community clinics. All paces welcome.',                                                            category:'sports',     startDate:d(8,8),   location:{ type:'Point', coordinates:[-73.975,40.767], venue:'Central Park South Gate',      address:'59th St & 5th Ave',           city:'New York'  }, coverImage:'https://picsum.photos/seed/ev10/600/300', attendees:[{user:mia._id,status:'going'},{user:alex._id,status:'going'},{user:marcos._id,status:'going'},{user:demo._id,status:'going'},{user:priya._id,status:'interested'}],                                                 maxAttendees:500, visibility:'public' },
    { creator:luke._id,   title:'Stand-up Open Mic Night',         description:'15 performers, 5 minutes each. Come watch or try the mic yourself.',                                                                     category:'other',      startDate:d(8,20),  location:{ type:'Point', coordinates:[-74.000,40.730], venue:'The Comedy Cellar',            address:'117 Macdougal St',            city:'New York'  }, coverImage:'https://picsum.photos/seed/ev11/600/300', attendees:[{user:luke._id,status:'going'},{user:demo._id,status:'interested'},{user:casey._id,status:'going'},{user:jamie._id,status:'going'}],                                                                                  maxAttendees:60,  visibility:'public' },
    { creator:noah._id,   title:'Architecture Walking Tour: LES',  description:'Two-hour guided tour of the Lower East Side covering five centuries of architectural history.',                                          category:'education',  startDate:d(9,11),  location:{ type:'Point', coordinates:[-73.990,40.719], venue:'Tenement Museum',              address:'103 Orchard St',              city:'New York'  }, coverImage:'https://picsum.photos/seed/ev12/600/300', attendees:[{user:noah._id,status:'going'},{user:demo._id,status:'interested'},{user:zora._id,status:'going'}],                                                                                                                    maxAttendees:20,  visibility:'public' },
    { creator:jamie._id,  title:'Golden Hour Photo Walk',          description:'90-min photo walk through DUMBO at golden hour. All cameras welcome.',                                                                   category:'culture',    startDate:d(10,17), location:{ type:'Point', coordinates:[-73.989,40.703], venue:'DUMBO Archway',                address:'Front St & Washington St',    city:'Brooklyn'  }, coverImage:'https://picsum.photos/seed/ev13/600/300', attendees:[{user:jamie._id,status:'going'},{user:demo._id,status:'going'},{user:zora._id,status:'going'},{user:casey._id,status:'interested'}],                                                                                   maxAttendees:25,  visibility:'public' },
    { creator:alex._id,   title:'Group Workout — Sunrise Edition', description:'5am outdoor HIIT bootcamp in Central Park. Bring water and energy.',                                                                    category:'sports',     startDate:d(11,5),  location:{ type:'Point', coordinates:[-73.976,40.772], venue:'Central Park Sheep Meadow',    address:'Central Park West & 69th St', city:'New York'  }, coverImage:'https://picsum.photos/seed/ev14/600/300', attendees:[{user:alex._id,status:'going'},{user:marcos._id,status:'going'},{user:mia._id,status:'interested'},{user:demo._id,status:'interested'}],                                                                                visibility:'public' },
    { creator:taylor._id, title:'Studio Session & Listening Party',description:'Taylor dropping new material. 20 seats only. RSVP required. Drinks on the house.',                                                      category:'music',      startDate:d(12,19), location:{ type:'Point', coordinates:[-73.994,40.751], venue:'Electric Feel Studios',        address:'247 W 35th St',               city:'New York'  }, coverImage:'https://picsum.photos/seed/ev15/600/300', attendees:[{user:taylor._id,status:'going'},{user:jordan._id,status:'going'},{user:demo._id,status:'interested'},{user:casey._id,status:'interested'},{user:jamie._id,status:'going'}],                                          maxAttendees:20,  visibility:'public' },
  ]);
  console.log('Events created');
} else {
  console.log(`Events already exist (${eventCount}), skipping`);
}

// ── 8. Map — give demo users NYC locations ───────────────────────────────────
const nycLocations = [
  { id: demo._id,   coords: [-73.985, 40.758], city: 'New York' },
  { id: jamie._id,  coords: [-73.971, 40.776], city: 'New York' },
  { id: riley._id,  coords: [-74.006, 40.713], city: 'New York' },
  { id: sam._id,    coords: [-73.996, 40.699], city: 'Brooklyn' },
  { id: jordan._id, coords: [-73.989, 40.745], city: 'New York' },
  { id: casey._id,  coords: [-73.968, 40.802], city: 'New York' },
  { id: mia._id,    coords: [-73.981, 40.731], city: 'New York' },
  { id: noah._id,   coords: [-73.944, 40.678], city: 'Brooklyn' },
  { id: zora._id,   coords: [-73.921, 40.705], city: 'Brooklyn' },
  { id: ella._id,   coords: [-73.957, 40.718], city: 'Brooklyn' },
  { id: alex._id,   coords: [-73.976, 40.772], city: 'New York' },
  { id: marcos._id, coords: [-74.010, 40.729], city: 'New York' },
  { id: taylor._id, coords: [-73.994, 40.751], city: 'New York' },
  { id: luke._id,   coords: [-73.999, 40.730], city: 'New York' },
  { id: dev._id,    coords: [-74.005, 40.742], city: 'New York' },
  { id: priya._id,  coords: [-73.969, 40.672], city: 'Brooklyn' },
];
// Real users start with sharing off. Demo users share so the map has something
// to show: a mix of friends-only / everyone and exact / approximate (~500 m).
// Shared locations expire after a few hours, so re-run this script to refresh them.
for (const [i, { id, coords, city }] of nycLocations.entries()) {
  const precision = i % 2 === 0 ? 'exact' : 'approximate';
  const update = locationUpdate(coords, precision, { city });
  update.$set['privacy.location.visibility'] = i % 3 === 0 ? 'friends' : 'everyone';
  update.$set['privacy.location.precision'] = precision;
  update.$unset = { 'location.shareLocation': 1, 'location.lastSeen': 1, 'privacy.locationSharing': 1 };
  // strict: false so the $unset can remove fields that are no longer in the schema
  await User.findByIdAndUpdate(id, update, { strict: false });
}
console.log(`Locations set for demo users (they expire in ${LOCATION_TTL_HOURS} hours)`);

// ── 9. Messages — direct convos + group chat between demo users & your account
const convCount = await Conversation.countDocuments({});
if (convCount === 0) {
  const mkConv = async (a, b) => Conversation.create({ type: 'direct', participants: [a._id, b._id] });
  const mkMsg  = async (conv, sender, text, minsAgo, opts = {}) => {
    const msg = await Message.create({
      conversation: conv._id,
      sender: sender._id,
      type: opts.type || 'text',
      text,
      viewOnce: opts.snap || false,
      viewedBy: opts.snapViewed ? [opts.snapViewedBy] : [],
      mediaUrl: opts.mediaUrl,
      createdAt: new Date(Date.now() - minsAgo * 60 * 1000),
    });
    await Conversation.findByIdAndUpdate(conv._id, { lastMessage: msg._id, lastMessageAt: msg.createdAt });
    return msg;
  };

  // demo <-> jamie (photography chat + snaps)
  const c1 = await mkConv(demo, jamie);
  await mkMsg(c1, jamie, 'hey!! did you see the sunset last night?? 😍', 120);
  await mkMsg(c1, demo,  'omg no I was working late, was it good?', 118);
  await mkMsg(c1, jamie, 'I sent you a snap of it look 👇', 117);
  await mkMsg(c1, jamie, null, 116, { snap:true, snapViewed:true, snapViewedBy:demo._id, type:'image', mediaUrl:'https://picsum.photos/seed/snap1/400/700' });
  await mkMsg(c1, demo,  'WAIT THAT IS INSANE', 115);
  await mkMsg(c1, jamie, 'haha years of practice 📸 you free this weekend to shoot?', 60);
  await mkMsg(c1, demo,  'yes 100%! Saturday morning?', 45);
  await mkMsg(c1, jamie, 'perfect. I will send you the location as a snap so it is a surprise 😄', 30);
  await mkMsg(c1, jamie, null, 5, { snap:true, type:'image', mediaUrl:'https://picsum.photos/seed/snap2/400/700' });

  // demo <-> riley (startup/work chat)
  const c2 = await mkConv(demo, riley);
  await mkMsg(c2, riley, 'yo did you see the TechCrunch article this morning?', 200);
  await mkMsg(c2, demo,  'not yet, link me', 198);
  await mkMsg(c2, riley, 'they covered our launch 🚀🚀', 195);
  await mkMsg(c2, demo,  'wait seriously?? that is huge congrats!!', 193);
  await mkMsg(c2, riley, 'we hit 10k signups in 24 hours lol I am still processing', 190);
  await mkMsg(c2, demo,  'dude you are going to be famous', 188);
  await mkMsg(c2, riley, 'hey can we hop on a call later this week?', 50);
  await mkMsg(c2, demo,  'definitely, Thursday works for me', 40);
  await mkMsg(c2, riley, 'Thursday is perfect 👍', 35);

  // demo <-> jordan (casual/fun)
  const c3 = await mkConv(demo, jordan);
  await mkMsg(c3, jordan, 'ok real talk who wore it better', 300);
  await mkMsg(c3, jordan, null, 299, { snap:true, snapViewed:true, snapViewedBy:demo._id, type:'image', mediaUrl:'https://picsum.photos/seed/snap3/400/700' });
  await mkMsg(c3, demo,   'LMAOOO the second one no contest', 295);
  await mkMsg(c3, jordan, 'rooftop party Saturday — you coming?', 100);
  await mkMsg(c3, demo,   'is that the Sky Lounge one?', 95);
  await mkMsg(c3, jordan, 'yes!! I am DJing the first set 🔥', 90);
  await mkMsg(c3, demo,   'ok obviously I am coming', 85);
  await mkMsg(c3, jordan, '🔥🔥 I will add you to the list', 80);
  await mkMsg(c3, demo,   'can I bring jamie?', 15);
  await mkMsg(c3, jordan, 'the more the merrier!!', 5);

  // demo <-> mia (friendly/funny)
  const c4 = await mkConv(demo, mia);
  await mkMsg(c4, demo,  'hey! saw your tweet about the ER haha', 500);
  await mkMsg(c4, mia,   'oh god which one, I have been posting my feelings lately 😭', 498);
  await mkMsg(c4, demo,  'the TikTok health trends one. I died', 495);
  await mkMsg(c4, mia,   'someone came in today because they drank raw garlic water for 3 days straight', 490);
  await mkMsg(c4, demo,  'STOP', 488);
  await mkMsg(c4, mia,   'I wish I was joking lol. anyway how are you??', 480);
  await mkMsg(c4, demo,  'good!! wanted to ask — any good coffee spots near the hospital?', 60);
  await mkMsg(c4, mia,   'yes!! there is a tiny place on 1st Ave, let me snap you the sign', 30);
  await mkMsg(c4, mia,   null, 10, { snap:true, type:'image', mediaUrl:'https://picsum.photos/seed/snap4/400/700' });

  // demo <-> sam (food talk)
  const c5 = await mkConv(demo, sam);
  await mkMsg(c5, sam,  'new brunch menu is up 👀 you have to come try it', 400);
  await mkMsg(c5, demo, 'what changed?? tell me everything', 398);
  await mkMsg(c5, sam,  'I added a truffle egg dish that is genuinely life changing', 395);
  await mkMsg(c5, demo, 'ok I am coming this weekend', 390);
  await mkMsg(c5, sam,  'Saturday or Sunday? Saturday we have live music', 388);
  await mkMsg(c5, demo, 'Saturday then!! can I bring a couple people?', 50);
  await mkMsg(c5, sam,  'always. I will save you the good table by the window 🌞', 45);
  await mkMsg(c5, sam,  null, 20, { snap:true, type:'image', mediaUrl:'https://picsum.photos/seed/snap5/400/700' });

  // Group chat: demo + jamie + riley + jordan
  const gc = await Conversation.create({
    type: 'group',
    name: 'Weekend Crew 🎉',
    participants: [demo._id, jamie._id, riley._id, jordan._id],
    admins: [demo._id],
  });
  await mkMsg(gc, jordan, 'guys Saturday rooftop party — everyone in?', 120);
  await mkMsg(gc, jamie,  'YES I have been waiting for this all month', 118);
  await mkMsg(gc, riley,  'I will be there after 9, got a thing earlier', 115);
  await mkMsg(gc, demo,   'perfect, see you all there 🙌', 110);
  await mkMsg(gc, jamie,  null, 108, { snap:true, snapViewed:true, snapViewedBy:demo._id, type:'image', mediaUrl:'https://picsum.photos/seed/snap6/400/700' });
  await mkMsg(gc, riley,  'OMG that view is insane', 105);
  await mkMsg(gc, jordan, 'right?? it is going to be perfect', 100);
  await mkMsg(gc, demo,   'who is bringing snacks for pre-drinks', 30);
  await mkMsg(gc, jamie,  'I got it 🙋', 20);
  await mkMsg(gc, riley,  'I will bring something to drink', 10);

  console.log('Conversations & messages created');
} else {
  console.log(`Conversations already exist (${convCount}), skipping`);
}

// ── 10. Match — create mutual matches for your account ───────────────────────
for (const yourUser of yourAccounts) {
  // Make sure the user's matchingProfile is ready
  await User.findByIdAndUpdate(yourUser._id, {
    'matchingProfile.questionnaireDone': true,
    'matchingProfile.interests': ['Tech', 'Music', 'Travel', 'Food', 'Art'],
    'matchingProfile.lookingFor': 'all',
    'matchingProfile.values': ['creativity', 'loyalty', 'ambition'],
  });

  const matchPairs = [
    { other: jordan, type: 'romantic',     sharedInterests: ['Music','Art','Travel'], sharedValues: ['creativity','fun'] },
    { other: taylor, type: 'romantic',     sharedInterests: ['Music','Travel'],       sharedValues: ['creativity','passion'] },
    { other: jamie,  type: 'friendship',   sharedInterests: ['Travel','Art'],         sharedValues: ['adventure','creativity'] },
    { other: casey,  type: 'friendship',   sharedInterests: ['Music','Art','Travel'], sharedValues: ['humor','curiosity'] },
    { other: riley,  type: 'professional', sharedInterests: ['Tech'],                 sharedValues: ['ambition','growth'] },
    { other: dev,    type: 'professional', sharedInterests: ['Tech'],                 sharedValues: ['curiosity','growth'] },
  ];

  for (const { other, type, sharedInterests, sharedValues } of matchPairs) {
    const existing = await Match.findOne({ users: { $all: [yourUser._id, other._id] }, type });
    if (!existing) {
      const conv = await Conversation.create({ type: 'direct', participants: [yourUser._id, other._id] });
      const match = await Match.create({
        users: [yourUser._id, other._id],
        type,
        status: 'matched',
        likedBy: [yourUser._id, other._id],
        compatibilityScore: Math.min(100, sharedInterests.length * 15 + sharedValues.length * 10),
        sharedInterests,
        sharedValues,
        matchedAt: new Date(Date.now() - Math.random() * 7 * 24 * 3600 * 1000),
        conversation: conv._id,
      });

      // Seed a short opening exchange in the match conversation
      const greetings = [
        [other, `Hey! Looks like we matched 👋`],
        [yourUser, `Hey! Yeah this is cool 😄`],
        [other, `So what do you get up to in the city?`],
      ];
      let minsAgo = 60;
      for (const [sender, text] of greetings) {
        const msg = await Message.create({
          conversation: conv._id,
          sender: sender._id,
          type: 'text',
          text,
          createdAt: new Date(Date.now() - minsAgo * 60 * 1000),
        });
        await Conversation.findByIdAndUpdate(conv._id, { lastMessage: msg._id, lastMessageAt: msg.createdAt });
        minsAgo -= 20;
      }
    }
  }
  console.log(`@${yourUser.username} → match profiles + 6 matches created`);
}

console.log('\n✅ All done! Reels, events, map locations, messages, and matches are ready.');
console.log('   Refresh the app to explore every section.\n');
await mongoose.disconnect();
