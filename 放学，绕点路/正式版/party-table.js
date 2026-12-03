// An optional round at the inn. Each of the seven gets one turn before a fresh shuffle.
window.openInnTable = function ({body, bond, cards, names, el, button, readStore, writeStore, play, stop, close}) {
  const key = "detour-island.spoon.1." + bond;
  const seats = cards.map(card => card.who);
  const previous = readStore(key, null);
  const valid = previous && Array.isArray(previous.order) && previous.order.length === seats.length &&
    new Set(previous.order).size === seats.length && previous.order.every(who => seats.includes(who)) &&
    Number.isInteger(previous.turn) && previous.turn >= -1 && previous.turn < seats.length &&
    ["", "truth", "dare"].includes(previous.picked);
  function fresh() {
    const order = [...seats];
    for (let pos = order.length - 1; pos > 0; pos--) {
      const other = Math.floor(Math.random() * (pos + 1));
      [order[pos],order[other]] = [order[other],order[pos]];
    }
    return {order,turn:-1,picked:""};
  }
  let state = valid ? previous : fresh();
  const table = el("div","","inn-table"), dial = el("div","","inn-dial");
  dial.setAttribute("aria-hidden","true");
  const spoon = el("span","","inn-spoon");
  dial.append(spoon);
  const places = seats.map((who,i) => {
    const place = el("span","","inn-seat"), face = el("img");
    const angle = i * Math.PI * 2 / seats.length;
    place.style.left = (50 + 37 * Math.sin(angle)) + "%";
    place.style.top = (50 - 37 * Math.cos(angle)) + "%";
    face.src = "assets/chibi/" + who + ".webp"; face.alt = "";
    place.append(face,el("span",names[who]));
    dial.append(place);
    return place;
  });
  const copy = el("section","","inn-card");
  copy.setAttribute("aria-live","polite");
  table.append(dial,copy);
  body.append(table);
  let degrees = 0;
  function store() { writeStore(key,state); }
  function spin() {
    stop();
    if (state.turn === seats.length - 1) state = fresh();
    state.turn++;
    state.picked = "";
    store();
    render(true);
    copy.querySelector(".inn-slip").focus({preventScroll:true});
  }
  function answer(kind, card) {
    state.picked = kind;
    store();
    render();
    copy.querySelector("h3").focus({preventScroll:true});
    const a = card[kind];
    play("正式版/audio/" + a.voice + ".mp3",card.who,a.line);
  }
  function render(spinning = false) {
    const card = cards.find(item => item.who === state.order[state.turn]);
    places.forEach((seat,i) => seat.classList.toggle("chosen",Boolean(card && seats[i] === card.who)));
    if (card) {
      const endAngle = seats.indexOf(card.who) * 360 / seats.length;
      if (spinning) degrees += 720 + (endAngle - degrees % 360 + 360) % 360;
      else if (state.turn >= 0 && degrees === 0) degrees = endAngle;
      spoon.style.transform = "rotate(" + degrees + "deg)";
    }
    copy.replaceChildren();
    if (!card) {
      copy.append(el("h3","勺柄朝谁，谁抽纸条"),el("p","一圈七个人。抽白纸答真心话，抽黄纸做大冒险。"));
      copy.append(button("转动木勺",spin,"panel-button"));
    } else {
      const heading = el("h3","第" + (state.turn + 1) + "勺 · " + names[card.who]);
      heading.tabIndex = -1;
      copy.append(heading);
      if (!state.picked) {
        for (const [kind,label] of [["truth","真心话"],["dare","大冒险"]]) {
          const slip = button("",() => answer(kind,card),"inn-slip");
          slip.dataset.innAnswer = kind;
          slip.append(el("strong",label),el("span",card[kind].prompt)); copy.append(slip);
        }
      } else {
        const row = card[state.picked];
        copy.append(el("strong",row.prompt,"inn-question"),el("p",row.action),el("blockquote","“" + row.line + "”"));
        copy.append(button(state.turn === seats.length - 1 ? "再玩一圈" : "传下一勺",spin,"panel-button"));
      }
    }
    copy.append(button("回到这局剧情",close,"panel-button inn-return"));
  }
  render();
};
