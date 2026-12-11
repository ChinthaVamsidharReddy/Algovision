package dev.algovision.profile;

import dev.algovision.profile.core.CertificateShareService;
import dev.algovision.profile.core.ProfileService;
import dev.algovision.profile.core.ProfileStore;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ProfileConfig {

    @Bean
    ProfileService profileService(ProfileStore store, Clock clock) {
        return new ProfileService(store, clock);
    }

    @Bean
    CertificateShareService certificateShareService(ProfileStore store, Clock clock) {
        return new CertificateShareService(store, clock);
    }
}
