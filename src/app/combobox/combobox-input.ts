import { Directive, effect, ElementRef, inject, Injector, OnInit } from '@angular/core';
import { ComboboxDirective } from './combobox';

@Directive({
  selector: 'input[appComboboxInput]',
  host: {
    'role': 'combobox',
    'aria-autocomplete': 'list',
    'autocomplete': 'off',
    'spellcheck': 'false',
    '[id]': 'combobox.inputId',
    '[attr.aria-expanded]': 'combobox.isOpen()',
    '[attr.aria-controls]': 'combobox.isOpen() ? combobox.listboxId : null',
    '[attr.aria-activedescendant]': 'combobox.activeOptionId()',
    '[attr.disabled]': 'combobox.disabled() ? "" : null',
    '(input)': 'onInput($event)',
    '(keydown)': 'onKeydown($event)',
    '(focus)': 'onFocus()',
    '(blur)': 'onBlur()',
  },
})
export class ComboboxInputDirective implements OnInit {
  readonly combobox = inject(ComboboxDirective);
  readonly #el = inject<ElementRef<HTMLInputElement>>(ElementRef);

  constructor() {
    effect(
      () => {
        this.#el.nativeElement.value = this.combobox.inputValue();
      },
    );
  }

  ngOnInit(): void {
    this.combobox.registerInput(this.#el);
  }

  onInput(event: Event): void {
    this.combobox.handleInput((event.target as HTMLInputElement).value);
  }

  onKeydown(event: KeyboardEvent): void {
    this.combobox.handleKeydown(event);
  }

  onFocus(): void {
    this.combobox.handleFocus();
  }

  onBlur(): void {
    this.combobox.handleBlur();
  }
}
