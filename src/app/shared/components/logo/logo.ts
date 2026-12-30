import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Logotipo de Xuxpe: tres puntas de lanza de trazo. Se pinta con `currentColor`,
 * así que toma el color del texto que lo rodea (oscuro en la cabecera, claro en
 * el panel de acceso). Es decorativo: el nombre siempre va escrito al lado.
 */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    class: 'inline-flex shrink-0',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
  },
  template: `
    <svg
      viewBox="0 0 48 48"
      width="100%"
      height="100%"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linejoin="round"
      focusable="false"
    >
      <path
        d="M9 9l6 16-3.5 6h-5L3 25zM3 25l6-3 6 3M9 12.5V31M6 31l-.5 3h7l-.5-3M7.5 34v12M10.5 34v12"
      />
      <path
        d="M24 2l7 19-4 7h-6l-4-7zM17 21l7-3.5 7 3.5M24 6v22M20.5 28l-.5 3h8l-.5-3M22.5 31v15M25.5 31v15"
      />
      <path
        d="M39 9l6 16-3.5 6h-5L33 25zM33 25l6-3 6 3M39 12.5V31M36 31l-.5 3h7l-.5-3M37.5 34v12M40.5 34v12"
      />
    </svg>
  `,
})
export class Logo {
  readonly size = input(36);
}
