package ch.stvbero.platform.testsupport;

import ch.stvbero.platform.core.auth.Public;
import ch.stvbero.platform.core.auth.RecordedLoginMails;
import ch.stvbero.platform.core.mail.EmailBudget;
import io.quarkus.arc.properties.IfBuildProperty;
import jakarta.inject.Inject;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import java.util.List;

/**
 * Test support for e-mails that are not about notifications: the recorded login codes (LGN-11) and the daily limit
 * of the provider (BEN-24). Only in dev, test and preview, like {@link TestResource}.
 */
@Path("/api/test")
@Tag(name = "Test")
@Public
@IfBuildProperty(name = "stv.test-support", stringValue = "true")
public class TestMailResource {

    @Inject
    RecordedLoginMails loginMails;

    @Inject
    EmailBudget emailBudget;

    @Schema(name = "TestLoginMail")
    public record TestLoginMail(String to, String subject, String text, String code, String link) {
    }

    @Schema(name = "TestEmailBudgetInput")
    public record EmailBudgetInput(
            @Schema(description = "Daily limit of the provider until the next reset; null: the configuration applies")
            Integer dailyLimit) {
    }

    @Schema(name = "TestEmailBudget")
    public record EmailBudgetState(Integer dailyLimit, int sentToday, boolean remindersAllowed) {
    }

    @GET
    @Path("/login-mails")
    @Produces(MediaType.APPLICATION_JSON)
    @Operation(operationId = "testListLoginMails",
            summary = "E-mails with a login code that were recorded instead of sent (LGN-11), newest first")
    @APIResponse(responseCode = "200", description = "Newest first",
            content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(type = SchemaType.ARRAY, implementation = TestLoginMail.class)))
    public List<TestLoginMail> loginMails(@QueryParam("email") String email) {
        return loginMails.list(email == null ? "" : email).stream()
                .map(m -> new TestLoginMail(m.to(), m.subject(), m.text(), m.code(), m.link())).toList();
    }

    @PUT
    @Path("/email-budget")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "testSetEmailBudget",
            summary = "Set the daily e-mail limit of the provider until the next reset (BEN-24)")
    @APIResponse(responseCode = "204", description = "Set")
    public void setEmailBudget(@NotNull EmailBudgetInput input) {
        emailBudget.setLimitForTest(input.dailyLimit());
    }

    @GET
    @Path("/email-budget")
    @Produces(MediaType.APPLICATION_JSON)
    @Operation(operationId = "testGetEmailBudget",
            summary = "Daily e-mail limit, e-mails handed over today (UTC) and whether reminders still go by e-mail (BEN-24)")
    @APIResponse(responseCode = "200", description = "OK",
            content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = EmailBudgetState.class)))
    public EmailBudgetState emailBudget() {
        return new EmailBudgetState(emailBudget.limit().orElse(null), emailBudget.sentToday(),
                emailBudget.remindersAllowed());
    }
}
