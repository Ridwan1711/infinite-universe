import { gsap } from 'gsap';

/**
 * Preloader — the title card / entry screen.
 *
 * Because every asset in this experience is procedural (no textures or models
 * to download), there is nothing to *wait* for. The preloader therefore serves
 * a purely cinematic purpose: it establishes the title over the first, quiet
 * frames of the universe rendering behind it, and gives the user a single,
 * deliberate gesture — "Enter" — before the journey begins.
 *
 * It also doubles as the accessible entry point: the button is a real,
 * focusable <button>, so keyboard and screen-reader users get a clear start.
 */
export default class Preloader {
  constructor(ui, { onEnter }) {
    this.ui = ui;
    this.experience = ui.experience;
    this.onEnter = onEnter;
    this.root = ui.overlay;

    this.el = document.createElement('section');
    this.el.className = 'intro';
    this.el.innerHTML = `
      <div class="intro__inner">
        <p class="intro__eyebrow">A cinematic journey in real time</p>
        <h1 class="intro__title">
          <span class="intro__title-line">The Infinite</span>
          <span class="intro__title-line">Universe</span>
        </h1>
        <p class="intro__lede">
          From the first light of creation to the edge of the observable cosmos.
          Scroll to travel. Move your cursor to look around.
        </p>
        <button class="intro__enter" type="button">
          <span>Enter the Universe</span>
        </button>
        <p class="intro__hint">Best experienced with sound off and lights low.</p>
      </div>
    `;
    this.root.appendChild(this.el);

    this.button = this.el.querySelector('.intro__enter');
    this._onClick = this._onClick.bind(this);
    this.button.addEventListener('click', this._onClick);
  }

  reveal() {
    const lines = this.el.querySelectorAll('.intro__title-line');
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(
      this.el.querySelector('.intro__eyebrow'),
      { autoAlpha: 0, y: 14 },
      { autoAlpha: 1, y: 0, duration: 1.0, delay: 0.2 },
    )
      .fromTo(
        lines,
        { autoAlpha: 0, y: 40, filter: 'blur(12px)' },
        { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 1.3, stagger: 0.12 },
        '-=0.5',
      )
      .fromTo(
        this.el.querySelector('.intro__lede'),
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 1.0 },
        '-=0.7',
      )
      .fromTo(
        [this.button, this.el.querySelector('.intro__hint')],
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1 },
        '-=0.6',
      );
  }

  _onClick() {
    this.button.disabled = true;
    gsap.to(this.el, {
      autoAlpha: 0,
      duration: 1.1,
      ease: 'power2.inOut',
      onComplete: () => {
        this.destroy();
        this.onEnter?.();
      },
    });
  }

  destroy() {
    this.button?.removeEventListener('click', this._onClick);
    this.el?.remove();
  }
}
