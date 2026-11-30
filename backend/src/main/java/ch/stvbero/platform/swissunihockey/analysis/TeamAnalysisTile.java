package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.tile.TileColor;
import ch.stvbero.platform.core.tile.TileDefinition;
import jakarta.enterprise.context.ApplicationScoped;

/**
 * Tile «Teamanalyse» (SUH-17, E-198): opens the team analysis from the start page. The frontend sends `/teamanalyse`
 * on to the analysis of the current team, which asks for the team to analyse. Visible to everyone who is logged in,
 * like «swiss unihockey».
 */
@ApplicationScoped
public class TeamAnalysisTile implements TileDefinition {

    @Override
    public String id() {
        return "teamanalyse";
    }

    @Override
    public String title() {
        return "Teamanalyse";
    }

    @Override
    public String icon() {
        return "chart-column";
    }

    @Override
    public String route() {
        return "/teamanalyse";
    }

    @Override
    public TileColor color() {
        return TileColor.blue;
    }

    @Override
    public int sortOrder() {
        return 31;
    }
}
