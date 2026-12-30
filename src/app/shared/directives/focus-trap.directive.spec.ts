import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FocusTrapDirective } from './focus-trap.directive';

@Component({
  imports: [FocusTrapDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button id="abrir" type="button">Abrir</button>
    @if (open()) {
      <div role="dialog" aria-modal="true" appFocusTrap>
        <button id="primero" type="button">Primero</button>
        <input id="medio" />
        <button id="desactivado" type="button" disabled>Desactivado</button>
        <button id="ultimo" type="button">Último</button>
        @if (nested()) {
          <div role="alertdialog" aria-modal="true" appFocusTrap>
            <button id="cancelar" type="button">Cancelar</button>
            <button id="confirmar" type="button">Confirmar</button>
          </div>
        }
      </div>
    }
  `,
})
class Host {
  readonly open = signal(false);
  readonly nested = signal(false);
}

describe('FocusTrapDirective', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element);
    await fixture.whenStable();
  });

  afterEach(() => element.remove());

  function byId(id: string): HTMLElement {
    return element.querySelector<HTMLElement>(`#${id}`)!;
  }

  function tab(shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true });
    document.dispatchEvent(event);
    return event;
  }

  async function openFrom(opener: string): Promise<void> {
    byId(opener).focus();
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
  }

  it('Tab en el último elemento vuelve al primero, saltando los desactivados', async () => {
    await openFrom('abrir');
    byId('ultimo').focus();

    const event = tab();

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId('primero'));
  });

  it('Mayús+Tab en el primero va al último', async () => {
    await openFrom('abrir');
    byId('primero').focus();

    tab(true);

    expect(document.activeElement).toBe(byId('ultimo'));
  });

  it('entre elementos intermedios deja actuar al navegador', async () => {
    await openFrom('abrir');
    byId('primero').focus();

    expect(tab().defaultPrevented).toBe(false);
  });

  it('si el foco está fuera del modal, Tab lo devuelve dentro', async () => {
    await openFrom('abrir');
    expect(document.activeElement).toBe(byId('abrir'));

    tab();

    expect(document.activeElement).toBe(byId('primero'));
  });

  it('al cerrarse devuelve el foco a quien lo abrió', async () => {
    await openFrom('abrir');
    byId('medio').focus();

    fixture.componentInstance.open.set(false);
    await fixture.whenStable();

    expect(document.activeElement).toBe(byId('abrir'));
  });

  it('con modales apilados solo actúa el de arriba y luego devuelve el foco al de abajo', async () => {
    await openFrom('abrir');
    byId('ultimo').focus();
    fixture.componentInstance.nested.set(true);
    await fixture.whenStable();
    byId('confirmar').focus();

    tab();
    expect(document.activeElement).toBe(byId('cancelar'));

    fixture.componentInstance.nested.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(byId('ultimo'));

    tab();
    expect(document.activeElement).toBe(byId('primero'));
  });

  it('no hace nada con teclas que no son Tab', async () => {
    await openFrom('abrir');
    byId('ultimo').focus();

    const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(byId('ultimo'));
  });
});
