package ch.stvbero.platform.achievement;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.util.List;

/** Request and response types of the mascot, its gadgets and the shelf of trophies (ERR-60 to ERR-66). */
public final class MascotDto {

    private MascotDto() {
    }

    /** A gadget with how it is got and whether the person has it. */
    @Schema(name = "MascotItemEntry")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Item(MascotItem item, MascotSlot slot, ItemSource source,
                       @Schema(description = "The level of the series that gives it (LEVEL)") Integer level,
                       @Schema(description = "The achievement that gives it (ACHIEVEMENT), or the title it is worn "
                               + "for (TITLE)") Achievement achievement,
                       @Schema(description = "What it costs in points (SHOP)") Integer price,
                       @Schema(description = "The star of the achievement that gives it; missing: the achievement "
                               + "gives it the first time (ERR-61)") Integer star,
                       @Schema(description = "The opponent whose beating gives it (BEATEN, ERR-35)") String subject,
                       @Schema(description = "The season it can be won in, as the year the season begins in: 2026 "
                               + "for 2026/27 (with `subject`)") Integer season,
                       @Schema(description = "The win of that season against the opponent that gives it: 1 for the "
                               + "first, 2 for the second (with `subject`)") Integer win,
                       boolean owned) {

        static Item of(MascotItem item, boolean owned) {
            OpponentRewards.Reward reward = item.opponent();
            return new Item(item, item.slot, item.source, item.level, item.achievement, item.price, item.star,
                    reward == null ? null : reward.opponent(), reward == null ? null : reward.season(),
                    reward == null ? null : reward.win(), owned);
        }
    }

    /**
     * What the mascot wears: at most one gadget per place, each of the slot of the same name. It always holds a
     * stick (ERR-69): {@code stick} says on which side of the picture, the other hand holds {@code hand}.
     */
    @Schema(name = "MascotOutfit")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Outfit(MascotItem skin, MascotItem background, MascotItem hat, MascotItem glasses, MascotItem neck,
                         MascotItem hand,
                         @Schema(description = "The side of the stick; RIGHT without a choice") StickSide stick,
                         MascotItem blade, MascotItem grip, MascotItem topper, MascotItem friend,
                         MascotItem animation) {

        /** Only a design, nothing else. */
        static Outfit ofSkin(MascotItem skin) {
            return new Outfit(skin, null, null, null, null, null, null, null, null, null, null, null);
        }
    }

    /** How the shelf of trophies looks: its board (slot SHELF), which brings what stands at its ends (E-242). */
    @Schema(name = "TrophyShelf")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Shelf(MascotItem board) {

        static final Shelf EMPTY = new Shelf(null);
    }

    /**
     * The mascot of a person as everybody sees it (ERR-67).
     *
     * @param level  her level of the series: without an outfit the mascot wears what belongs to it
     * @param outfit what she dressed it in, {@code null} for the level
     * @param forced what it wears by itself over that, {@code null} for nothing
     */
    @Schema(name = "PersonMascot")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PersonMascot(java.util.UUID personId, int level, Outfit outfit, Outfit forced) {
    }

    /** A member of a team on its «Teamfoto» (ERR-80). */
    @Schema(name = "TeamPhotoMember")
    public record PhotoMember(ch.stvbero.platform.core.person.PersonSummary person,
                              ch.stvbero.platform.core.team.TeamRole role,
                              @Schema(description = "The line or the goalie group of the team she is in, to line the team "
                                      + "up by groups. Missing without a group («Ohne Linie»)")
                              ch.stvbero.platform.core.line.GroupDto group, PersonMascot mascot) {
    }

    /** The «Teamfoto»: everybody in the team who takes part, with her mascot (ERR-80). */
    @Schema(name = "TeamPhoto")
    public record TeamPhoto(AchievementDto.TeamRef team, List<PhotoMember> members) {
    }

    /**
     * The wardrobe of a person and the shop (ERR-60 to ERR-66).
     *
     * @param points  what her achievements give
     * @param spent   what she spent in the shop
     * @param balance what she can still spend; below zero after a «Löli» or once something is switched off
     * @param outfit  what she dressed the mascot in; {@code null}: it wears what belongs to her level
     * @param forced  what the mascot wears by itself over that: the design of the MVP while she is one
     */
    @Schema(name = "MascotWardrobe")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Wardrobe(int points, int spent, int balance, Outfit outfit, Outfit forced, Shelf shelf,
                           List<Item> items) {
    }
}
