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

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });
await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/tsn');
console.log('Connected');

await Promise.all([User.deleteMany({}), Post.deleteMany({}), Story.deleteMany({}), Reel.deleteMany({}), Event.deleteMany({}), Conversation.deleteMany({}), Message.deleteMany({})]);
console.log('Cleared');

const pw = await bcrypt.hash('password123', 10);

const usersData = [
  // demo stays false so user goes through the survey
  { username:'demo',        email:'demo@tsn.example',    displayName:'Demo User',       bio:'This is the demo account 👋 Try it out!',                          avatar:'https://i.pravatar.cc/150?img=3',  headline:'Software Engineer',        company:'TSN',                industry:'Technology',        skills:['React','Node.js','Design'],            matchingProfile:{ questionnaireDone:false, interests:['Tech','Music','Travel'],            lookingFor:'all'          } },
  // Dating candidates (lookingFor: 'dating' or 'all')
  { username:'jordanwu',    email:'jordan@tsn.example',  displayName:'Jordan Wu',       bio:'Designer by day, DJ by night 🎨🎵 Creative soul looking for someone who appreciates both art and a good beat', avatar:'https://i.pravatar.cc/150?img=15', headline:'Senior Product Designer', company:'Adobe',              industry:'Design',            skills:['UI/UX','Figma','Motion Design'],        matchingProfile:{ questionnaireDone:true, interests:['Music','Art','Gaming','Travel'],      lookingFor:'dating',        values:['creativity','fun','independence'] } },
  { username:'taylorblake', email:'taylor@tsn.example',  displayName:'Taylor Blake',    bio:'Music producer & songwriter 🎵 Making beats in LA — looking for someone to share the quiet moments between the loud ones', avatar:'https://i.pravatar.cc/150?img=30', headline:'Music Producer',   company:'Independent',        industry:'Music',             skills:['Production','Songwriting','Mixing'],    matchingProfile:{ questionnaireDone:true, interests:['Music','Art','Travel','Food'],        lookingFor:'dating',        values:['passion','creativity','loyalty'] } },
  { username:'miafontes',   email:'mia@tsn.example',     displayName:'Mia Fontes',      bio:'ER doctor by day, home baker by night 🏥🍰 I save lives and make sourdough. Looking for someone grounded and kind', avatar:'https://i.pravatar.cc/150?img=47', headline:'Emergency Physician', company:'NYC Health',        industry:'Healthcare',        skills:['Medicine','Research','Baking'],          matchingProfile:{ questionnaireDone:true, interests:['Food','Fitness','Books','Travel'],    lookingFor:'dating',        values:['kindness','ambition','humor'] } },
  { username:'marcosdiaz',  email:'marcos@tsn.example',  displayName:'Marcos Diaz',     bio:'Pro soccer player ⚽ I work hard and play harder. Looking for someone adventurous who can keep up 😄',        avatar:'https://i.pravatar.cc/150?img=57', headline:'Professional Footballer', company:'Red Bulls NYC',  industry:'Sports',            skills:['Soccer','Fitness','Leadership'],          matchingProfile:{ questionnaireDone:true, interests:['Fitness','Travel','Food','Music'],    lookingFor:'dating',        values:['loyalty','adventure','health'] } },
  { username:'zorawalker',  email:'zora@tsn.example',    displayName:'Zora Walker',     bio:'Visual artist & muralist 🎨 Find my work across Brooklyn walls — and maybe find me at a gallery opening',      avatar:'https://i.pravatar.cc/150?img=49', headline:'Muralist & Visual Artist', company:'Freelance',    industry:'Fine Arts',         skills:['Painting','Illustration','Spray Art'],   matchingProfile:{ questionnaireDone:true, interests:['Art','Music','Travel','Food'],        lookingFor:'all',           values:['creativity','freedom','authenticity'] } },
  // Friends candidates (lookingFor: 'friends' or 'all')
  { username:'jamielee',    email:'jamie@tsn.example',   displayName:'Jamie Lee',       bio:'Photographer & traveler 📸 Always down for a spontaneous road trip or a chill coffee catch-up',             avatar:'https://i.pravatar.cc/150?img=5',  headline:'Freelance Photographer',   company:'Self',              industry:'Creative Arts',     skills:['Photography','Editing','Lightroom'],     matchingProfile:{ questionnaireDone:true, interests:['Travel','Art','Food','Nature'],       lookingFor:'friends',       values:['adventure','creativity','loyalty'] } },
  { username:'caseykim',    email:'casey@tsn.example',   displayName:'Casey Kim',       bio:'Book lover, coffee addict ☕📚 Always exploring new neighborhoods. Best friend material fr',                  avatar:'https://i.pravatar.cc/150?img=20', headline:'Content Writer',           company:'Medium',            industry:'Media',             skills:['Writing','Editing','SEO'],               matchingProfile:{ questionnaireDone:true, interests:['Books','Music','Travel','Art'],       lookingFor:'friends',       values:['humor','kindness','curiosity'] } },
  { username:'lukeevans',   email:'luke@tsn.example',    displayName:'Luke Evans',      bio:'History teacher & stand-up comic 😂 I will make you laugh and then quiz you on the French Revolution',       avatar:'https://i.pravatar.cc/150?img=53', headline:'History Teacher',          company:'Brooklyn Academy',  industry:'Education',         skills:['Teaching','Public Speaking','Comedy'],   matchingProfile:{ questionnaireDone:true, interests:['Books','Gaming','Music','Travel'],    lookingFor:'friends',       values:['humor','loyalty','fun'] } },
  { username:'ellabright',  email:'ella@tsn.example',    displayName:'Ella Bright',     bio:'Coffee entrepreneur ☕ Opening my third location soon. Always up for trying new cafes and chatting life',    avatar:'https://i.pravatar.cc/150?img=41', headline:'Founder, Bright Roasts',   company:'Bright Roasts',     industry:'Food & Beverage',   skills:['Hospitality','Roasting','Business'],     matchingProfile:{ questionnaireDone:true, interests:['Food','Art','Travel','Music'],        lookingFor:'friends',       values:['ambition','warmth','creativity'] } },
  { username:'sampark',     email:'sam@tsn.example',     displayName:'Sam Park',        bio:'Head Chef & food blogger 🍳 Life is too short for bad food. Come eat with me sometime',                     avatar:'https://i.pravatar.cc/150?img=12', headline:'Head Chef',                company:'Harvest',           industry:'Food & Beverage',   skills:['Cooking','Photography','Plating'],       matchingProfile:{ questionnaireDone:true, interests:['Food','Travel','Art','Music'],        lookingFor:'all',           values:['passion','creativity','warmth'] } },
  { username:'alexmorgan',  email:'alex@tsn.example',    displayName:'Alex Morgan',     bio:'Fitness coach 💪 I will push you past your limits in the gym and be your biggest hype person outside it',  avatar:'https://i.pravatar.cc/150?img=25', headline:'Personal Trainer',         company:'FitLife Studio',    industry:'Health & Fitness',  skills:['Fitness','Nutrition','Coaching'],         matchingProfile:{ questionnaireDone:true, interests:['Fitness','Nature','Food','Travel'],   lookingFor:'all',           values:['health','discipline','loyalty'] } },
  // Professional/Network candidates (lookingFor: 'professional' or 'all')
  { username:'rileychen',   email:'riley@tsn.example',   displayName:'Riley Chen',      bio:'Founder & CEO 🚀 Building TechFlow. I talk startups, strategy, and occasionally complain about sleep deprivation', avatar:'https://i.pravatar.cc/150?img=9', headline:'CEO at TechFlow',        company:'TechFlow',          industry:'Technology',        skills:['Leadership','Strategy','Python'],         matchingProfile:{ questionnaireDone:true, interests:['Tech','Books','Fitness','Travel'],    lookingFor:'professional',  values:['ambition','integrity','growth'] } },
  { username:'devpatel',    email:'dev@tsn.example',     displayName:'Dev Patel',       bio:'ML engineer at DeepMind 🤖 Trying to make AI actually useful. Always happy to talk shop or collaborate',   avatar:'https://i.pravatar.cc/150?img=59', headline:'ML Engineer',              company:'DeepMind',          industry:'Technology',        skills:['Python','ML','TensorFlow'],               matchingProfile:{ questionnaireDone:true, interests:['Tech','Photography','Books','Gaming'],lookingFor:'professional',  values:['curiosity','growth','integrity'] } },
  { username:'noahbrenner', email:'noah@tsn.example',    displayName:'Noah Brenner',    bio:'Lead Architect 🏛️ Designing buildings that outlast us. Open to collabs with creatives and technologists',  avatar:'https://i.pravatar.cc/150?img=51', headline:'Lead Architect',           company:'Studio Bren',       industry:'Architecture',      skills:['AutoCAD','Revit','Sketching'],             matchingProfile:{ questionnaireDone:true, interests:['Art','Travel','Tech','Books'],        lookingFor:'all',           values:['creativity','precision','vision'] } },
  { username:'priyasharma', email:'priya@tsn.example',   displayName:'Priya Sharma',    bio:'Civil rights attorney ⚖️ Dog mom 🐕 Chai obsessed. Looking to connect with driven, values-aligned people',  avatar:'https://i.pravatar.cc/150?img=44', headline:'Civil Rights Attorney',    company:'Sharma & Associates',industry:'Legal',            skills:['Litigation','Research','Writing'],         matchingProfile:{ questionnaireDone:true, interests:['Books','Travel','Fitness','Art'],     lookingFor:'all',           values:['justice','integrity','ambition'] } },
];

