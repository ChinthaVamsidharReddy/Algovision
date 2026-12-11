package dev.algovision.profile.web;

import dev.algovision.identity.core.AuthService;
import dev.algovision.identity.core.UserStore;
import dev.algovision.identity.web.BearerToken;
import dev.algovision.profile.core.CertificateShareService;
import dev.algovision.profile.core.ProfileService;
import dev.algovision.profile.core.ProfileStore;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The learner's profile and public certificate links. Everything except the public view needs a valid access token. */
@RestController
@RequestMapping("/api/v1")
public class ProfileController {

    public record ProfileBody(
            String fullName, String educationLevel, String college, String branch, String dateOfBirth,
            Integer graduationYear, String scoreKind, BigDecimal score, Boolean acceptedTerms) {}

    public record ProfileView(
            String email, String fullName, String educationLevel, String college, String branch, String dateOfBirth,
            Integer graduationYear, String scoreKind, BigDecimal score, String termsVersion, Instant termsAcceptedAt) {}

    public record ShareBody(String kind, String ref, String title, List<String> details, String completedOn, Boolean showName, List<String> steps) {}

    public record ShareView(String token, String kind, String ref, String title, List<String> details, String completedOn, boolean showName) {}

    public record SharesResponse(List<ShareView> shares) {}

    public record PublicView(String kind, String title, List<String> details, String completedOn, String name) {}

    private final AuthService auth;
    private final ProfileService profiles;
    private final CertificateShareService shares;

    public ProfileController(AuthService auth, ProfileService profiles, CertificateShareService shares) {
        this.auth = auth;
        this.profiles = profiles;
        this.shares = shares;
    }

    @GetMapping("/me/profile")
    public ResponseEntity<ProfileView> profile(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        UserStore.Account a = account(authorization);
        return noStore(view(a.email(), a.fullName(), profiles.get(a.id())));
    }

    @PutMapping("/me/profile")
    public ResponseEntity<ProfileView> saveProfile(
            @RequestBody ProfileBody body, @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        UserStore.Account a = account(authorization);
        ProfileStore.Profile saved = profiles.save(a.id(), new ProfileService.Input(
                body.fullName(), body.educationLevel(), body.college(), body.branch(), body.dateOfBirth(),
                body.graduationYear(), body.scoreKind(), body.score(), body.acceptedTerms()));
        String name = body.fullName() == null || body.fullName().isBlank() ? a.fullName() : body.fullName().strip().replaceAll("\\s+", " ");
        return noStore(view(a.email(), name, saved));
    }

    @GetMapping("/me/certificates")
    public ResponseEntity<SharesResponse> certificates(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        return noStore(new SharesResponse(shares.list(account(authorization).id()).stream().map(ProfileController::view).toList()));
    }

    @PutMapping("/me/certificates")
    public ResponseEntity<ShareView> publish(
            @RequestBody ShareBody body, @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        ProfileStore.Share s = shares.publish(account(authorization).id(), new CertificateShareService.Request(
                body.kind(), body.ref(), body.title(), body.details(), body.completedOn(), body.showName(), body.steps()));
        return noStore(view(s));
    }

    @DeleteMapping("/me/certificates/{token}")
    public ResponseEntity<Void> revoke(
            @PathVariable String token, @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        shares.revoke(account(authorization).id(), token);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    /** No sign-in: anyone with the link can read exactly what the learner published. */
    @GetMapping("/public/certificates/{token}")
    public ResponseEntity<PublicView> publicCertificate(@PathVariable String token) {
        ProfileStore.PublicShare p = shares.publicView(token);
        return noStore(new PublicView(p.kind(), p.title(), p.details(), p.completedOn().toString(), p.name()));
    }

    private UserStore.Account account(String authorization) {
        return auth.authenticate(BearerToken.extract(authorization));
    }

    private static ProfileView view(String email, String name, ProfileStore.Profile p) {
        return new ProfileView(
                email, name, p.educationLevel(), p.college(), p.branch(), p.dateOfBirth() == null ? null : p.dateOfBirth().toString(),
                p.graduationYear(), p.scoreKind(), p.score(), p.termsVersion(), p.termsAcceptedAt());
    }

    private static ShareView view(ProfileStore.Share s) {
        return new ShareView(s.token(), s.kind(), s.ref(), s.title(), s.details(), s.completedOn().toString(), s.showName());
    }

    private static <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
