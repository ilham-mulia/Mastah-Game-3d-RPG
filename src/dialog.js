const LETTERS_PER_SECOND = 40;
const ANSWER_KEYS = { 1: ['F'], 2: ['F', 'Esc'], 3: ['F', 'E', 'Esc'] };

// Conversation box at the bottom of the screen. Text types itself out; F, Space, Enter or a
// click finishes the line, then moves on. The last line may offer up to three choices.
export class Dialog {
  constructor() {
    this.el = document.getElementById('dialog');
    this.el.innerHTML = '<h2><b></b> <span></span></h2><p></p><div class="answers"></div>';
    this.nameEl = this.el.querySelector('b');
    this.roleEl = this.el.querySelector('span');
    this.textEl = this.el.querySelector('p');
    this.answersEl = this.el.querySelector('.answers');
    this.isOpen = false;

    this.el.addEventListener('click', (e) => {
      if (!e.target.closest('button')) this.next();
    });
    addEventListener('keydown', (e) => {
      if (!this.isOpen || e.repeat) return;
      const forward = ['KeyF', 'Space', 'Enter'].includes(e.code);
      const middle = e.code === 'KeyE' && this.choosing && this.choices.length === 3;
      if (!forward && !middle && e.code !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation(); // Esc leaves the conversation without also pausing the game
      if (middle) this.finish(this.choices[1]);
      else if (forward) this.next();
      else this.finish(this.choices.at(-1));
    });
  }

  // choices: [{ text, run }]. The first is the default answer (F), the last one is also Esc.
  open({ name, role, lines, choices = [{ text: 'Selesai' }], onClose }) {
    Object.assign(this, { lines, choices, onClose, index: 0, isOpen: true });
    this.nameEl.textContent = name;
    this.roleEl.textContent = role;
    this.el.hidden = false;
    this.startLine();
  }

  startLine() {
    this.shown = 0;
    this.textEl.textContent = '';
    this.answersEl.replaceChildren();
  }

  get line() {
    return this.lines[this.index];
  }

  get isLast() {
    return this.index === this.lines.length - 1;
  }

  // Are the answers on the screen?
  get choosing() {
    return this.isLast && this.shown >= this.line.length;
  }

  update(dt) {
    if (!this.isOpen || this.shown >= this.line.length) return;
    this.shown += dt * LETTERS_PER_SECOND;
    this.textEl.textContent = this.line.slice(0, Math.floor(this.shown));
    if (this.shown >= this.line.length) this.showAnswers();
  }

  showAnswers() {
    const answers = this.isLast ? this.choices : [{ text: 'Lanjut' }];
    this.answersEl.replaceChildren(...answers.map((choice, i) => {
      const button = document.createElement('button');
      const key = document.createElement('kbd');
      key.textContent = ANSWER_KEYS[answers.length][i];
      button.append(key, choice.text);
      button.onclick = () => (this.isLast ? this.finish(choice) : this.next());
      return button;
    }));
  }

  next() {
    if (this.shown < this.line.length) {
      this.shown = this.line.length;
      this.textEl.textContent = this.line;
      this.showAnswers();
    } else if (this.isLast) {
      this.finish(this.choices[0]);
    } else {
      this.index++;
      this.startLine();
    }
  }

  finish(choice) {
    this.isOpen = false;
    this.el.hidden = true;
    // An answer may open the next conversation right away.
    choice.run?.();
    if (!this.isOpen) this.onClose?.();
  }
}
