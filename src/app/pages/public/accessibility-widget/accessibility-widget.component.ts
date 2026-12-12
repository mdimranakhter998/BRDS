import { Component, OnDestroy, OnInit, ViewEncapsulation } from '@angular/core';

interface A11ySettings {
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  textAlign: string;
  highContrast: boolean;
  darkMode: boolean;
  invertColors: boolean;
  grayscale: boolean;
  underlineLinks: boolean;
  highlightLinks: boolean;
  bigCursor: boolean;
  pauseAnimations: boolean;
  hideImages: boolean;
  readingGuide: boolean;
  readingMask: boolean;
  textToSpeech: boolean;
  muteAudio: boolean;
  readableFont: boolean;
  highlightHeadings: boolean;
  pageColor: string;
}

@Component({
  selector: 'app-accessibility-widget',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  template: `
    <div id="a11y-announcer" class="visually-hidden-a11y" aria-live="polite" aria-atomic="true"></div>
    <div id="a11y-reading-guide"></div>
    <div id="a11y-reading-mask-top"></div>
    <div id="a11y-reading-mask-bottom"></div>

    <button
      id="accessibility-btn"
      type="button"
      aria-haspopup="dialog"
      aria-expanded="false"
      aria-controls="accessibility-panel"
      aria-label="Open Accessibility Settings Panel (Shortcut: Alt + A)"
      title="Accessibility Settings (Alt + A)"
    >
      <i class="fas fa-universal-access" aria-hidden="true"></i>
    </button>

    <div
      id="accessibility-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="panel-title"
      aria-hidden="true"
    >
      <div class="panel-header">
        <h2 id="panel-title">
          <i class="fas fa-universal-access me-2" aria-hidden="true"></i>
          Accessibility
        </h2>
        <div style="display: flex; align-items: center; gap: 8px">
          <span
            id="activeCountBadge"
            style="
              background: rgba(255, 255, 255, 0.22);
              color: #ffffff;
              font-size: 0.75rem;
              font-weight: 700;
              padding: 2px 8px;
              border-radius: 12px;
              transition: all 0.2s ease;
            "
          >0 / 3</span>
          <button
            type="button"
            class="close-btn"
            id="closePanel"
            aria-label="Close Accessibility Panel (Escape)"
          >&times;</button>
        </div>
      </div>

      <div id="a11y-limit-alert" class="limit-banner">
        <i class="fas fa-exclamation-triangle me-1" aria-hidden="true"></i> Max 3 options allowed. Disable one first.
      </div>

      <div class="panel-body">
        <div class="panel-section">
          <h3>Text Adjustments</h3>
          <div class="control-group">
            <label id="fontSizeLabel">Font Size</label>
            <div class="btn-group-control" role="group" aria-labelledby="fontSizeLabel">
              <button type="button" class="btn font-sm" data-size="14" aria-pressed="false" aria-label="Small font size (14 pixels)">A-</button>
              <button type="button" class="btn font-md active" data-size="16" aria-pressed="true" aria-label="Default font size (16 pixels)">A</button>
              <button type="button" class="btn font-lg" data-size="18" aria-pressed="false" aria-label="Large font size (18 pixels)">A+</button>
              <button type="button" class="btn font-xl" data-size="20" aria-pressed="false" aria-label="Extra large font size (20 pixels)">A++</button>
            </div>
          </div>

          <div class="control-group mt-2">
            <label id="textAlignLabel">Text Align</label>
            <div class="btn-group-control" role="group" aria-labelledby="textAlignLabel">
              <button type="button" class="btn align-btn" data-align="left" aria-label="Align text left"><i class="fas fa-align-left" aria-hidden="true"></i></button>
              <button type="button" class="btn align-btn" data-align="center" aria-label="Align text center"><i class="fas fa-align-center" aria-hidden="true"></i></button>
              <button type="button" class="btn align-btn" data-align="right" aria-label="Align text right"><i class="fas fa-align-right" aria-hidden="true"></i></button>
              <button type="button" class="btn align-btn" data-align="justify" aria-label="Justify text"><i class="fas fa-align-justify" aria-hidden="true"></i></button>
            </div>
          </div>

          <div class="control-group mt-2">
            <label for="lineHeight">Line Height</label>
            <div class="slider-value" id="lineHeightValue" aria-hidden="true">1.5</div>
          </div>
          <input type="range" class="form-range" id="lineHeight" min="1.2" max="2.5" step="0.1" value="1.5" />

          <div class="control-group mt-2">
            <label for="letterSpacing">Letter Spacing</label>
            <div class="slider-value" id="letterSpacingValue" aria-hidden="true">0px</div>
          </div>
          <input type="range" class="form-range" id="letterSpacing" min="0" max="2" step="0.1" value="0" />

          <div class="control-group mt-2">
            <label for="wordSpacing">Word Spacing</label>
            <div class="slider-value" id="wordSpacingValue" aria-hidden="true">0px</div>
          </div>
          <input type="range" class="form-range" id="wordSpacing" min="0" max="4" step="0.5" value="0" />
        </div>

        <div class="panel-section">
          <h3>Visual Adjustments</h3>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="highContrast">High Contrast Mode</label><input class="form-check-input" type="checkbox" id="highContrast" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="darkMode">Dark Mode</label><input class="form-check-input" type="checkbox" id="darkMode" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="invertColors">Invert Colors</label><input class="form-check-input" type="checkbox" id="invertColors" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="grayscale">Grayscale</label><input class="form-check-input" type="checkbox" id="grayscale" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="underlineLinks">Underline Links</label><input class="form-check-input" type="checkbox" id="underlineLinks" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="highlightLinks">Highlight Links</label><input class="form-check-input" type="checkbox" id="highlightLinks" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="bigCursor">Big Cursor</label><input class="form-check-input" type="checkbox" id="bigCursor" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="pauseAnimations">Pause Animations</label><input class="form-check-input" type="checkbox" id="pauseAnimations" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="hideImages">Hide Images</label><input class="form-check-input" type="checkbox" id="hideImages" role="switch" /></div>
        </div>

        <div class="panel-section">
          <h3>Reading &amp; Focus Aids</h3>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="readingGuide">Reading Guide</label><input class="form-check-input" type="checkbox" id="readingGuide" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="readingMask">Reading Mask</label><input class="form-check-input" type="checkbox" id="readingMask" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="readableFont">Readable Font</label><input class="form-check-input" type="checkbox" id="readableFont" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="highlightHeadings">Highlight Headings</label><input class="form-check-input" type="checkbox" id="highlightHeadings" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="textToSpeech">Text to Speech</label><input class="form-check-input" type="checkbox" id="textToSpeech" role="switch" /></div>
          <div class="form-check form-switch mb-2"><label class="form-check-label" for="muteAudio">Mute All Sounds</label><input class="form-check-input" type="checkbox" id="muteAudio" role="switch" /></div>
        </div>

        <div class="panel-section panel-actions-section">
          <div class="panel-actions-card">
            <div class="panel-actions-row">
              <button type="button" class="btn-creative btn-creative-apply" id="applySettings" aria-label="Apply settings and close accessibility panel">
                <span class="btn-creative-content">
                  <i class="fas fa-circle-check" aria-hidden="true"></i>
                  <span>Apply &amp; Close</span>
                </span>
                <span class="btn-glow-pulse" aria-hidden="true"></span>
              </button>
              <button type="button" class="btn-creative btn-creative-reset" id="resetSettings" aria-label="Reset all accessibility settings to default">
                <span class="btn-creative-content">
                  <i class="fas fa-rotate-right" aria-hidden="true"></i>
                  <span>Reset All</span>
                </span>
              </button>
            </div>
            <div class="panel-actions-footnote">
              <i class="fas fa-shield-halved" aria-hidden="true"></i>
              <span><small>Preferences save automatically in your browser</small></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .visually-hidden-a11y {
      position: absolute !important; width: 1px !important; height: 1px !important;
      padding: 0 !important; margin: -1px !important; overflow: hidden !important;
      clip: rect(0, 0, 0, 0) !important; white-space: nowrap !important; border: 0 !important;
    }
    body.apply-line-height *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *):not(i):not(svg) { line-height: var(--line-height-base) !important; }
    body.apply-letter-spacing *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *):not(i):not(svg) { letter-spacing: var(--letter-spacing-base) !important; }
    body.apply-word-spacing *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *):not(i):not(svg) { word-spacing: var(--word-spacing-base) !important; }
    body.text-align-left *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *) { text-align: left !important; }
    body.text-align-center *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *) { text-align: center !important; }
    body.text-align-right *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *) { text-align: right !important; }
    body.text-align-justify *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *) { text-align: justify !important; }
    body.a11y-font-sm p, body.a11y-font-sm span:not(#accessibility-panel *):not(#accessibility-btn *), body.a11y-font-sm a:not(#accessibility-panel *) { font-size: 14px !important; }
    body.a11y-font-lg p, body.a11y-font-lg span:not(#accessibility-panel *):not(#accessibility-btn *), body.a11y-font-lg a:not(#accessibility-panel *) { font-size: 18px !important; }
    body.a11y-font-xl p, body.a11y-font-xl span:not(#accessibility-panel *):not(#accessibility-btn *), body.a11y-font-xl a:not(#accessibility-panel *) { font-size: 20px !important; }
    body.high-contrast { background-color: #000000 !important; color: #ffffff !important; }
    body.high-contrast *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *) { background-color: #000000 !important; color: #ffffff !important; border-color: #666666 !important; background-image: none !important; box-shadow: none !important; }
    body.high-contrast a:not(#accessibility-panel *):not(#accessibility-btn *) { color: #ffff00 !important; text-decoration: underline !important; }
    body.dark-mode { background-color: #121212 !important; color: #e0e0e0 !important; }
    body.dark-mode *:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn):not(#accessibility-btn *) { background-color: #121212 !important; color: #e0e0e0 !important; border-color: #333333 !important; background-image: none !important; }
    body.dark-mode a:not(#accessibility-panel *):not(#accessibility-btn *) { color: #8ab4f8 !important; }
    html.invert-colors { filter: invert(100%) hue-rotate(180deg) !important; }
    html.invert-colors #accessibility-panel, html.invert-colors #accessibility-btn, html.invert-colors img, html.invert-colors video { filter: invert(100%) hue-rotate(180deg) !important; }
    html.grayscale header, html.grayscale main, html.grayscale footer, body.grayscale header, body.grayscale main, body.grayscale footer { filter: grayscale(100%) !important; }
    body.underline-links a:not(#accessibility-panel *):not(#accessibility-btn *) { text-decoration: underline !important; text-underline-offset: 4px !important; }
    body.highlight-links a:not(#accessibility-panel *):not(#accessibility-btn *) { outline: 3px solid #09377c !important; outline-offset: 3px !important; background-color: rgba(9, 55, 124, 0.12) !important; }
    body.big-cursor, body.big-cursor * { cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'%3E%3Ccircle cx='18' cy='18' r='16' fill='%2309377c' opacity='0.3'/%3E%3Cpolygon points='4,4 14,32 18,22 28,18' fill='%2309377c' stroke='%23ffffff' stroke-width='2'/%3E%3C/svg%3E") 4 4, auto !important; }
    body.readable-font *:not(i):not(svg):not(#accessibility-panel *):not(#accessibility-btn *) { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif !important; }
    body.highlight-headings h1:not(#accessibility-panel *), body.highlight-headings h2:not(#accessibility-panel *), body.highlight-headings h3:not(#accessibility-panel *) { background-color: #ffeb3b !important; color: #000000 !important; padding: 0.15rem 0.5rem !important; border-radius: 4px !important; }
    body.pause-animations *, body.pause-animations *::before, body.pause-animations *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; }
    body.hide-images img:not(#accessibility-panel *), body.hide-images video { opacity: 0 !important; visibility: hidden !important; }
    body.has-page-color, body.has-page-color header, body.has-page-color footer, body.has-page-color section:not(.page-banner), body.has-page-color .brds-card, body.has-page-color div:not(#accessibility-panel):not(#accessibility-panel *):not(#accessibility-btn) { background-color: var(--body-bg) !important; }
    body.has-page-color .btn-brds-primary, body.has-page-color .btn-brds-orange { background-color: #0D3558 !important; border-color: #0D3558 !important; color: #FFFFFF !important; }

    #a11y-reading-guide { position: fixed; left: 0; top: 50%; width: 100vw; height: 14px; background: rgba(9, 55, 124, 0.35); border-top: 2px solid #09377c; border-bottom: 2px solid #09377c; pointer-events: none; z-index: 2147483640; display: none; transform: translateY(-50%); }
    body.reading-guide-active #a11y-reading-guide { display: block; }
    #a11y-reading-mask-top, #a11y-reading-mask-bottom { position: fixed; left: 0; width: 100vw; background: rgba(0, 0, 0, 0.65); pointer-events: none; z-index: 2147483639; display: none; }
    #a11y-reading-mask-top { top: 0; height: calc(50vh - 45px); }
    #a11y-reading-mask-bottom { top: calc(50vh + 45px); height: calc(50vh - 45px); }
    body.reading-mask-active #a11y-reading-mask-top, body.reading-mask-active #a11y-reading-mask-bottom { display: block; }

    #accessibility-btn { position: fixed !important; right: 0 !important; top: 50vh !important; transform: translateY(-50%) !important; background-color: #0D3558 !important; color: #FFFFFF !important; padding: 12px 10px !important; border-radius: 10px 0 0 10px !important; border: 1px solid rgba(243, 154, 39, 0.45) !important; border-right: none !important; cursor: pointer; z-index: 2147483646 !important; box-shadow: 0 6px 18px rgba(13, 53, 88, 0.28) !important; display: flex; align-items: center; justify-content: center; transition: padding-right 0.2s ease, background-color 0.2s ease; font-family: 'Noto Sans', 'Noto Sans Devanagari', sans-serif !important; }
    #accessibility-btn:hover { background-color: #17618B !important; padding-right: 14px !important; }
    #accessibility-btn i { font-size: 22px !important; line-height: 1 !important; color: #F39A27 !important; }

    #accessibility-panel { position: fixed !important; top: 50vh !important; right: -370px; transform: translateY(-50%) !important; width: 335px !important; max-width: 90vw !important; background: #FFFFFF !important; color: #526579 !important; box-shadow: -8px 0 30px rgba(13, 53, 88, 0.22) !important; border-radius: 14px 0 0 14px !important; z-index: 2147483647 !important; transition: right 0.25s ease, visibility 0.25s; overflow: hidden; font-family: 'Noto Sans', 'Noto Sans Devanagari', sans-serif !important; font-size: 14px !important; visibility: hidden; border-left: 3px solid #F39A27 !important; }
    #accessibility-panel.active { right: 0 !important; visibility: visible; }
    #accessibility-panel .panel-header { padding: 10px 18px !important; background: linear-gradient(135deg, #0D3558 0%, #17618B 100%) !important; color: #FFFFFF !important; display: flex; justify-content: space-between; align-items: center; }
    #accessibility-panel .panel-header h2 { margin: 0; font-size: 16px !important; font-weight: 700; color: #FFFFFF !important; display: flex; align-items: center; }
    #accessibility-panel .panel-header .close-btn { background: transparent !important; border: none !important; color: #FFFFFF !important; font-size: 24px !important; cursor: pointer; line-height: 1; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
    #accessibility-panel .limit-banner { display: none; background-color: #fff3cd; color: #664d03; padding: 7px 14px; font-size: 12px; font-weight: 600; text-align: center; border-bottom: 1px solid #ffe69c; }
    #accessibility-panel .panel-body { padding: 16px 18px !important; max-height: 74vh !important; overflow-y: auto; background-color: #FFFFFF !important; color: #526579 !important; }
    #accessibility-panel .panel-section { margin-bottom: 18px !important; }
    #accessibility-panel .panel-section h3 { font-size: 13px !important; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px !important; color: #0D3558 !important; border-left: 3px solid #F39A27 !important; border-bottom: 2px solid #DFE8F0 !important; padding: 4px 8px !important; background: #F4F8FC !important; border-radius: 0 6px 0 0 !important; }
    #accessibility-panel .control-group { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px !important; }
    #accessibility-panel .control-group label { font-weight: 600; font-size: 13px !important; color: #103858 !important; }
    #accessibility-panel .btn-group-control { display: flex; gap: 4px; }
    #accessibility-panel .btn-group-control .btn { padding: 4px 9px !important; font-size: 12px !important; font-weight: 600; border-radius: 6px !important; border: 1px solid #0D3558 !important; color: #0D3558 !important; background: transparent !important; cursor: pointer; }
    #accessibility-panel .btn-group-control .btn.active, #accessibility-panel .btn-group-control .btn:hover { background-color: #0D3558 !important; color: #FFFFFF !important; }
    #accessibility-panel .slider-value { min-width: 44px; text-align: right; font-weight: 700; font-size: 13px !important; color: #0D3558 !important; }
    #accessibility-panel .form-check { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px !important; padding-left: 0; }
    #accessibility-panel .form-check-label { font-weight: 500; font-size: 13px !important; color: #103858 !important; cursor: pointer; }
    #accessibility-panel .form-check-input:checked { background-color: #15945B !important; border-color: #15945B !important; }
    #accessibility-panel .panel-actions-card { background: #F4F8FC !important; border: 1px solid #DFE8F0 !important; border-radius: 14px !important; padding: 12px !important; }
    #accessibility-panel .panel-actions-row { display: flex !important; gap: 8px !important; width: 100% !important; }
    #accessibility-panel .btn-creative { flex: 1 1 0 !important; min-height: 40px !important; border-radius: 10px !important; font-size: 13px !important; font-weight: 600 !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; cursor: pointer !important; }
    #accessibility-panel .btn-creative-apply { background: #0D3558 !important; border: none !important; color: #FFFFFF !important; }
    #accessibility-panel .btn-creative-apply:hover { background: #17618B !important; }
    #accessibility-panel .btn-creative-reset { background: #FFFFFF !important; border: 1.5px solid #F39A27 !important; color: #0D3558 !important; }
    #accessibility-panel .btn-creative-reset:hover { background: #F39A27 !important; color: #FFFFFF !important; }
    #accessibility-panel .panel-actions-footnote { margin-top: 8px !important; font-size: 11px !important; color: #526579 !important; text-align: center !important; display: flex !important; align-items: center !important; justify-content: center !important; gap: 5px !important; }
    @media (max-width: 576px) {
      #accessibility-panel { width: 100% !important; max-width: 100vw !important; border-radius: 0 !important; right: -100% !important; }
      #accessibility-panel.active { right: 0 !important; }
    }
  `]
})
export class AccessibilityWidgetComponent implements OnInit, OnDestroy {
  private readonly MAX_ALLOWED_OPTIONS = 3;
  private readonly defaultSettings: A11ySettings = {
    fontSize: 16, lineHeight: 1.5, letterSpacing: 0, wordSpacing: 0, textAlign: '',
    highContrast: false, darkMode: false, invertColors: false, grayscale: false,
    underlineLinks: false, highlightLinks: false, bigCursor: false, pauseAnimations: false,
    hideImages: false, readingGuide: false, readingMask: false, textToSpeech: false,
    muteAudio: false, readableFont: false, highlightHeadings: false, pageColor: ''
  };
  private settings: A11ySettings = { ...this.defaultSettings };
  private cleanupFns: (() => void)[] = [];

