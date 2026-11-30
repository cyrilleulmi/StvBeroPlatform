package ch.stvbero.platform.swissunihockey;

/**
 * swiss unihockey answered that it does not have what was asked for (HTTP 404), e.g. «Team not found» for a team ID
 * it does not know (SUH-17). For the sync this is an outage like any other ({@link SuUnavailable}, SUH-09); the team
 * analysis tells it apart, so that a mistyped team ID is not reported as «not reachable».
 */
public class SuNotFound extends SuUnavailable {

    public SuNotFound(String message) {
        super(message);
    }
}
