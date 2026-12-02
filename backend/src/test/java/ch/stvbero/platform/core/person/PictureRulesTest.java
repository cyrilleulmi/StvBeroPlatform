package ch.stvbero.platform.core.person;

import ch.stvbero.platform.core.error.DomainError;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.lessThan;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** The photo of a person as it is stored (ERR-81). */
public class PictureRulesTest {

    /** An image in three stripes: red on the left, green in the middle, blue on the right. */
    public static byte[] stripes(int width, int height, String format) {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                image.setRGB(x, y, x < width / 3 ? 0xff0000 : x < 2 * width / 3 ? 0x00ff00 : 0x0000ff);
            }
        }
        try {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            ImageIO.write(image, format, bytes);
            return bytes.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static BufferedImage image(byte[] bytes) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(bytes));
    }

    @Test
    void err81APhotoIsCutToASquareFromItsMiddleAndMadeSmall() throws IOException {
        // Three times as wide as high: the square in the middle is the green stripe
        BufferedImage stored = image(PictureRules.portrait(stripes(900, 300, "jpg")));
        assertThat(stored.getWidth(), equalTo(PictureRules.SIZE));
        assertThat(stored.getHeight(), equalTo(PictureRules.SIZE));
        for (int[] at : new int[][] {{20, 20}, {128, 128}, {236, 236}}) {
            int rgb = stored.getRGB(at[0], at[1]);
            assertThat(rgb >> 8 & 0xff, greaterThan(200));
            assertThat(rgb >> 16 & 0xff, lessThan(60));
            assertThat(rgb & 0xff, lessThan(60));
        }
        // A small image is made larger, a high one is cut at the top and at the bottom
        assertThat(image(PictureRules.portrait(stripes(60, 200, "jpg"))).getWidth(), equalTo(PictureRules.SIZE));
    }

    @Test
    void err81OnlyAJpegThePlatformCanReadIsStored() {
        assertThrows(DomainError.class, () -> PictureRules.portrait(null));
        assertThrows(DomainError.class, () -> PictureRules.portrait(new byte[0]));
        assertThrows(DomainError.class, () -> PictureRules.portrait("<svg onload=alert(1)/>".getBytes()));
        assertThrows(DomainError.class, () -> PictureRules.portrait(stripes(300, 300, "png")));
        // Too small to be a picture of somebody, and too many bytes
        assertThrows(DomainError.class, () -> PictureRules.portrait(stripes(20, 20, "jpg")));
        assertThrows(DomainError.class, () -> PictureRules.portrait(new byte[PictureRules.MAX_BYTES + 1]));
        DomainError error = assertThrows(DomainError.class, () -> PictureRules.portrait(new byte[] {1, 2, 3}));
        assertThat(error.status(), equalTo(400));
    }
}
