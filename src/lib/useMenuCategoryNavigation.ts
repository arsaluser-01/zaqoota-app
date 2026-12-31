import { useCallback, useEffect, useRef } from 'react';

const readingGap = 12;
export const menuInlineOffersId = 'menu-inline-offers';
export const menuOffersReadingId = Symbol('offers in the full menu');
export type MenuReadingSection = string | number | typeof menuOffersReadingId;
const menuSectionsSelector = '[data-menu-category-section]';

type ScrollTarget = { scope: string; id: string; y?: number; deadline?: number };

export const menuScrollBehavior = (): ScrollBehavior =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'instant' : 'smooth';

function stickyMenuHeight() {
  // On phones only the rail sticks; at the desktop breakpoint the entire navigation sticks.
  return document.getElementById('menu-navigation')?.offsetHeight ||
    document.getElementById('menu-category-nav')?.offsetHeight || 0;
}

export function scrollToMenuElement(element: HTMLElement) {
  const top = Math.max(0, window.scrollY + element.getBoundingClientRect().top - stickyMenuHeight() - readingGap);
  const y = Math.min(top, Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
  window.scrollTo({ top: y, behavior: menuScrollBehavior() });
  return y;
}

/** Read a quarter of the way down the screen, reaching its bottom edge as the page ends so the last sections get a turn. */
export function menuReadingLine(top: number, height: number, scrolled: number, maxScroll: number) {
  const base = top + Math.min(Math.max(0, height - top) / 4, Math.max(0, scrolled));
  const tail = Math.min(height - base, maxScroll), remaining = maxScroll - scrolled;
  return tail > 0 && remaining < tail ? base + (height - base) * (1 - Math.max(0, remaining) / tail) : base;
}

/** Choose the last section whose heading has reached the menu's reading line. */
export function readingCategory<T extends MenuReadingSection>(sections: ReadonlyArray<{ id: T; top: number }>, line: number, beforeFirst = sections[0]?.id): T | undefined {
  let active = beforeFirst;
  for (const section of sections) {
    if (section.top > line) break;
    active = section.id;
  }
  return active;
}

export function useMenuCategoryNavigation(
  scope: string, enabled: boolean, visibleSectionIds: readonly string[],
  onActive: (id: MenuReadingSection) => void, includeOffers = false,
) {
  const target = useRef<ScrollTarget | null>(null);
  const schedule = useRef<() => void>(() => {});
  const jumpToCategory = useCallback((id: string | number) => {
    const category = String(id);
    target.current = { scope, id: category };
    onActive(category);
    schedule.current();
  }, [scope, onActive]);

  useEffect(() => {
    if (!enabled) {
      if (target.current?.y !== undefined || target.current?.scope !== scope) target.current = null;
      return;
    }
    const sectionIds = new Set(visibleSectionIds);
    let frame = 0;
    const sync = () => {
      frame = 0;
      const requested = target.current;
      if (requested?.scope === scope) {
        if (requested.y === undefined) {
          const element = requested.id === '' ? document.getElementById('menu-main')
            : sectionIds.has(requested.id) ? document.getElementById(`category-${requested.id}`) : null;
          if (element) {
            requested.deadline = performance.now() + 1500;
            requested.y = scrollToMenuElement(element);
            // A smooth jump should not highlight every section it passes on the way.
            return;
          }
          target.current = null;
        } else if (Math.abs(window.scrollY - requested.y) <= 3) {
          // Keep an explicit selection until the guest scrolls away; smooth scrolling can settle in several events.
          return;
        } else if (performance.now() < (requested.deadline ?? 0)) {
          return;
        } else {
          target.current = null;
        }
      }
      const sections: { id: MenuReadingSection; top: number }[] = Array.from(document.querySelectorAll<HTMLElement>(menuSectionsSelector))
        .map(element => ({ id: element.dataset.menuCategorySection!, top: element.getBoundingClientRect().top }))
        .filter(section => sectionIds.has(section.id));
      // The featured offer section precedes venue categories, but is not a
      // category ID: clicking Offers still opens the dedicated Offers view.
      const offers = includeOffers ? document.getElementById(menuInlineOffersId) : null;
      if (offers) sections.unshift({ id: menuOffersReadingId, top: offers.getBoundingClientRect().top });
      const next = readingCategory(sections, menuReadingLine(stickyMenuHeight() + readingGap + 4, window.innerHeight,
        window.scrollY, document.documentElement.scrollHeight - window.innerHeight), '');
      if (next !== undefined) onActive(next);
    };
    const defer = () => { if (!frame) frame = window.requestAnimationFrame(sync); };
    schedule.current = defer;
    const scrollIntent = () => { if (target.current?.y !== undefined) target.current = null; };
    const keyboardIntent = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && (event.target.matches('input, textarea, select, button') || event.target.isContentEditable)) return;
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) scrollIntent();
    };
    defer();
    window.addEventListener('scroll', defer, { passive: true });
    window.addEventListener('resize', defer);
    window.addEventListener('wheel', scrollIntent, { passive: true });
    window.addEventListener('touchstart', scrollIntent, { passive: true });
    window.addEventListener('pointerdown', scrollIntent, { passive: true });
    window.addEventListener('keydown', keyboardIntent);
    return () => {
      schedule.current = () => {};
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', defer);
      window.removeEventListener('resize', defer);
      window.removeEventListener('wheel', scrollIntent);
      window.removeEventListener('touchstart', scrollIntent);
      window.removeEventListener('pointerdown', scrollIntent);
      window.removeEventListener('keydown', keyboardIntent);
    };
  }, [enabled, visibleSectionIds, scope, onActive, includeOffers]);

  return jumpToCategory;
}