const users = await User.insertMany(usersData.map(u => ({ ...u, password: pw, isVerified: true })));
const [demo, jamie, riley, sam, jordan, casey, alex, taylor, mia, noah, priya, luke, zora, marcos, ella, dev] = users;
console.log(`Created ${users.length} users`);

// Follows
const follows = [
  [demo,jamie],[demo,riley],[demo,sam],[demo,jordan],[demo,casey],[demo,mia],[demo,noah],[demo,marcos],
  [jamie,demo],[jamie,riley],[riley,demo],[riley,jordan],[riley,dev],
  [sam,demo],[sam,casey],[jordan,demo],[jordan,taylor],[jordan,zora],
  [casey,demo],[casey,jamie],[alex,demo],[taylor,jordan],[mia,demo],[mia,priya],
  [noah,demo],[noah,zora],[priya,demo],[luke,demo],[luke,casey],
  [zora,jordan],[zora,noah],[marcos,demo],[marcos,alex],[ella,demo],[ella,sam],[dev,riley],[dev,demo],
];
for (const [a,b] of follows) {
  await User.findByIdAndUpdate(a._id, { $addToSet: { following: b._id } });
  await User.findByIdAndUpdate(b._id, { $addToSet: { followers: a._id } });
}
// Friends
for (const [a,b] of [[demo,jamie],[demo,riley],[demo,sam],[demo,jordan],[demo,mia],[demo,noah]]) {
  await User.findByIdAndUpdate(a._id, { $addToSet: { friends: b._id } });
  await User.findByIdAndUpdate(b._id, { $addToSet: { friends: a._id } });
}
console.log('Set follows & friends');

