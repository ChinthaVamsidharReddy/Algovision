package dev.algovision.profile.core;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ProfileServiceTest {

    private final Clock clock = Clock.fixed(Instant.parse("2026-12-02T00:00:00Z"), ZoneOffset.UTC);
    private final FakeProfileStore store = new FakeProfileStore();
    private final ProfileService service = new ProfileService(store, clock);
    private final UUID user = UUID.randomUUID();

    private static ProfileService.Input input(String level, String college, String dob, Integer year, String kind, BigDecimal score, Boolean terms) {
        return new ProfileService.Input("  Grace   Hopper ", level, college, "CSE", dob, year, kind, score, terms);
    }

    @Test
    void savesATidyProfileAndRecordsTheTermsOnce() {
        var p = service.save(user, input("BACHELORS", "  KARE  ", "2003-05-21", 2026, "CGPA", new BigDecimal("8.3"), true));
        assertEquals("KARE", p.college());
        assertEquals(new BigDecimal("8.30"), p.score());
        assertEquals(ProfileService.TERMS_VERSION, p.termsVersion());
        assertEquals(Instant.parse("2026-12-02T00:00:00Z"), p.termsAcceptedAt());
        assertEquals("Grace Hopper", store.names.get(user));
        // A later save without the flag keeps the acceptance; clearing fields works.
        var again = service.save(user, new ProfileService.Input(null, null, null, null, null, null, null, null, null));
        assertEquals(p.termsAcceptedAt(), again.termsAcceptedAt());
        assertNull(again.college());
        assertEquals("Grace Hopper", store.names.get(user));
    }

    @Test
    void everythingIsOptional() {
        var p = service.save(user, new ProfileService.Input(null, "", " ", null, null, null, null, null, null));
        assertNull(p.college());
        assertNull(p.termsAcceptedAt());
        assertTrue(store.names.isEmpty());
    }

    @Test
    void refusesToRecordNoAcceptanceWhenExplicitlyDeclined() {
        var e = assertThrows(ProfileException.class, () -> service.save(user, input(null, null, null, null, null, null, false)));
        assertTrue(e.fieldErrors().containsKey("acceptedTerms"));
        assertTrue(store.profiles.isEmpty());
    }

    @Test
    void rejectsBadFieldsTogetherAndWritesNothing() {
        var e = assertThrows(ProfileException.class,
                () -> service.save(user, input("WIZARD", "x".repeat(121), "2020-01-01", 1950, "CGPA", new BigDecimal("11"), true)));
        assertEquals(ProfileException.Code.INVALID_INPUT, e.code());
        assertTrue(e.fieldErrors().keySet().containsAll(List.of("educationLevel", "college", "dateOfBirth", "graduationYear", "score")));
        assertTrue(store.profiles.isEmpty());
        assertTrue(store.names.isEmpty());
    }

    @Test
    void checksScoresAndDatesAtTheEdges() {
        assertNotNull(service.save(user, input("PHD", "A", "2013-12-02", 2034, "PERCENTAGE", new BigDecimal("100"), null)));
        for (var bad : List.of(
                input(null, null, "2013-12-03", null, null, null, null),
                input(null, null, "1939-12-31", null, null, null, null),
                input(null, null, "not-a-date", null, null, null, null),
                input(null, null, null, 2035, null, null, null),
                input(null, null, null, null, "CGPA", null, null),
                input(null, null, null, null, null, new BigDecimal("5"), null),
                input(null, null, null, null, "GPA", new BigDecimal("5"), null),
                input(null, null, null, null, "PERCENTAGE", new BigDecimal("100.01"), null),
                input(null, null, null, null, "CGPA", new BigDecimal("-1"), null))) {
            assertThrows(ProfileException.class, () -> service.save(user, bad));
        }
    }

    @Test
    void rejectsControlCharactersAndBlankNames() {
        assertThrows(ProfileException.class, () -> service.save(user, input(null, "Bad\u0000College", null, null, null, null, null)));
        assertThrows(ProfileException.class, () -> service.save(user, new ProfileService.Input("   ", null, null, null, null, null, null, null, null)));
    }
}
