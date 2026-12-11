package dev.algovision.profile.core;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** In-memory store with the same contract as JdbcProfileStore. */
final class FakeProfileStore implements ProfileStore {

    final Map<UUID, Profile> profiles = new LinkedHashMap<>();
    final Map<UUID, String> names = new LinkedHashMap<>();
    final List<Object[]> shares = new ArrayList<>(); // {userId, Share}
    final Set<UUID> finished = new HashSet<>();
    final Set<String> completed = new HashSet<>();

    @Override
    public Optional<Profile> find(UUID userId) {
        return Optional.ofNullable(profiles.get(userId));
    }

    @Override
    public void save(UUID userId, Profile profile) {
        profiles.put(userId, profile);
    }

    @Override
    public void updateFullName(UUID userId, String fullName) {
        names.put(userId, fullName);
    }

    @Override
    public List<Share> shares(UUID userId) {
        return shares.stream().filter(r -> r[0].equals(userId)).map(r -> (Share) r[1]).toList();
    }

    @Override
    public String upsertShare(UUID userId, Share s) {
        for (Object[] r : shares) {
            Share old = (Share) r[1];
            if (r[0].equals(userId) && old.kind().equals(s.kind()) && old.ref().equals(s.ref())) {
                r[1] = new Share(old.token(), s.kind(), s.ref(), s.title(), s.details(), s.completedOn(), s.showName());
                return old.token();
            }
        }
        shares.add(new Object[] {userId, s});
        return s.token();
    }

    @Override
    public boolean deleteShare(UUID userId, String token) {
        return shares.removeIf(r -> r[0].equals(userId) && ((Share) r[1]).token().equals(token));
    }

    @Override
    public Optional<PublicShare> findPublic(String token) {
        return shares.stream().map(r -> (Share) r[1]).filter(s -> s.token().equals(token)).findFirst()
                .map(s -> new PublicShare(s.kind(), s.title(), s.details(), s.completedOn(), s.showName() ? "Grace Hopper" : null));
    }

    @Override
    public boolean journeyFinished(UUID userId) {
        return finished.contains(userId);
    }

    @Override
    public int completedCount(UUID userId, List<String> slugs) {
        return (int) slugs.stream().filter(completed::contains).count();
    }
}
