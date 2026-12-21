const s="a$&b$'c$1";const img=new Image();img.src="/mygame/assets/hero-D4f0.png";
const snd=new URL("blip-E81c.ogg",import.meta.url).href;
document.title=s.replace(/\$/g,"")+(snd?"":"x");console.log("data.png is not a file name here");
