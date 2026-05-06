import { computed, Directive, inject, input, OnDestroy, OnInit, signal } from '@angular/core';
import type { Highlightable } from '@angular/cdk/a11y';
import { ComboboxDirective } from './combobox';


@Directive({
  selector: '[appComboboxOption]',
  host: {
    'role': 'option',
    '[id]': 'optionId',
    '[attr.aria-selected]': 'isSelected()',
    '[attr.aria-disabled]': 'disabled || null',
    '[class.active]': 'isActive()',
    '(click)': 'onClick()',
    '(mouseenter)': 'onMouseenter()',
  },
})
export class ComboboxOptionDirective implements Highlightable, OnInit, OnDestroy {
  readonly appComboboxOption = input.required<unknown>();
  readonly optionDisabled = input(false);

  readonly optionId = `app-combobox-option-${crypto.randomUUID()}`;

  readonly combobox = inject(ComboboxDirective);

  readonly #isActive = signal(false);
  readonly isActive = this.#isActive.asReadonly();

  readonly isSelected = computed(() =>
    this.combobox.compareWith()(this.combobox.value(), this.appComboboxOption()),
  );

  get disabled(): boolean {
    return this.optionDisabled();
  }

  setActiveStyles(): void {
    this.#isActive.set(true);
  }

  setInactiveStyles(): void {
    this.#isActive.set(false);
  }

  getLabel(): string {
    return this.combobox.displayWith()(this.appComboboxOption());
  }

  ngOnInit(): void {
    this.combobox.registerOption(this);
  }

  ngOnDestroy(): void {
    this.combobox.unregisterOption(this);
  }

  onClick(): void {
    if (!this.optionDisabled()) {
      this.combobox.select(this.appComboboxOption());
    }
  }

  onMouseenter(): void {
    if (!this.optionDisabled()) {
      this.combobox.setActiveItem(this);
    }
  }
}