const imgs = n => `https://picsum.photos/seed/post${n}/600/400`;

const posts = await Post.insertMany([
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
  // Tweets
  { author:riley._id,  type:'tweet', text:"Hot take: the best startup advice is to just start. Analysis paralysis kills more ideas than failure ever will.", visibility:'public', likes:[demo._id,alex._id,jordan._id,dev._id] },
  { author:demo._id,   type:'tweet', text:"Just discovered that coffee before 10am hits completely differently than coffee after 10am. This is the most important research of my life.", visibility:'public', likes:[jamie._id,sam._id,casey._id,ella._id] },
  { author:jordan._id, type:'tweet', text:"Design tip: white space is not empty space. It's breathing room for your content. Use it generously 🎨", visibility:'public', likes:[demo._id,riley._id,noah._id] },
  { author:sam._id,    type:'tweet', text:"PSA: if a restaurant's menu has more than 2 pages, the food is probably mid. Fight me on this.", visibility:'public', likes:[demo._id,casey._id,taylor._id,jamie._id,ella._id] },
  { author:priya._id,  type:'tweet', text:"Reminder that knowing your rights is a superpower. I teach one new legal fact on here every week. Save this and DM me questions. ⚖️", visibility:'public', likes:[demo._id,mia._id,casey._id] },
  { author:luke._id,   type:'tweet', text:"Student asked me why we study history. I said 'so we can laugh at the same mistakes with better WiFi.' Got a detention slip.", visibility:'public', likes:[demo._id,casey._id,jamie._id,ella._id] },
  { author:mia._id,    type:'tweet', text:"You will not believe the number of people who come into the ER because of TikTok health trends. PLEASE just go to sleep and drink water.", visibility:'public', likes:[demo._id,priya._id,alex._id,casey._id] },
  { author:dev._id,    type:'tweet', text:"GPT-5 dropped and I still can't get my roomba to stop attacking my chair legs. Technology is a lie.", visibility:'public', likes:[demo._id,riley._id,luke._id,jordan._id] },
]);
console.log(`Created ${posts.length} posts`);

