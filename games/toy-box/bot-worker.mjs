// Runs the bot off the main thread, so the table never freezes while it thinks.
import{choose}from'./bot.mjs';
onmessage=({data:{id,game,level,ms}})=>postMessage({id,move:choose(game,level,ms)});
