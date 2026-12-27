import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { safeHttpUrl } from '../../../../core/utils/safe-url';
import {
  durationValidator,
  uniqueComposerRolesValidator,
  uniqueTagsValidator,
  uploadFileValidator,
} from './piece-form.validators';

function composer(id: number | null, role: string): FormGroup {
  return new FormGroup({ id: new FormControl(id), contribution_role: new FormControl(role) });
}

describe('validadores del formulario de piezas', () => {
  it('permite el mismo compositor con distinto rol, pero no con el mismo', () => {
    const array = new FormArray(
      [composer(12, 'composer'), composer(12, 'lyricist')],
      uniqueComposerRolesValidator,
    );
    expect(array.errors).toBeNull();

    array.push(composer(12, 'composer'));
    expect(array.errors).toEqual({ message: 'Un compositor no puede repetirse con el mismo rol.' });
  });

  it('no cuenta como duplicadas las filas aún vacías', () => {
    const tags = new FormArray(
      [new FormControl<number | null>(null), new FormControl<number | null>(null)],
      uniqueTagsValidator,
    );
    expect(tags.errors).toBeNull();
    tags.at(0).setValue(9);
    tags.at(1).setValue(9);
    expect(tags.errors).not.toBeNull();
  });

  it('valida la duración mm:ss', () => {
    expect(durationValidator(new FormControl(''))).toBeNull();
    expect(durationValidator(new FormControl('21:00'))).toBeNull();
    expect(durationValidator(new FormControl('21 min'))).toEqual({
      message: 'Usa el formato mm:ss, por ejemplo 21:00.',
    });
  });

  it('rechaza un archivo cuya extensión no corresponde al tipo', () => {
    const group = new FormGroup(
      {
        file: new FormControl<File | null>(new File(['x'], 'ensayo.mp3')),
        file_type: new FormControl('score'),
      },
      { validators: uploadFileValidator },
    );
    expect(group.errors).toEqual({ fileType: 'Para este tipo se admite: .pdf.' });

    group.controls.file_type.setValue('audio');
    expect(group.errors).toBeNull();
  });
});

describe('safeHttpUrl', () => {
  it('admite http(s) y resuelve rutas relativas', () => {
    expect(safeHttpUrl('https://cdn.example.test/a.pdf', 'http://localhost:4200/')).toBe(
      'https://cdn.example.test/a.pdf',
    );
    expect(safeHttpUrl('/api/v1/files/31/stream?signature=x', 'http://localhost:4200/x')).toBe(
      'http://localhost:4200/api/v1/files/31/stream?signature=x',
    );
  });

  it.each(['javascript:alert(1)', 'data:text/html,<script>', 'vbscript:x'])(
    'rechaza "%s"',
    (url) => {
      expect(safeHttpUrl(url, 'http://localhost:4200/')).toBeNull();
    },
  );
});
