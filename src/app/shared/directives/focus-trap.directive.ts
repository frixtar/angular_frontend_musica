import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';

const FOCUSABLE = [
  'a[href]',
  'area[href]',
  'button',
  'input',
  'select',
  'textarea',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

/** Modales abiertos, de abajo arriba: solo el último gestiona el tabulador. */
const openTraps: FocusTrapDirective[] = [];

/**
 * Mantiene el foco dentro de un modal mientras está montado: Tab y Mayús+Tab
 * dan la vuelta entre sus elementos y nunca pasan a la página de detrás. Al
 * desmontarse, devuelve el foco al elemento que lo tenía al abrirse (el botón
 * que abrió el modal), si sigue en la página.
 *
 *   <div role="dialog" aria-modal="true" appFocusTrap>…</div>
 *
 * Con modales apilados (una confirmación sobre una vista previa) solo actúa el
 * de arriba. El foco inicial lo decide cada modal.
 */
@Directive({
  selector: '[appFocusTrap]',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class FocusTrapDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);

  constructor() {
    const opener = this.document.activeElement;
    openTraps.push(this);

    inject(DestroyRef).onDestroy(() => {
      openTraps.splice(openTraps.indexOf(this), 1);
      if (opener instanceof HTMLElement && opener.isConnected && opener !== this.document.body) {
        opener.focus({ preventScroll: true });
      }
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || openTraps.at(-1) !== this) return;

    const focusable = this.focusableElements();
    const first = focusable[0];
    const last = focusable.at(-1);
    if (first === undefined || last === undefined) {
      event.preventDefault();
      return;
    }

    const active = this.document.activeElement;
    const inside = active instanceof Node && this.host.contains(active);
    if (event.shiftKey && (!inside || active === first)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (!inside || active === last)) {
      event.preventDefault();
      first.focus();
    }
  }

  private focusableElements(): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (element) =>
        element.tabIndex >= 0 &&
        !element.matches(':disabled') &&
        element.closest('[inert], [hidden]') === null &&
        (typeof element.checkVisibility !== 'function' || element.checkVisibility()),
    );
  }
}
