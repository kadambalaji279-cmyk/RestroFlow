package com.restroflow.security;

import com.restroflow.enums.Role;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String SECRET = "test-secret-key-that-is-longer-than-32-bytes!!";

    private final JwtService jwt = new JwtService(SECRET, 60_000);

    private UserPrincipal principal(String email) {
        return new UserPrincipal(1L, "Test User", email, "hash", Role.ADMIN, true);
    }

    @Test
    void generatedTokenCarriesSubjectAndValidatesForSameUser() {
        UserPrincipal user = principal("admin@restroflow.com");
        String token = jwt.generateToken(user);

        assertThat(jwt.extractUsername(token)).isEqualTo("admin@restroflow.com");
        assertThat(jwt.isTokenValid(token, user)).isTrue();
        assertThat(jwt.getExpirationSeconds()).isEqualTo(60);
    }

    @Test
    void tokenIsInvalidForAnotherUserOrWhenTampered() {
        UserPrincipal user = principal("admin@restroflow.com");
        String token = jwt.generateToken(user);

        assertThat(jwt.isTokenValid(token, principal("other@restroflow.com"))).isFalse();
        assertThat(jwt.isTokenValid(token + "x", user)).isFalse();
        assertThat(jwt.isTokenValid("not-a-token", user)).isFalse();
    }

    @Test
    void rejectsShortSecret() {
        assertThatThrownBy(() -> new JwtService("too-short", 1000)).isInstanceOf(IllegalStateException.class);
    }
}
