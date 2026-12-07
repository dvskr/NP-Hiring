/**
 * The phone menu's look (components/PhoneMenu.tsx), in the header's Berry
 * Editorial material (components/Header.tsx, the owner's pick of 2026-12-07):
 * the round button is the artboard's cream circle with the #EADBD3 hairline,
 * and the card is white paper (radius 24, the full hairline, a soft plum
 * shadow). Rows are set in plum #3A1626; the page on screen takes the desktop
 * links' current look, #9C134F on the blush #FBE3EC. Group labels are small
 * berry Onest in normal case (no uppercase sticker labels), and hairlines
 * part the groups and the account row. Post a Job is the berry pill with the
 * keycap edge, as on the desktop bar; Browse Jobs is the plum pill; Create
 * account is the quiet cream pill with the hairline, as Log in is. The focus
 * ring is a 3px berry outline. Every text colour clears 4.5:1 on its ground
 * (tests/regressions/header-berry-editorial.test.ts).
 *
 * Every state lives in this stylesheet rather than in inline styles, as in
 * the header: an inline box-shadow would beat the keyboard focus ring. Each
 * focus rule restates the element's own shadow, so the global ring's shadow
 * never replaces it.
 *
 * The card sits just under the bar (the bar's footprint is 100 pixels: 18 +
 * 64 + 18) and ends above the bottom bar, whose height BottomNav publishes as
 * --bottom-nav-h. The page under the open menu is locked, so the card scrolls
 * itself and its last rows stay reachable on a short screen: the vh cap is
 * the fallback, the dvh cap wins where supported (iOS Safari's visible
 * viewport shrinks under the address bar).
 *
 * Static CSS, no interpolation: a plain style element, not styled-jsx.
 */
export const PHONE_MENU_CSS = `
.phone-menu-button {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 999px;
  color: #3A1626;
  background-color: #FFF8F2;
  border: 1px solid #EADBD3;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}
.phone-menu-button:hover,
.phone-menu-button[aria-expanded="true"] {
  color: #9C134F;
  background-color: #FBE3EC;
}
.phone-menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 98;
  background-color: rgba(58,22,38,0.18);
  animation: phone-menu-fade 0.16s ease-out;
}
.phone-menu-card {
  position: fixed;
  z-index: 99;
  top: 100px;
  left: max(16px, env(safe-area-inset-left, 0px));
  right: max(16px, env(safe-area-inset-right, 0px));
  max-height: calc(100vh - 116px - var(--bottom-nav-h, 0px));
  max-height: calc(100dvh - 116px - var(--bottom-nav-h, 0px));
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 18px 16px 14px;
  border-radius: 24px;
  background-color: #FFFFFF;
  border: 1px solid #EADBD3;
  box-shadow: 0 18px 38px rgba(58,22,38,0.14);
  color: #3A1626;
  animation: phone-menu-in 0.16s ease-out;
}
.phone-menu-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 10px;
}
.phone-menu-cta {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 15px;
  font-weight: 700;
  text-align: center;
  text-decoration: none;
  transition: background-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
}
.phone-menu-browse {
  color: #FFF8F2;
  background-color: #3A1626;
  box-shadow: none;
}
.phone-menu-post {
  color: #FFFFFF;
  background-color: #B8185F;
  box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184,24,95,0.16);
}
.phone-menu-post:hover {
  background-color: #9C134F;
}
.phone-menu-post:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #7E0F40;
}
.phone-menu-card > nav {
  margin-top: 8px;
  padding-top: 4px;
  border-top: 1px solid #EADBD3;
}
.phone-menu-label {
  margin: 10px 12px 4px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #B8185F;
}
.phone-menu-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 16px;
  font-weight: 600;
  text-decoration: none;
  color: #3A1626;
  background-color: transparent;
}
.phone-menu-link:hover {
  background-color: #FFF8F2;
}
.phone-menu-link[aria-current="page"] {
  color: #9C134F;
  background-color: #FBE3EC;
}
.phone-menu-chevron {
  flex-shrink: 0;
  color: #B8185F;
}
.phone-menu-account {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #EADBD3;
}
.phone-menu-create {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 0 20px;
  border-radius: 999px;
  font-size: 15px;
  font-weight: 700;
  text-decoration: none;
  color: #3A1626;
  background-color: #FFF8F2;
  border: 1px solid #EADBD3;
}
.phone-menu-small {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 10px 0 0;
}
.phone-menu-small-link {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  padding: 0 4px;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  color: #6B4655;
}
.phone-menu-small-link:hover {
  color: #B8185F;
  text-decoration: underline;
}
.phone-menu-button:focus-visible,
.phone-menu-card a:focus-visible,
.phone-menu-card button:focus-visible {
  outline: 3px solid #B8185F;
  outline-offset: 2px;
  box-shadow: none;
}
.phone-menu-card .phone-menu-post:focus-visible {
  box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184,24,95,0.16);
}
@keyframes phone-menu-in {
  from { opacity: 0; transform: translateY(-6px); }
}
@keyframes phone-menu-fade {
  from { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .phone-menu-card,
  .phone-menu-backdrop { animation: none; }
  .phone-menu-button,
  .phone-menu-cta { transition: none; }
  .phone-menu-post:active { transform: none; }
}
`;