  ngOnInit(): void {
    try {
      const stored = localStorage.getItem('accessibilitySettings');
      if (stored) this.settings = { ...this.defaultSettings, ...JSON.parse(stored) };
    } catch {}
    this.initWidget();
  }

  ngOnDestroy(): void {
    this.cleanupFns.forEach((fn) => fn());
  }

  private initWidget(): void {
    const btn = document.getElementById('accessibility-btn');
    const panel = document.getElementById('accessibility-panel');
    const closeBtn = document.getElementById('closePanel');
    const applyBtn = document.getElementById('applySettings');
    const resetBtn = document.getElementById('resetSettings');
    const announcer = document.getElementById('a11y-announcer');
    const activeCountBadge = document.getElementById('activeCountBadge');
    const limitAlert = document.getElementById('a11y-limit-alert');
    if (!btn || !panel || !closeBtn) return;

    const countActive = (s: A11ySettings = this.settings): number => {
      let c = 0;
      if (s.fontSize !== 16) c++;
      if (s.textAlign !== '') c++;
      if (s.lineHeight !== 1.5) c++;
      if (s.letterSpacing !== 0) c++;
      if (s.wordSpacing !== 0) c++;
      if (s.highContrast) c++;
      if (s.darkMode) c++;
      if (s.invertColors) c++;
      if (s.grayscale) c++;
      if (s.underlineLinks) c++;
      if (s.highlightLinks) c++;
      if (s.bigCursor) c++;
      if (s.pauseAnimations) c++;
      if (s.hideImages) c++;
      if (s.readingGuide) c++;
      if (s.readingMask) c++;
      if (s.textToSpeech) c++;
      if (s.muteAudio) c++;
      if (s.readableFont) c++;
      if (s.highlightHeadings) c++;
      if (s.pageColor !== '') c++;
      return c;
    };

    const announce = (msg: string) => {
      if (!announcer) return;
      announcer.textContent = '';
      setTimeout(() => (announcer.textContent = msg), 50);
    };

    const showLimit = () => {
      if (limitAlert) {
        limitAlert.style.display = 'block';
        setTimeout(() => (limitAlert.style.display = 'none'), 3500);
      }
      announce('Maximum of 3 accessibility options allowed.');
    };

    const save = () => {
      try {
        localStorage.setItem('accessibilitySettings', JSON.stringify(this.settings));
      } catch {}
    };

    const applyDOM = () => {
      const docEl = document.documentElement;
      const body = document.body;
      docEl.style.fontSize = (this.settings.fontSize / 16) * 100 + '%';
      docEl.style.setProperty('--font-size-base', this.settings.fontSize + 'px');
      body.classList.remove('a11y-font-sm', 'a11y-font-md', 'a11y-font-lg', 'a11y-font-xl');
      if (this.settings.fontSize === 14) body.classList.add('a11y-font-sm');
      else if (this.settings.fontSize === 16) body.classList.add('a11y-font-md');
      else if (this.settings.fontSize === 18) body.classList.add('a11y-font-lg');
      else if (this.settings.fontSize === 20) body.classList.add('a11y-font-xl');

      body.classList.remove('text-align-left', 'text-align-center', 'text-align-right', 'text-align-justify');
      if (this.settings.textAlign) body.classList.add('text-align-' + this.settings.textAlign);

      docEl.style.setProperty('--line-height-base', String(this.settings.lineHeight));
      docEl.style.setProperty('--letter-spacing-base', this.settings.letterSpacing + 'px');
      docEl.style.setProperty('--word-spacing-base', this.settings.wordSpacing + 'px');
      body.classList.toggle('apply-line-height', this.settings.lineHeight !== 1.5);
      body.classList.toggle('apply-letter-spacing', this.settings.letterSpacing !== 0);
      body.classList.toggle('apply-word-spacing', this.settings.wordSpacing !== 0);

      if (this.settings.pageColor && !this.settings.highContrast && !this.settings.darkMode && !this.settings.invertColors) {
        docEl.style.setProperty('--body-bg', this.settings.pageColor);
        body.style.backgroundColor = this.settings.pageColor;
        body.classList.add('has-page-color');
      } else {
        docEl.style.removeProperty('--body-bg');
        body.style.removeProperty('background-color');
        body.classList.remove('has-page-color');
      }

      body.classList.toggle('high-contrast', this.settings.highContrast);
      body.classList.toggle('dark-mode', this.settings.darkMode);
      docEl.classList.toggle('invert-colors', this.settings.invertColors);
      docEl.classList.toggle('grayscale', this.settings.grayscale);
      body.classList.toggle('grayscale', this.settings.grayscale);
      body.classList.toggle('underline-links', this.settings.underlineLinks);
      body.classList.toggle('highlight-links', this.settings.highlightLinks);
      body.classList.toggle('big-cursor', this.settings.bigCursor);
      body.classList.toggle('pause-animations', this.settings.pauseAnimations);
      body.classList.toggle('hide-images', this.settings.hideImages);
      body.classList.toggle('readable-font', this.settings.readableFont);
      body.classList.toggle('highlight-headings', this.settings.highlightHeadings);
      body.classList.toggle('reading-guide-active', this.settings.readingGuide);
      body.classList.toggle('reading-mask-active', this.settings.readingMask);

      if (activeCountBadge) {
        const count = countActive();
        activeCountBadge.textContent = count >= this.MAX_ALLOWED_OPTIONS ? `${count} / 3 (Max)` : `${count} / 3`;
        activeCountBadge.style.backgroundColor = count >= this.MAX_ALLOWED_OPTIONS ? '#ffeb3b' : 'rgba(255,255,255,0.22)';
        activeCountBadge.style.color = count >= this.MAX_ALLOWED_OPTIONS ? '#000000' : '#ffffff';
      }
    };

    const togglePanel = () => {
      const open = !panel.classList.contains('active');
      panel.classList.toggle('active', open);
      panel.setAttribute('aria-hidden', String(!open));
      btn.setAttribute('aria-expanded', String(open));
      if (open) setTimeout(() => closeBtn.focus(), 80);
      else btn.focus();
    };

    btn.addEventListener('click', togglePanel);
    closeBtn.addEventListener('click', togglePanel);
    applyBtn?.addEventListener('click', () => {
      applyDOM();
      save();
      togglePanel();
    });
    resetBtn?.addEventListener('click', () => {
      this.settings = { ...this.defaultSettings };
      try { localStorage.removeItem('accessibilitySettings'); } catch {}
      applyDOM();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        togglePanel();
      } else if (e.key === 'Escape' && panel.classList.contains('active')) {
        togglePanel();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    this.cleanupFns.push(() => document.removeEventListener('keydown', onKeyDown));

    const speakText = (text: string) => {
      if (!('speechSynthesis' in window) || !this.settings.textToSpeech) return;
      const clean = text.trim();
      if (!clean) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    };

    const onMouseUp = () => {
      if (!this.settings.textToSpeech) return;
      const sel = window.getSelection()?.toString() ?? '';
      if (sel.trim().length > 0) speakText(sel);
    };

    const onMouseOver = (e: MouseEvent) => {
      if (!this.settings.textToSpeech) return;
      const target = e.target as HTMLElement | null;
      if (!target || panel.contains(target) || btn.contains(target)) return;
      if (target.children.length <= 1) {
        const text = target.innerText || target.textContent || '';
        if (text.trim().length > 0 && text.trim().length < 1000) {
          speakText(text);
        }
      }
    };

    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('mouseover', onMouseOver);
    this.cleanupFns.push(() => {
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('mouseover', onMouseOver);
    });

    panel.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) => {
      b.addEventListener('click', () => {
        const size = Number(b.dataset['size']);
        const temp = { ...this.settings, fontSize: size };
        if (countActive(temp) > this.MAX_ALLOWED_OPTIONS) return showLimit();
        this.settings.fontSize = size;
        applyDOM();
        save();
      });
    });

    panel.querySelectorAll<HTMLButtonElement>('[data-align]').forEach((b) => {
      b.addEventListener('click', () => {
        const align = b.dataset['align'] || '';
        const next = this.settings.textAlign === align ? '' : align;
        const temp = { ...this.settings, textAlign: next };
        if (countActive(temp) > this.MAX_ALLOWED_OPTIONS) return showLimit();
        this.settings.textAlign = next;
        applyDOM();
        save();
      });
    });

    const bindRange = (id: string, key: 'lineHeight' | 'letterSpacing' | 'wordSpacing', suffix = '') => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      const valEl = document.getElementById(id + 'Value');
      el?.addEventListener('input', () => {
        const val = parseFloat(el.value);
        const temp = { ...this.settings, [key]: val };
        if (countActive(temp) > this.MAX_ALLOWED_OPTIONS) {
          el.value = String(this.settings[key]);
          return showLimit();
        }
        this.settings[key] = val;
        if (valEl) valEl.textContent = val + suffix;
        applyDOM();
        save();
      });
    };
    bindRange('lineHeight', 'lineHeight');
    bindRange('letterSpacing', 'letterSpacing', 'px');
    bindRange('wordSpacing', 'wordSpacing', 'px');

