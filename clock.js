// The page around the clock. The clock itself is clock.wasm, which is the app's own engine (see app/web), drawing in pixels.
{
  /** Where to buy a toffee. Without an address, the page doesn't ask. build.sh fills it in from the app. */
  const TOFFEE = 'https://buy.stripe.com/8x2aEZajAau39Pcb9iaAw00';

  const THEMES = [['blue', 'Classic blue'], ['slate', 'Midnight slate'], ['black', 'Pure black'], ['knight', 'The lone knight'], ['samurai', 'The samurai'], ['watch', 'Mechanical watch'], ['eye', 'Watching eye'], ['sky', 'Skysaver']];
  const SKIES = [['clear', 'Clear'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['sunshower', 'Sunny shower'], ['snow', 'Snow'], ['thunderstorm', 'Thunderstorm']];
  const ACTS = [[0, 'Change a minute'], [1, 'Break a digit'], [2, 'Zap a worker'], [3, 'Play a skit'], [5, 'New Year']];
  const LOOKS = [
    ['knight', 'The lone knight, in dust', 'A knight in full armour with a red cape sits in a field of flowers at sunset and looks at one that he has picked. His sword stands in the ground, next to the clock.'],
    ['samurai', 'The samurai, in dust', 'A samurai with a straw hat in front of a huge red sun, next to the clock.'],
    ['fish-tank', 'Fish tank, always in ink', 'Koi painted in ink swim under the clock while divers change a digit with torches.'],
    ['ascii-rain', 'Midnight slate, in ASCII characters', 'The clock in the rain, made of characters. Workers in raincoats carry a yellow segment up a ladder.'],
    ['watch', 'Mechanical watch, in dust', 'A golden watch with open gears. Workers stand among the gears.'],
    ['watching-eye', 'Watching eye, in ASCII characters', 'A red eye above the clock looks at the workers.'],
    ['classic-blue', 'Classic blue, in dust', 'Shining white digits on blue, with workers on two ladders.'],
  ];
  const WIDGETS = [['weather', 'Weather'], ['calendar', 'Calendar'], ['computer', 'How busy the computer is, with a worker in a wheel'], ['music', 'The song that is playing'], ['timer', 'Focus timer, with a worker building a wall'], ['tasks', 'To-do list'], ['countdown', 'Countdown to New Year']];
  const SWEET = ['jj.....ZZZZZZZZZ.....jj', 'fjj...ZZZZZZZZZZZ...jjf', '.fjj.ZZFFZZZZZZZZZ.jjf.', 'jfjjcZFFZZZZZZZZZZcjjfj', '.jfjcZZZZZZZZZZZZZcjfj.', 'jfjjcZZZZZZZZZZZZdcjjfj', '.fjj.ZZZZZZZZZZZdd.jjf.', 'fjj...dZZZZZZZZdd...jjf', 'jj.....ddddddddd.....jj'];
  const COLORS = { j: '#ffe14a', f: '#ffb52e', c: '#cf9a1c', Z: '#c98b4a', d: '#a0652f', F: '#f6ecdc' };

  const $ = id => document.getElementById(id);
  const make = (tag, all) => Object.assign(document.createElement(tag), all);

  // What stands still

  for (const [name, title, alt] of LOOKS) {
    const figure = make('figure');
    figure.append(make('img', { src: `looks/${name}.webp`, alt, width: 1600, height: 900, loading: 'lazy' }), make('figcaption', { textContent: title }));
    $('wall').append(figure);
  }
  for (const [name, alt] of WIDGETS) $('shelf').append(make('img', { src: `widgets/${name}.png`, alt, loading: 'lazy' }));
  for (const [y, row] of SWEET.entries()) for (const [x, letter] of [...row].entries()) {
    if (letter === '.') continue;
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    for (const [key, value] of Object.entries({ x, y, width: 1, height: 1, fill: COLORS[letter] })) dot.setAttribute(key, value);
    $('sweet').append(dot);
  }
  if (TOFFEE) {
    $('pay').href = TOFFEE;
    for (const part of document.querySelectorAll('[data-toffee]')) part.hidden = false;
  }

  // The clock

  const run = async () => {
    const answer = await fetch('clock.wasm?5fd281eb');
    const { instance } = await WebAssembly.instantiate(await answer.arrayBuffer(), {});
    const clock = instance.exports, box = $('clock'), canvas = make('canvas'), pen = canvas.getContext('2d', { alpha: false });
    const density = () => window.devicePixelRatio || 1;
    const offset = () => -new Date().getTimezoneOffset();
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let isSeen = true, isDirty = true, last = 0;

    const choose = words => {
      const bytes = new TextEncoder().encode(words), at = clock.room(bytes.length);
      new Uint8Array(clock.memory.buffer, at, bytes.length).set(bytes);
      clock.choose();
      isDirty = true;
    };
    const fit = () => { clock.fit(Math.round(box.clientWidth * density()), Math.round(box.clientHeight * density()), density()); isDirty = true; };
    const draw = () => {
      const [wide, high, unit] = [clock.wide(), clock.high(), clock.scale() / density()];
      if (isDirty) {
        isDirty = false;
        Object.assign(canvas, { width: wide, height: high });
        Object.assign(canvas.style, { width: `${wide * unit}px`, height: `${high * unit}px`, left: `${clock.left() / density()}px`, top: `${clock.top() / density()}px` });
      }
      const picture = new Uint8ClampedArray(clock.memory.buffer, clock.pixels(), wide * high * 4);
      pen.putImageData(new ImageData(picture, wide, high), 0, 0);
      const [r, g, b] = picture.subarray((wide * 4 + 4) * 4);   // the page above goes on in the same color
      document.documentElement.style.setProperty('--sky', `rgb(${r} ${g} ${b})`);
    };
    const step = time => {
      requestAnimationFrame(step);
      if (!isSeen || time - last < 30) return;
      last = time;
      if (clock.tick(Date.now(), time / 1000 + 1, offset()) || isDirty) draw();
    };

    clock.start(Math.round(box.clientWidth * density()), Math.round(box.clientHeight * density()), density(), offset(), Date.now() % 1e9 | 0);
    clock.calm(calm.matches);
    calm.addEventListener('change', () => clock.calm(calm.matches));
    choose(`weather=clear,24 hours=${new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 ? 'off' : 'on'}`);
    box.append(canvas);
    new ResizeObserver(fit).observe(box);
    new IntersectionObserver(([entry]) => isSeen = entry.isIntersecting).observe(box);

    // The pointer

    const spot = event => { const { left, top } = box.getBoundingClientRect(); return [(event.clientX - left) * density(), (event.clientY - top) * density()]; };
    let isHeld = false;
    box.addEventListener('pointerdown', event => {
      if (event.button || !clock.press(...spot(event))) return;
      isHeld = true;
      box.setPointerCapture(event.pointerId);
      box.classList.add('fist');
    });
    box.addEventListener('pointermove', event => {
      clock.point(...spot(event));
      if (!isHeld) box.classList.toggle('hand', clock.is_near(...spot(event)));
    });
    const drop = () => { if (isHeld) clock.let_go(); isHeld = false; box.classList.remove('fist'); };
    for (const name of ['pointerup', 'pointercancel']) box.addEventListener(name, drop);
    // A finger on a worker carries them. Anywhere else, it moves the page.
    box.addEventListener('touchstart', event => { if (clock.is_near(...spot(event.touches[0]))) event.preventDefault(); }, { passive: false });

    // The buttons

    const choices = (id, all, key, first) => {
      const buttons = all.map(([word, title]) => {
        const button = make('button', { type: 'button', textContent: title });
        button.setAttribute('aria-pressed', word === first);
        button.addEventListener('click', () => {
          for (const other of buttons) other.setAttribute('aria-pressed', other === button);
          choose(`${key}=${word}`);
        });
        return button;
      });
      $(id).append(...buttons);
    };
    choices('themes', THEMES, 'theme', 'blue');
    choices('skies', SKIES, 'weather', 'clear');
    for (const [what, title] of ACTS) {
      const button = make('button', { type: 'button', textContent: title });
      button.addEventListener('click', () => clock.show(what));
      $('acts').append(button);
    }
    if (box.requestFullscreen) {
      const button = make('button', { type: 'button', textContent: 'Full screen' });
      button.addEventListener('click', () => box.requestFullscreen().catch(() => {}));
      $('acts').append(button);
    }
    if (TOFFEE) $('pay').addEventListener('click', () => clock.show(4));
    $('desk').hidden = false;
    box.classList.add('on');
    requestAnimationFrame(step);
  };
  // Without it, there is still a picture of the clock.
  run().catch(problem => console.warn('The live clock can not start here:', problem));
}