// Comments
await Post.findByIdAndUpdate(posts[0]._id, { $push: { comments: { $each: [
  { author:demo._id,  text:'Absolutely stunning! Where is this? 😍' },
  { author:riley._id, text:'Adding this to my bucket list immediately 🙌' },
]}}});
await Post.findByIdAndUpdate(posts[1]._id, { $push: { comments: { $each: [
  { author:demo._id,   text:'Congrats!! This is huge 🎉' },
  { author:jordan._id, text:'The UI looks incredible, great work!' },
  { author:alex._id,   text:"Been waiting for this! Let's go 🚀" },
]}}});
await Post.findByIdAndUpdate(posts[10]._id, { $push: { comments: { $each: [
  { author:demo._id,   text:'This is absolutely incredible 🤩' },
  { author:noah._id,   text:'The color palette is chefs kiss' },
]}}});

// Stories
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
console.log('Created stories');

// Reels
await Reel.insertMany([
  { author:jordan._id, videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',     thumbnail:'https://picsum.photos/seed/reel1/400/700', caption:'When the beat drops 🔥 #dance #viral #music',           hashtags:['dance','viral','music'],       views:48200, likes:[demo._id,riley._id,sam._id,casey._id] },
  { author:sam._id,    videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',   thumbnail:'https://picsum.photos/seed/reel2/400/700', caption:'5 min pasta that will change your life 🍝 #food',        hashtags:['food','cooking','recipe'],     views:31500, likes:[demo._id,casey._id,jordan._id,ella._id] },
  { author:alex._id,   videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',  thumbnail:'https://picsum.photos/seed/reel3/400/700', caption:'Morning workout routine 💪 #fitness #gym',               hashtags:['fitness','gym','workout'],     views:89000, likes:[demo._id,riley._id,jordan._id,jamie._id,marcos._id] },
  { author:taylor._id, videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4', thumbnail:'https://picsum.photos/seed/reel4/400/700', caption:'Studio session 🎵 New track Friday! #music #producer',    hashtags:['music','producer'],            views:22100, likes:[demo._id,casey._id] },
  { author:zora._id,   videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',     thumbnail:'https://picsum.photos/seed/reel5/400/700', caption:'Time-lapse of the Bushwick mural from start to finish 🎨', hashtags:['art','timelapse','mural'],     views:67300, likes:[demo._id,noah._id,jordan._id,jamie._id] },
  { author:marcos._id, videoUrl:'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',thumbnail:'https://picsum.photos/seed/reel6/400/700', caption:'Training highlights ⚽🔥 #soccer #redblulls #skills',      hashtags:['soccer','fitness','sports'],   views:104500, likes:[demo._id,alex._id,riley._id,casey._id] },
]);
console.log('Created reels');

// Events
const now = Date.now();
const d = (days, hour=20) => new Date(now + days*24*3600*1000 + (hour-20)*3600*1000);
await Event.insertMany([
  // Tonight / very soon
  { creator:jordan._id,  title:'Rooftop Summer Party',             description:'DJ sets, craft cocktails, and skyline views that will blow your mind. 21+ only. Dress code: smart casual.',                                     category:'party',      startDate:d(0,21),  location:{ venue:'The Sky Lounge',           address:'230 5th Ave',                city:'New York',  coordinates:[-73.989,40.745]}, coverImage:'https://picsum.photos/seed/ev1/600/300',  attendees:[{user:jordan._id,status:'going'},{user:demo._id,status:'going'},{user:riley._id,status:'interested'},{user:casey._id,status:'going'},{user:sam._id,status:'interested'},{user:taylor._id,status:'going'},{user:ella._id,status:'interested'}], visibility:'public' },
  { creator:ella._id,    title:'Bright Roasts Late Night Pop-up',  description:'We are opening our doors after midnight for a special late-night coffee tasting. Free espresso shots, pastries, good vibes only.',             category:'food',       startDate:d(0,22),  location:{ venue:'Bright Roasts Williamsburg',address:'154 Bedford Ave',           city:'Brooklyn', coordinates:[-73.957,40.718]}, coverImage:'https://picsum.photos/seed/ev2/600/300',  attendees:[{user:ella._id,status:'going'},{user:sam._id,status:'going'},{user:casey._id,status:'interested'},{user:demo._id,status:'interested'}], visibility:'public' },
  // Tomorrow
  { creator:riley._id,   title:'Tech & Startup Networking Night',  description:'Mingle with founders, engineers, and investors over free drinks. Pitch your idea, make your next hire, or just make friends in the industry.',  category:'networking', startDate:d(1,18),  location:{ venue:'WeWork SoHo',              address:'175 Varick St',              city:'New York',  coordinates:[-74.003,40.728]}, coverImage:'https://picsum.photos/seed/ev3/600/300',  attendees:[{user:riley._id,status:'going'},{user:demo._id,status:'interested'},{user:alex._id,status:'going'},{user:jordan._id,status:'going'},{user:dev._id,status:'going'},{user:noah._id,status:'interested'},{user:priya._id,status:'going'}], maxAttendees:150, visibility:'public' },
  { creator:marcos._id,  title:'Soccer Skills Clinic',             description:'Pro tips from a Red Bulls player. Open to all levels. We will drill passing, shooting, and positioning. Bring your cleats!',                    category:'sports',     startDate:d(1,10),  location:{ venue:'Pier 40 Soccer Fields',    address:'Pier 40, Hudson River Park', city:'New York',  coordinates:[-74.010,40.729]}, coverImage:'https://picsum.photos/seed/ev4/600/300',  attendees:[{user:marcos._id,status:'going'},{user:alex._id,status:'going'},{user:demo._id,status:'interested'},{user:luke._id,status:'going'}], maxAttendees:30, visibility:'public' },
  // This week
  { creator:taylor._id,  title:'Live Jazz in the Park',            description:'Bring a blanket, bring a picnic, and enjoy live jazz from some of the best musicians in the city. Food trucks on site. Free admission!',         category:'music',      startDate:d(3,17),  location:{ venue:'Central Park Bandshell',   address:'Central Park at 72nd St',    city:'New York',  coordinates:[-73.969,40.772]}, coverImage:'https://picsum.photos/seed/ev5/600/300',  attendees:[{user:taylor._id,status:'going'},{user:casey._id,status:'going'},{user:jamie._id,status:'going'},{user:sam._id,status:'interested'},{user:demo._id,status:'interested'},{user:ella._id,status:'going'},{user:mia._id,status:'interested'}], visibility:'public' },
  { creator:sam._id,     title:'Brooklyn Street Food Festival',    description:'50+ vendors, live music, craft beer garden, and the best street food NYC has to offer. Rain or shine. Free entry.',                              category:'food',       startDate:d(4,12),  location:{ venue:'Brooklyn Bridge Park',     address:'Pier 2, Brooklyn Bridge Park',city:'Brooklyn', coordinates:[-73.997,40.699]}, coverImage:'https://picsum.photos/seed/ev6/600/300',  attendees:[{user:sam._id,status:'going'},{user:demo._id,status:'going'},{user:jamie._id,status:'going'},{user:casey._id,status:'going'},{user:alex._id,status:'going'},{user:ella._id,status:'going'},{user:jordan._id,status:'interested'},{user:mia._id,status:'interested'}], visibility:'public' },
  { creator:priya._id,   title:'Know Your Rights Workshop',        description:'Free legal literacy workshop covering tenant rights, employment law basics, and what to do if stopped by police. Open to all. Snacks provided.', category:'education',  startDate:d(4,18),  location:{ venue:'Brooklyn Public Library',  address:'10 Grand Army Plaza',        city:'Brooklyn', coordinates:[-73.968,40.672]}, coverImage:'https://picsum.photos/seed/ev7/600/300',  attendees:[{user:priya._id,status:'going'},{user:demo._id,status:'interested'},{user:casey._id,status:'going'},{user:luke._id,status:'going'},{user:mia._id,status:'interested'}], visibility:'public' },
  { creator:zora._id,    title:'Bushwick Open Studios Art Walk',   description:'Explore 100+ studios and galleries across Bushwick. Artists present, work for sale, free wine at select studios. Self-guided or join a tour.',   category:'culture',    startDate:d(5,13),  location:{ venue:'Bushwick Collective',      address:'Jefferson St & Wyckoff Ave', city:'Brooklyn', coordinates:[-73.921,40.705]}, coverImage:'https://picsum.photos/seed/ev8/600/300',  attendees:[{user:zora._id,status:'going'},{user:noah._id,status:'going'},{user:jordan._id,status:'going'},{user:jamie._id,status:'interested'},{user:demo._id,status:'interested'},{user:casey._id,status:'going'}], visibility:'public' },
  { creator:dev._id,     title:'AI & Machine Learning Meetup',     description:'Monthly meetup for ML practitioners and enthusiasts. Lightning talks, demos, and open discussion. All skill levels welcome. Pizza included.',    category:'networking', startDate:d(5,19),  location:{ venue:'Google NYC Office',        address:'111 8th Ave',                city:'New York',  coordinates:[-74.005,40.742]}, coverImage:'https://picsum.photos/seed/ev9/600/300',  attendees:[{user:dev._id,status:'going'},{user:riley._id,status:'going'},{user:demo._id,status:'interested'},{user:noah._id,status:'interested'}], maxAttendees:80, visibility:'public' },
  // Next week
  { creator:mia._id,     title:'5K Charity Run — City Health',     description:'Run through Central Park to fund free community clinics. All paces welcome — walkers too! T-shirt and medal for all finishers.',              category:'sports',     startDate:d(8,8),   location:{ venue:'Central Park South Gate',  address:'59th St & 5th Ave',          city:'New York',  coordinates:[-73.975,40.767]}, coverImage:'https://picsum.photos/seed/ev10/600/300', attendees:[{user:mia._id,status:'going'},{user:alex._id,status:'going'},{user:marcos._id,status:'going'},{user:demo._id,status:'going'},{user:priya._id,status:'interested'},{user:casey._id,status:'interested'}], maxAttendees:500, visibility:'public' },
  { creator:luke._id,    title:'Stand-up Open Mic Night',          description:'15 performers, 5 minutes each, zero heckling (we are strict about this). Come watch your future favorite comedian or try the mic yourself.',       category:'other',      startDate:d(8,20),  location:{ venue:'The Comedy Cellar',        address:'117 Macdougal St',           city:'New York',  coordinates:[-74.000,40.730]}, coverImage:'https://picsum.photos/seed/ev11/600/300', attendees:[{user:luke._id,status:'going'},{user:demo._id,status:'interested'},{user:casey._id,status:'going'},{user:jamie._id,status:'going'},{user:ella._id,status:'interested'}], maxAttendees:60, visibility:'public' },
  { creator:noah._id,    title:'Architecture Walking Tour: LES',   description:'Two-hour guided tour of the Lower East Side covering five centuries of architectural history. No experience needed — just curiosity.',           category:'education',  startDate:d(9,11),  location:{ venue:'Tenement Museum',          address:'103 Orchard St',             city:'New York',  coordinates:[-73.990,40.719]}, coverImage:'https://picsum.photos/seed/ev12/600/300', attendees:[{user:noah._id,status:'going'},{user:demo._id,status:'interested'},{user:zora._id,status:'going'},{user:priya._id,status:'interested'}], maxAttendees:20, visibility:'public' },
  { creator:jamie._id,   title:'Golden Hour Photo Walk',           description:'Join us for a 90-min photo walk through DUMBO at golden hour. All cameras welcome — phone to DSLR. Tips from a pro photographer included.',     category:'culture',    startDate:d(10,17), location:{ venue:'DUMBO Archway',            address:'Front St & Washington St',   city:'Brooklyn', coordinates:[-73.989,40.703]}, coverImage:'https://picsum.photos/seed/ev13/600/300', attendees:[{user:jamie._id,status:'going'},{user:demo._id,status:'going'},{user:zora._id,status:'going'},{user:casey._id,status:'interested'},{user:jordan._id,status:'interested'}], maxAttendees:25, visibility:'public' },
  { creator:alex._id,    title:'Group Workout — Sunrise Edition',  description:'5am outdoor bootcamp in Central Park. We will do HIIT, strength circuits, and finish with a cool-down yoga flow. Bring water and energy.',        category:'sports',     startDate:d(11,5),  location:{ venue:'Central Park Sheep Meadow',address:'Central Park West & 69th St','city':'New York', coordinates:[-73.976,40.772]}, coverImage:'https://picsum.photos/seed/ev14/600/300', attendees:[{user:alex._id,status:'going'},{user:marcos._id,status:'going'},{user:mia._id,status:'interested'},{user:demo._id,status:'interested'}], visibility:'public' },
  { creator:taylor._id,  title:'Studio Session & Listening Party', description:'Taylor is dropping new material and hosting an intimate listening party at the studio. 20 seats only. RSVP required. Drinks on the house.',      category:'music',      startDate:d(12,19), location:{ venue:'Electric Feel Studios',    address:'247 W 35th St',              city:'New York',  coordinates:[-73.994,40.751]}, coverImage:'https://picsum.photos/seed/ev15/600/300', attendees:[{user:taylor._id,status:'going'},{user:jordan._id,status:'going'},{user:demo._id,status:'interested'},{user:casey._id,status:'interested'},{user:jamie._id,status:'going'}], maxAttendees:20, visibility:'public' },
]);
console.log('Created events');

// Conversations & Messages
const mkConv = async (a, b) => {
  const conv = await Conversation.create({ type:'direct', participants:[a._id, b._id] });
  return conv;
};
const mkMsg = async (conv, sender, text, minsAgo, opts = {}) => {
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

// Conv 1: demo <-> jamie (photography chat, mix of snaps and messages)
const c1 = await mkConv(demo, jamie);
await mkMsg(c1, jamie, 'hey!! did you see the sunset last night?? 😍', 120);
await mkMsg(c1, demo, 'omg no I was working late, was it good?', 118);
await mkMsg(c1, jamie, 'I sent you a snap of it look 👇', 117);
await mkMsg(c1, jamie, null, 116, { snap:true, snapViewed:true, snapViewedBy:demo._id, type:'image', mediaUrl:'https://picsum.photos/seed/snap1/400/700' });
await mkMsg(c1, demo, 'WAIT THAT IS INSANE', 115);
await mkMsg(c1, demo, 'how do you always find the best spots', 114);
await mkMsg(c1, jamie, 'haha years of practice 📸 you free this weekend to shoot?', 60);
await mkMsg(c1, demo, 'yes 100%! Saturday morning?', 45);
await mkMsg(c1, jamie, 'perfect. I will send you the location as a snap so it is a surprise 😄', 30);
await mkMsg(c1, jamie, null, 5, { snap:true, type:'image', mediaUrl:'https://picsum.photos/seed/snap2/400/700' });

// Conv 2: demo <-> riley (work/startup chat)
const c2 = await mkConv(demo, riley);
await mkMsg(c2, riley, 'yo did you see the TechCrunch article this morning?', 200);
await mkMsg(c2, demo, 'not yet, link me', 198);
await mkMsg(c2, riley, 'https://techcrunch.com — they covered our launch 🚀🚀', 195);
await mkMsg(c2, demo, 'wait seriously?? that is huge congrats!!', 193);
await mkMsg(c2, riley, 'we hit 10k signups in 24 hours lol I am still processing', 190);
await mkMsg(c2, demo, 'dude you are going to be famous', 188);
await mkMsg(c2, riley, 'haha stop it. hey can we hop on a call later this week?', 50);
await mkMsg(c2, demo, 'definitely, Thursday works for me', 40);
await mkMsg(c2, riley, 'Thursday is perfect 👍', 35);

// Conv 3: demo <-> jordan (fun/casual)
const c3 = await mkConv(demo, jordan);
await mkMsg(c3, jordan, 'ok real talk who wore it better', 300);
await mkMsg(c3, jordan, null, 299, { snap:true, snapViewed:true, snapViewedBy:demo._id, type:'image', mediaUrl:'https://picsum.photos/seed/snap3/400/700' });
await mkMsg(c3, demo, 'LMAOOO the second one no contest', 295);
await mkMsg(c3, jordan, 'thats what I said!! ok new question', 290);
await mkMsg(c3, jordan, 'rooftop party Saturday — you coming?', 100);
await mkMsg(c3, demo, 'is that the Sky Lounge one?', 95);
await mkMsg(c3, jordan, 'yes!! it is going to be so fun, I am DJing the first set', 90);
await mkMsg(c3, demo, 'ok obviously I am coming', 85);
await mkMsg(c3, jordan, '🔥🔥 I will add you to the list', 80);
await mkMsg(c3, demo, 'can I bring jamie?', 15);
await mkMsg(c3, jordan, 'the more the merrier!!', 5);

// Conv 4: demo <-> mia (friendly/funny)
const c4 = await mkConv(demo, mia);
await mkMsg(c4, demo, 'hey! saw your tweet about the ER haha', 500);
await mkMsg(c4, mia, 'oh god which one, I have been posting my feelings lately 😭', 498);
await mkMsg(c4, demo, 'the TikTok health trends one. I died', 495);
await mkMsg(c4, mia, 'truly it never ends. someone came in today because they drank raw garlic water for 3 days straight', 490);
await mkMsg(c4, demo, 'STOP', 488);
await mkMsg(c4, mia, 'I wish I was joking lol. anyway how are you??', 480);
await mkMsg(c4, demo, 'good!! actually wanted to ask — do you know any good spots near the hospital for coffee?', 60);
await mkMsg(c4, mia, 'yes!! there is this tiny place on 1st Ave, let me snap you the sign', 30);
await mkMsg(c4, mia, null, 10, { snap:true, type:'image', mediaUrl:'https://picsum.photos/seed/snap4/400/700' });

// Conv 5: demo <-> sam (food talk)
const c5 = await mkConv(demo, sam);
await mkMsg(c5, sam, 'new brunch menu is up 👀 you have to come try it', 400);
await mkMsg(c5, demo, 'what changed?? tell me everything', 398);
await mkMsg(c5, sam, 'I added a truffle egg dish that is genuinely life changing', 395);
await mkMsg(c5, demo, 'ok I am coming this weekend', 390);
await mkMsg(c5, sam, 'Saturday or Sunday? Saturday we have live music', 388);
await mkMsg(c5, demo, 'Saturday then!! can I bring a couple people?', 50);
await mkMsg(c5, sam, 'always. I will save you the good table by the window 🌞', 45);
await mkMsg(c5, demo, 'you are the best', 40);
await mkMsg(c5, sam, null, 20, { snap:true, snapViewed:false, type:'image', mediaUrl:'https://picsum.photos/seed/snap5/400/700' });

// Group chat: demo + jamie + riley + jordan
const gc = await Conversation.create({
  type: 'group',
  name: 'Weekend Crew 🎉',
  participants: [demo._id, jamie._id, riley._id, jordan._id],
  admins: [demo._id],
});
await mkMsg(gc, jordan, 'guys Saturday rooftop party — everyone in?', 120);
await mkMsg(gc, jamie, 'YES I have been waiting for this all month', 118);
await mkMsg(gc, riley, 'I will be there after 9, got a thing earlier', 115);
await mkMsg(gc, demo, 'perfect, see you all there 🙌', 110);
await mkMsg(gc, jamie, null, 108, { snap:true, snapViewed:true, snapViewedBy:demo._id, type:'image', mediaUrl:'https://picsum.photos/seed/snap6/400/700' });
await mkMsg(gc, riley, 'OMG that view is insane', 105);
await mkMsg(gc, jordan, 'right?? it is going to be perfect', 100);
await mkMsg(gc, demo, 'who is bringing snacks for pre-drinks', 30);
await mkMsg(gc, jamie, 'I got it 🙋', 20);
await mkMsg(gc, riley, 'I will bring something to drink', 10);

console.log('Created conversations & messages');

console.log('\n✅ Done! Login with:');
console.log('   Email:    demo@tsn.example');
console.log('   Password: password123\n');
await mongoose.disconnect();