    const checkboxKeys: (keyof A11ySettings)[] = [
      'highContrast', 'darkMode', 'invertColors', 'grayscale', 'underlineLinks',
      'highlightLinks', 'bigCursor', 'pauseAnimations', 'hideImages', 'readingGuide',
      'readingMask', 'textToSpeech', 'muteAudio', 'readableFont', 'highlightHeadings'
    ];
    checkboxKeys.forEach((key) => {
      const el = document.getElementById(key) as HTMLInputElement | null;
      el?.addEventListener('change', () => {
        const temp = { ...this.settings, [key]: el.checked } as A11ySettings;
        if (el.checked && countActive(temp) > this.MAX_ALLOWED_OPTIONS) {
          el.checked = false;
          return showLimit();
        }
        (this.settings[key] as boolean) = el.checked;
        applyDOM();
        save();
      });
    });

    const pageColor = document.getElementById('pageColor') as HTMLSelectElement | null;
    pageColor?.addEventListener('change', () => {
      const temp = { ...this.settings, pageColor: pageColor.value };
      if (pageColor.value && countActive(temp) > this.MAX_ALLOWED_OPTIONS) {
        pageColor.value = this.settings.pageColor;
        return showLimit();
      }
      this.settings.pageColor = pageColor.value;
      applyDOM();
      save();
    });

    applyDOM();
  }
}
