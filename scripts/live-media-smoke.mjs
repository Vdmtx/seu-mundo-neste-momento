import {collectMediaFeeds} from './media-feeds.mjs';
import {loadIssPhotos} from './iss-photos.mjs';
const results=await Promise.allSettled([collectMediaFeeds(),loadIssPhotos()]);
const media=results[0].status==='fulfilled'?results[0].value:null;
const photos=results[1].status==='fulfilled'?results[1].value:null;
console.log(JSON.stringify({media:media?.status||null,videoCount:media?.videos.length||0,reportCount:media?.news.length||0,nasaPhotos:photos?.length||0,nasaStatus:results[1].status},null,2));
if(!media||!Object.values(media.status).some(s=>s.status==='fulfilled'))console.warn('All public media feeds unavailable at this check; no invented content.');
if(!photos)console.warn('NASA gallery unavailable at this check; original links remain.');
