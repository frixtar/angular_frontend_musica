import { TestBed } from '@angular/core/testing';
import { Paginator, pageWindow } from './paginator';

describe('pageWindow', () => {
  it('muestra todas las páginas cuando son pocas', () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it('marca con null los huecos de más de una página', () => {
    expect(pageWindow(1, 13)).toEqual([1, 2, null, 13]);
    expect(pageWindow(7, 13)).toEqual([1, null, 6, 7, 8, null, 13]);
    expect(pageWindow(13, 13)).toEqual([1, null, 12, 13]);
  });

  it('rellena un hueco de una sola página en vez de poner «…»', () => {
    expect(pageWindow(4, 13)).toEqual([1, 2, 3, 4, 5, null, 13]);
  });
});

describe('Paginator', () => {
  async function render(currentPage: number, lastPage: number) {
    const fixture = TestBed.createComponent(Paginator);
    fixture.componentRef.setInput('currentPage', currentPage);
    fixture.componentRef.setInput('lastPage', lastPage);
    const emitted: number[] = [];
    fixture.componentInstance.pageChange.subscribe((page) => emitted.push(page));
    await fixture.whenStable();
    return { element: fixture.nativeElement as HTMLElement, emitted };
  }

  it('no se muestra con una sola página', async () => {
    const { element } = await render(1, 1);
    expect(element.querySelector('nav')).toBeNull();
  });

  it('marca la página actual y emite la elegida', async () => {
    const { element, emitted } = await render(2, 5);
    expect(element.querySelector('[aria-current="page"]')?.textContent).toContain('2');

    element.querySelector<HTMLButtonElement>('button[aria-label="Ir a la página 5"]')!.click();
    const buttons = [...element.querySelectorAll('button')];
    buttons.find((button) => button.textContent?.includes('Siguiente'))!.click();
    buttons.find((button) => button.textContent?.includes('Anterior'))!.click();
    expect(emitted).toEqual([5, 3, 1]);
  });
});
