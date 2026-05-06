import { Directive, inject } from '@angular/core';
import { ComboboxDirective } from './combobox';

@Directive({
  selector: '[appComboboxListbox]',
  host: {
    'role': 'listbox',
    '[id]': 'combobox.listboxId',
    'tabindex': '-1',
  },
})
export class ComboboxListboxDirective {
  readonly combobox = inject(ComboboxDirective);
}
