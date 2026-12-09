package ch.stvbero.platform.core.person;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.NotNull;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.util.UUID;

/** Request and response types of the picture of a person (ERR-81). */
public final class PictureDto {

    private PictureDto() {
    }

    /** What the logged-in person picked, and whether she has a photo to pick. */
    @Schema(name = "MyPicture")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Mine(Picture picture,
                       @Schema(description = "She has uploaded a photo: when it last changed, to ask for it with "
                               + "(`?v=`). Missing without a photo") Long photoVersion) {
    }

    /** The picture of somebody who picked something else than her mascot. */
    @Schema(name = "PersonPicture")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Of(UUID personId, Picture picture,
                     @Schema(description = "When her photo last changed, to ask for it with (`?v=`). Only for PHOTO")
                     Long photoVersion) {
    }

    @Schema(name = "PictureInput")
    public record Input(@NotNull @Schema(required = true) Picture picture) {
    }
}
