import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
})
export class Header {
  protected readonly enlaces = [
    { ruta: '/buscar', etiqueta: 'Buscar' },
    { ruta: '/agregar', etiqueta: 'Agregar documento' },
  ];
}
