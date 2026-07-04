import { gsap } from 'gsap';
import Preloader from './Preloader.js';
import { CHAPTERS } from '../world/chapters/index.js';
import { CHAPTER_COPY } from './chapters.data.js';

/**
 * UI — the DOM overlay: title cards, progress rail, chapter navigation and HUD.
 *
 * Design principle: the overlay is *diegetic and quiet*. It never competes with
 * the render. It is `pointer-events: none` by default so the whole screen stays
 * "grabbable" for the experience; only genuinely interactive controls
 * (the Enter button, chapter rail) opt back into pointer events.
 *
 * The UI is a pure consumer of state: it subscribes to Director.onChapterChange
 * and reads Director.global each frame. It never drives the simulation except
 * through the one sanctioned affordance — clicking a chapter to scroll there.
 */
export default class UI {
  constructor(experience) {
    this.experience = experience;
    this.director = experience.director;

    this.overlay = document.getElementById('overlay');
    this.scrollTrack = document.getElementById('scroll-track');
    this.fallback = document.getElementById('fallback');

    this.started = false;
    this._build();

    // React to act changes.
    this.director.onChapterChange = (i, ch) => this._showChapter(i, ch);

    // Lock scrolling behind the intro so the traveller cannot drift into the
    // journey before deliberately entering it.
    this.director.scroll.lenis.stop();

    this.preloader = new Preloader(this, { onEnter: () => this._begin() });
  }

  _build() {
    // --- HUD shell (hidden until the user enters) ---------------------------
    this.hud = document.createElement('div');
    this.hud.className = 'hud';
    this.hud.setAttribute('aria-hidden', 'true');

    this.hud.innerHTML = `
      <header class="hud__brand">
        <span class="hud__mark"></span>
        <span class="hud__brand-text">The Infinite Universe</span>
      </header>

      <div class="titlecard" aria-live="polite">
        <span class="titlecard__index">01</span>
        <div class="titlecard__body">
          <h2 class="titlecard__title"></h2>
          <p class="titlecard__subtitle"></p>
          <p class="titlecard__caption"></p>
        </div>
      </div>

      <nav class="rail" aria-label="Chapters">
        <span class="rail__progress"><span class="rail__progress-fill"></span></span>
        <ul class="rail__list"></ul>
      </nav>

      <div class="scrollhint">
        <span class="scrollhint__label">Scroll to travel</span>
        <span class="scrollhint__chevron"></span>
      </div>

      <footer class="hud__footer">
        <span class="hud__percent">0%</span>
      </footer>
    `;
    this.overlay.appendChild(this.hud);

    // Cache nodes.
    this.titleIndex = this.hud.querySelector('.titlecard__index');
    this.titleEl = this.hud.querySelector('.titlecard__title');
    this.subtitleEl = this.hud.querySelector('.titlecard__subtitle');
    this.captionEl = this.hud.querySelector('.titlecard__caption');
    this.railFill = this.hud.querySelector('.rail__progress-fill');
    this.percentEl = this.hud.querySelector('.hud__percent');
    this.scrollHint = this.hud.querySelector('.scrollhint');

    // --- Chapter rail (clickable navigation) --------------------------------
    const list = this.hud.querySelector('.rail__list');
    this.railDots = CHAPTERS.map((ch, i) => {
      const li = document.createElement('li');
      li.className = 'rail__item';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rail__dot';
      btn.setAttribute('aria-label', `Chapter ${i + 1}: ${ch.title}`);
      btn.innerHTML = `<span class="rail__tip">${String(i + 1).padStart(2, '0')} · ${ch.title}</span>`;
      btn.addEventListener('click', () => {
        // Scroll to just past the chapter start so its act is clearly framed.
        this.director.scroll.scrollTo(ch.start + ch.span * 0.15);
      });
      li.appendChild(btn);
      list.appendChild(li);
      return btn;
    });

    // Set the scroll-track height ∝ number of acts (≈ one viewport per act,
    // scaled for a slow, deliberate cinematic pace).
    const viewportsPerJourney = Math.max(12, CHAPTERS.length * 1.15);
    this.scrollTrack.style.height = `${viewportsPerJourney * 100}vh`;
  }

  /** Called by Experience.start(): reveal the title card. */
  reveal() {
    // Hide the SEO/no-webgl fallback now that the experience is live.
    if (this.fallback) this.fallback.style.display = 'none';
    this.preloader.reveal();
  }

  /** User pressed Enter: fade the HUD in and begin the journey proper. */
  _begin() {
    this.started = true;
    // Release the scroll lock so the journey can begin.
    this.director.scroll.lenis.start();
    this.hud.setAttribute('aria-hidden', 'false');
    gsap.fromTo(
      this.hud,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 1.4, ease: 'power2.out' },
    );
    // Prime the first chapter card.
    this._showChapter(0, CHAPTERS[0], true);
  }

  /** Crossfade the title card to a new act. */
  _showChapter(i, ch, instant = false) {
    if (!this.started) return;
    this.railDots.forEach((d, idx) => d.classList.toggle('is-active', idx === i));

    const copy = CHAPTER_COPY[ch.id] || { caption: '' };
    const apply = () => {
      this.titleIndex.textContent = String(i + 1).padStart(2, '0');
      this.titleEl.textContent = ch.title;
      this.subtitleEl.textContent = ch.subtitle;
      this.captionEl.textContent = copy.caption;
    };

    if (instant) {
      apply();
      gsap.fromTo(
        '.titlecard',
        { autoAlpha: 0, y: 18 },
        { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power3.out' },
      );
      return;
    }

    const card = this.hud.querySelector('.titlecard');
    gsap
      .timeline()
      .to(card, { autoAlpha: 0, y: -14, duration: 0.5, ease: 'power2.in' })
      .add(apply)
      .fromTo(
        card,
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out' },
      );
  }

  update(_delta, global) {
    if (!this.started) return;

    const pct = Math.round(global * 100);
    this.railFill.style.transform = `scaleY(${global})`;
    this.percentEl.textContent = `${pct}%`;

    // Retire the scroll hint once the traveller is underway.
    if (global > 0.012 && this.scrollHint && !this.scrollHint._hidden) {
      this.scrollHint._hidden = true;
      gsap.to(this.scrollHint, { autoAlpha: 0, duration: 0.8 });
    }
  }

  destroy() {
    this.preloader?.destroy();
    this.hud?.remove();
  }
}
