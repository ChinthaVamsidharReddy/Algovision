package dev.algovision.profile.core;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CertificateShareServiceTest {

    private final Clock clock = Clock.fixed(Instant.parse("2026-12-02T00:00:00Z"), ZoneOffset.UTC);
    private final FakeProfileStore store = new FakeProfileStore();
    private int n;
    private final CertificateShareService service = new CertificateShareService(store, clock, () -> String.format("%022d", ++n));
    private final UUID user = UUID.randomUUID();
    private final UUID other = UUID.randomUUID();

    private static CertificateShareService.Request journey(Boolean showName) {
        return new CertificateShareService.Request("JOURNEY", "ignored", " I finished  the Story Journey ", List.of("135 stories"), "2026-12-01", showName, null);
    }

    private static CertificateShareService.Request path(List<String> steps) {
        return new CertificateShareService.Request("PATH", "arrays-basics", "Arrays path", List.of("3 algorithms"), "2026-12-01", false, steps);
    }

    @Test
    void journeyNeedsTheFinishedFactOnTheAccount() {
        assertEquals(ProfileException.Code.NOT_EARNED, assertThrows(ProfileException.class, () -> service.publish(user, journey(false))).code());
        store.finished.add(user);
        var s = service.publish(user, journey(false));
        assertEquals(CertificateShareService.JOURNEY_REF, s.ref());
        assertEquals("I finished the Story Journey", s.title());
        assertEquals(1, service.list(user).size());
    }

    @Test
    void pathNeedsEveryStepCompletedOnTheServer() {
        store.completed.addAll(List.of("linear-search", "bubble-sort"));
        assertThrows(ProfileException.class, () -> service.publish(user, path(List.of("linear-search", "bubble-sort", "merge-sort"))));
        assertThrows(ProfileException.class, () -> service.publish(user, path(List.of())));
        assertThrows(ProfileException.class, () -> service.publish(user, path(List.of("Bad Slug"))));
        var s = service.publish(user, path(List.of("linear-search", "bubble-sort", "linear-search")));
        assertEquals("arrays-basics", s.ref());
    }

    @Test
    void publishingAgainKeepsTheSameLinkAndUpdatesTheNameChoice() {
        store.finished.add(user);
        var first = service.publish(user, journey(false));
        var second = service.publish(user, journey(true));
        assertEquals(first.token(), second.token());
        assertTrue(service.list(user).get(0).showName());
        assertEquals(1, service.list(user).size());
    }

    @Test
    void visitorsSeeTheNameOnlyWhenTheLearnerChoseTo() {
        store.finished.add(user);
        var hidden = service.publish(user, journey(false));
        assertNull(service.publicView(hidden.token()).name());
        var shown = service.publish(user, journey(true));
        assertEquals("Grace Hopper", service.publicView(shown.token()).name());
    }

    @Test
    void onlyTheOwnerCanStopSharingAndTheLinkThenDies() {
        store.finished.add(user);
        var s = service.publish(user, journey(false));
        assertEquals(ProfileException.Code.NOT_FOUND, assertThrows(ProfileException.class, () -> service.revoke(other, s.token())).code());
        service.revoke(user, s.token());
        assertEquals(ProfileException.Code.NOT_FOUND, assertThrows(ProfileException.class, () -> service.publicView(s.token())).code());
        assertEquals(ProfileException.Code.NOT_FOUND, assertThrows(ProfileException.class, () -> service.revoke(user, s.token())).code());
    }

    @Test
    void malformedTokensAreNotFoundWithoutTouchingTheStore() {
        for (String t : new String[] {null, "", "short", "x".repeat(23), "has space has space aa", "../../etc/passwd-aaaaaa"}) {
            assertEquals(ProfileException.Code.NOT_FOUND, assertThrows(ProfileException.class, () -> service.publicView(t)).code());
        }
    }

    @Test
    void rejectsBadRequests() {
        store.finished.add(user);
        var bad = new ArrayList<CertificateShareService.Request>();
        bad.add(new CertificateShareService.Request("OTHER", "x", "t", List.of(), "2026-12-01", false, null));
        bad.add(new CertificateShareService.Request("JOURNEY", null, "", List.of(), "2026-12-01", false, null));
        bad.add(new CertificateShareService.Request("JOURNEY", null, "t".repeat(121), List.of(), "2026-12-01", false, null));
        bad.add(new CertificateShareService.Request("JOURNEY", null, "t", List.of("a", "b", "c", "d"), "2026-12-01", false, null));
        bad.add(new CertificateShareService.Request("JOURNEY", null, "t", List.of("x".repeat(91)), "2026-12-01", false, null));
        bad.add(new CertificateShareService.Request("JOURNEY", null, "t", List.of(), "2019-12-31", false, null));
        bad.add(new CertificateShareService.Request("JOURNEY", null, "t", List.of(), "2027-01-01", false, null));
        bad.add(new CertificateShareService.Request("JOURNEY", null, "t", List.of(), "nope", false, null));
        bad.add(new CertificateShareService.Request("PATH", "Bad Ref!", "t", List.of(), "2026-12-01", false, List.of("a")));
        bad.add(new CertificateShareService.Request("JOURNEY", null, "t\u0007", List.of(), "2026-12-01", false, null));
        for (var r : bad) {
            assertThrows(ProfileException.class, () -> service.publish(user, r));
        }
        assertTrue(service.list(user).isEmpty());
    }

    @Test
    void generatedTokensAreUrlSafeAndUnique() {
        var seen = new HashSet<String>();
        for (int i = 0; i < 200; i++) {
            String t = CertificateShareService.randomToken();
            assertEquals(22, t.length());
            assertTrue(t.matches("^[A-Za-z0-9_-]{22}$"));
            assertTrue(seen.add(t));
        }
        assertFalse(seen.isEmpty());
    }
}
