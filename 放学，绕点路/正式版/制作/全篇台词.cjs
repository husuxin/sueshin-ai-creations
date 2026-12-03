/* Collect the local MP3 paths that the story reader, handbook and party game play. */
const path = require("node:path");
const base = path.resolve(__dirname, "../..");
global.window = {};
for (const file of ["story.js", "extras-part.js", "club.js", "pocket-data.js", "正式版/book.js", "正式版/winter-book.js", "正式版/year-book.js"]) {
  require(path.join(base, file));
}
const lines = new Map();
function add(file, role, text, face = "a") {
  const prior = lines.get(file);
  if (prior && (prior.role !== role || prior.text !== text)) throw new Error("对白地址冲突 " + file);
  lines.set(file, {role, text, face});
}
for (const [scene, {lines: rows}] of Object.entries(window.STORY)) {
  rows.forEach(([role, text, face, , hash], index) => {
    if (role === "n") return;
    add(hash ? "正式版/audio/" + hash + ".mp3" : "audio/" + scene + "-" + index + ".mp3", role, text, face);
  });
}
for (const {who, guess, real} of Object.values(window.THOUGHT_CUES)) {
  add("audio/pocket-" + who + "-guess.mp3", "gu", guess);
  add("audio/pocket-" + who + "-real.mp3", who, real);
}
for (const [who, c] of Object.entries(window.POCKET_CASES)) {
  add("audio/pocket-" + who + "-inner.mp3", who, c.inner);
  c.gifts.forEach((g, i) => add("audio/pocket-" + who + "-gift-" + i + ".mp3", who, g.reply));
}
for (const card of window.YEAR_BOOK.partyCards) {
  for (const {voice, line, face} of [card.truth, card.dare]) add("正式版/audio/" + voice + ".mp3", card.who, line, face);
}
console.log(JSON.stringify(Object.fromEntries(lines), null, 2));
