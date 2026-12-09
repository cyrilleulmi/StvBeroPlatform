import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Avatar } from '../../achievements/avatar';
import { Mascots } from '../../achievements/mascots';
import { photoUrl, squareJpeg } from '../../achievements/picture';
import type { AchievementParticipation, MyPicture, Picture } from '../../api/types';
import { AuthService } from '../../core/auth.service';
import { errorText } from '../../core/error-text';
import { Icon } from '../../core/icon';
import { TEXTS } from '../../core/texts';

/**
 * `/profil/bild` (ERR-81): what stands beside her name. Her mascot as it is dressed at that moment, a photo of her
 * own, or her initials. A photo is cut to a square and made small here, before it is uploaded.
 */
@Component({
  selector: 'app-profile-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Avatar, Icon],
  template: `
    <div class="header">
      <a class="back" routerLink="/profil">{{ texts.profile.toProfile }}</a>
      <h1>{{ t.title }}</h1>
    </div>

    @if (auth.me(); as me) {
      <section class="card now" aria-labelledby="picture-now" data-testid="picture-current">
        <app-achievement-avatar [person]="me" [size]="88" />
        <div>
          <h2 id="picture-now">{{ t.now }}</h2>
          <p class="secondary-text">{{ t.where }}</p>
        </div>
      </section>

      <section class="card">
        <fieldset class="choices" [disabled]="busy()">
          <legend>{{ t.choose }}</legend>
          @for (o of options(); track o.picture) {
            <label class="choice" [class.picked]="picked(o.picture)">
              <input
                type="radio"
                name="picture"
                [value]="o.picture"
                [checked]="picked(o.picture)"
                [disabled]="o.picture === 'PHOTO' && !hasPhoto()"
                (change)="choose(o.picture)"
                [attr.data-testid]="'picture-choice-' + o.picture"
              />
              <span class="preview" aria-hidden="true">
                @if (o.picture === 'PHOTO') {
                  @if (photo(); as src) {
                    <img [src]="src" width="52" height="52" alt="" />
                  } @else {
                    <span class="none"><app-icon name="image" [size]="24" /></span>
                  }
                } @else {
                  <app-achievement-avatar [person]="me" [size]="52" [as]="o.picture" />
                }
              </span>
              <span class="text">
                <span class="name">{{ o.name }}</span>
                <span class="secondary-text">{{ hint(o.picture) }}</span>
              </span>
            </label>
          }
        </fieldset>

        <div class="actions">
          <label class="button button-secondary button-small upload" [class.disabled]="busy()">
            <input type="file" accept="image/*" class="visually-hidden" [disabled]="busy()" (change)="upload($event)" data-testid="picture-file" />
            <app-icon name="image" [size]="18" />
            {{ hasPhoto() ? t.replace : t.upload }}
          </label>
          @if (hasPhoto()) {
            <button type="button" class="button button-secondary button-small" [disabled]="busy()" (click)="remove()" data-testid="picture-delete">
              {{ t.remove }}
            </button>
          }
        </div>
        <p class="secondary-text">{{ t.photoHint }}</p>
        <p class="status" role="status" data-testid="picture-status">{{ status() }}</p>
        @if (error(); as message) {
          <p class="message-error" role="alert">{{ message }}</p>
        }
      </section>
    }
  `,
  styleUrls: ['./subpage.css', './profile-picture.css'],
})
export class ProfilePicturePage {
  protected readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly mascots = inject(Mascots);
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.picture;

  protected readonly mine = signal<MyPicture | null>(null);
  protected readonly busy = signal(false);
  protected readonly status = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly hasPhoto = computed(() => this.mine()?.photoVersion != null);
  /** Her photo, also while it is not her picture. */
  protected readonly photo = computed(() => {
    const me = this.auth.me();
    const version = this.mine()?.photoVersion;
    return me && version != null ? photoUrl(me.id, version) : null;
  });
  /** The club uses achievements: only then is there a mascot to pick. */
  private readonly club = signal(true);
  protected readonly options = computed(() =>
    (['MASCOT', 'PHOTO', 'INITIALS'] as const)
      .filter((picture) => picture !== 'MASCOT' || this.club())
      .map((picture) => ({ picture, name: TEXTS.picture.names[picture] })),
  );

  constructor() {
    this.mascots.refresh();
    void this.run(null, () => firstValueFrom(this.http.get<MyPicture>('/api/pictures/me')));
    firstValueFrom(this.http.get<AchievementParticipation>('/api/achievements/participation')).then(
      (p) => this.club.set(p.club),
      () => undefined,
    );
  }

  /** What is picked. While the club has no achievements, the mascot nobody can pick there shows as her initials. */
  protected picked(picture: Picture): boolean {
    const mine = this.mine()?.picture;
    return mine === picture || (picture === 'INITIALS' && mine === 'MASCOT' && !this.club());
  }

  protected hint(picture: Picture): string {
    if (picture === 'MASCOT') {
      const me = this.auth.me();
      return me && this.mascots.of(me.id) ? this.t.hints.MASCOT : this.t.noMascot;
    }
    if (picture === 'PHOTO' && !this.hasPhoto()) return this.t.noPhoto;
    return this.t.hints[picture];
  }

  protected choose(picture: Picture): Promise<void> {
    return this.run(this.t.saved, () => firstValueFrom(this.http.put<MyPicture>('/api/pictures/me', { picture })));
  }

  protected async upload(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    // The same file can be picked again
    field.value = '';
    if (!file) return;
    let image: Blob;
    try {
      image = await squareJpeg(file);
    } catch {
      this.status.set('');
      this.error.set(this.t.unreadable);
      return;
    }
    await this.run(this.t.uploaded, () =>
      firstValueFrom(this.http.put<MyPicture>('/api/pictures/me/photo', image, { headers: { 'Content-Type': 'image/jpeg' } })),
    );
  }

  protected remove(): Promise<void> {
    return this.run(this.t.removed, () => firstValueFrom(this.http.delete<MyPicture>('/api/pictures/me/photo')));
  }

  /** Does it, shows what she has now, and lets the lists ask for the pictures again. */
  private async run(done: string | null, action: () => Promise<MyPicture>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.status.set('');
    try {
      this.mine.set(await action());
      if (done !== null) {
        this.mascots.forget();
        this.mascots.refresh();
        this.status.set(done);
      }
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
