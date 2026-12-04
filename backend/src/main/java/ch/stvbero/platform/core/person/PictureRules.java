package ch.stvbero.platform.core.person;

import ch.stvbero.platform.core.error.DomainError;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;

/**
 * The photo of a person as the platform stores it (ERR-81): a square JPEG of {@value #SIZE} pixels, cut from the
 * middle of what was uploaded and drawn again pixel by pixel, so that nothing a camera wrote into the file (place,
 * time, device) is kept, and nothing that is no image is ever stored.
 */
public final class PictureRules {

    /** The side of a stored photo in pixels. */
    public static final int SIZE = 256;
    /** What is uploaded is already small (the page cuts it down); more than this is refused. */
    static final int MAX_BYTES = 2_000_000;
    /** An image wider or higher than this is not read at all. */
    static final int MAX_SIDE = 6000;
    private static final int MIN_SIDE = 32;
    /** So many samples per side of a block are enough for a calm picture, and quick for a large photo. */
    private static final int SAMPLES = 8;

    private PictureRules() {
    }

    /** The upload as a square JPEG of {@value #SIZE} pixels. 400 if it is no JPEG the platform can read. */
    public static byte[] portrait(byte[] upload) {
        if (upload == null || upload.length == 0) {
            throw DomainError.invalidField("photo", "Das Bild fehlt.");
        }
        if (upload.length > MAX_BYTES) {
            throw DomainError.invalidField("photo", "Das Bild ist zu gross.");
        }
        BufferedImage image = read(upload);
        int side = Math.min(image.getWidth(), image.getHeight());
        int left = (image.getWidth() - side) / 2;
        int top = (image.getHeight() - side) / 2;
        BufferedImage square = new BufferedImage(SIZE, SIZE, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < SIZE; y++) {
            for (int x = 0; x < SIZE; x++) {
                int fromX = x * side / SIZE;
                int fromY = y * side / SIZE;
                square.setRGB(x, y, average(image, left + fromX, top + fromY,
                        left + Math.max((x + 1) * side / SIZE, fromX + 1),
                        top + Math.max((y + 1) * side / SIZE, fromY + 1)));
            }
        }
        try {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            ImageIO.write(square, "jpg", bytes);
            return bytes.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static BufferedImage read(byte[] upload) {
        try (ImageInputStream stream = ImageIO.createImageInputStream(new ByteArrayInputStream(upload))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(stream);
            if (readers.hasNext()) {
                ImageReader reader = readers.next();
                try {
                    reader.setInput(stream);
                    int width = reader.getWidth(0);
                    int height = reader.getHeight(0);
                    if ("JPEG".equalsIgnoreCase(reader.getFormatName()) && Math.min(width, height) >= MIN_SIDE
                            && Math.max(width, height) <= MAX_SIDE) {
                        return reader.read(0);
                    }
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException | RuntimeException e) {
            // Not an image the platform can read: told below
        }
        throw DomainError.invalidField("photo", "Dieses Bild kann nicht gelesen werden. Nimm ein Foto als JPEG.");
    }

    /** The mean colour of a block of the image. */
    private static int average(BufferedImage image, int fromX, int fromY, int toX, int toY) {
        long red = 0;
        long green = 0;
        long blue = 0;
        int count = 0;
        int stepX = Math.max(1, (toX - fromX) / SAMPLES);
        int stepY = Math.max(1, (toY - fromY) / SAMPLES);
        for (int y = fromY; y < Math.min(toY, image.getHeight()); y += stepY) {
            for (int x = fromX; x < Math.min(toX, image.getWidth()); x += stepX) {
                int rgb = image.getRGB(x, y);
                red += rgb >> 16 & 0xff;
                green += rgb >> 8 & 0xff;
                blue += rgb & 0xff;
                count++;
            }
        }
        if (count == 0) {
            return 0xffffff;
        }
        return (int) (red / count) << 16 | (int) (green / count) << 8 | (int) (blue / count);
    }
}
