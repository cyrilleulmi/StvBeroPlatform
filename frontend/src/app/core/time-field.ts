import { Directive, ElementRef, inject } from '@angular/core';
import { TEXTS } from './texts';
import { normalizeTime } from './time';

/**
 * A time field that always shows 24 hours (E-125), on every device: `<input type="text" appTime24 …>` instead of
 * `<input type="time">`, whose 12 or 24 hours follow the language of the browser. The value has the same form as
 * before («17:30»), so hosts keep reading it with `(input)`. On leaving the field «1730», «17.30» or «9» become
 * «17:30» or «09:00», and the host hears an `input` event with the new value; something that is no time is marked
 * invalid with a German message and left as typed.
 */
@Directive({
  selector: 'input[appTime24]',
  host: {
    inputmode: 'numeric',
    autocomplete: 'off',
    maxlength: '5',
    placeholder: 'hh:mm',
    '[attr.pattern]': "'([01][0-9]|2[0-3]):[0-5][0-9]'",
    '(blur)': 'normalize()',
    '(input)': 'clearError()',
  },
})
export class Time24 {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  protected normalize(): void {
    const typed = this.input.value;
    const time = normalizeTime(typed);
    if (time === null) {
      this.input.setCustomValidity(TEXTS.common.timeInvalid);
      return;
    }
    this.input.setCustomValidity('');
    if (time !== typed) {
      this.input.value = time;
      this.input.dispatchEvent(new Event('input', { bubbles: true }));
      this.input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  protected clearError(): void {
    this.input.setCustomValidity('');
  }
}
