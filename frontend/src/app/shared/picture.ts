import type { PersonPicture, Picture } from '../api/types';

/** The side of the photo the page uploads, in pixels: the platform stores half of it (ERR-81). */
export const UPLOAD_SIZE = 512;

/**
 * What shows beside a name (ERR-81): the photo she picked, her mascot while she has one to show (she takes part in
 * the achievements) and did not pick her initials, and her initials otherwise.
 */
export function shownPicture(picked: Pick<PersonPicture, 'picture' | 'photoVersion'> | undefined, hasMascot: boolean): Picture {
  if (picked?.picture === 'PHOTO' && picked.photoVersion != null) return 'PHOTO';
  if (picked?.picture === 'INITIALS') return 'INITIALS';
  return hasMascot ? 'MASCOT' : 'INITIALS';
}

/** Where the photo of a person is. Its address changes with the photo, so that a browser can keep it. */
export function photoUrl(personId: string, version: number): string {
  return `/api/pictures/${personId}/photo?v=${version}`;
}

/** The square in the middle of an image: what is cut out of a photo. */
export function middleSquare(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height);
  return { x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), side };
}

/**
 * A photo as it is uploaded: its middle as a square JPEG of {@link UPLOAD_SIZE} pixels, turned the way the camera
 * held it. Rejects if the browser cannot read the file as an image.
 */
export async function squareJpeg(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const cut = middleSquare(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = UPLOAD_SIZE;
    canvas.height = UPLOAD_SIZE;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('no canvas');
    // A picture with see-through parts gets a white ground: a JPEG has none
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, UPLOAD_SIZE, UPLOAD_SIZE);
    context.drawImage(image, cut.x, cut.y, cut.side, cut.side, 0, 0, UPLOAD_SIZE, UPLOAD_SIZE);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no image'))), 'image/jpeg', 0.9),
    );
  } finally {
    image.close();
  }
}
