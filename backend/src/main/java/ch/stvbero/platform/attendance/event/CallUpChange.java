package ch.stvbero.platform.attendance.event;

import jakarta.validation.constraints.NotNull;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.util.List;
import java.util.UUID;

/**
 * Change of the call-up: the players to add and to remove; everyone else stays as stored (AUF-21, AUF-22, E-151).
 * So two coaches changing different players at the same time do not undo each other.
 */
@Schema(name = "CallUpChange")
public record CallUpChange(@NotNull List<@NotNull UUID> add, @NotNull List<@NotNull UUID> remove) {
}
