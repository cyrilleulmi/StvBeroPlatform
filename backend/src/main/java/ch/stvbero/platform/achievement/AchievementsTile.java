package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.tile.TileColor;
import ch.stvbero.platform.core.tile.TileDefinition;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

/** Tile «Errungenschaften» (ERR-50): for everybody, while the club has achievements switched on (ERR-01). */
@ApplicationScoped
public class AchievementsTile implements TileDefinition {

    @Inject
    AchievementClub club;

    @Override
    public String id() {
        return "errungenschaften";
    }

    @Override
    public String title() {
        // With a soft hyphen: on a phone the tile is narrower than the word
        return "Errungen\u00adschaften";
    }

    @Override
    public String icon() {
        return "trophy";
    }

    @Override
    public String route() {
        return "/errungenschaften";
    }

    @Override
    public TileColor color() {
        return TileColor.mustard;
    }

    @Override
    public int sortOrder() {
        return 45;
    }

    @Override
    public boolean visibleFor(CurrentUser user) {
        return club.enabled();
    }
}
