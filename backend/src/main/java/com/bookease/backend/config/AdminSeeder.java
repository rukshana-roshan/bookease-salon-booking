package com.bookease.backend.config;

import com.bookease.backend.user.Role;
import com.bookease.backend.user.User;
import com.bookease.backend.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates the first admin account from environment variables, so no password
 * is ever stored in a migration file or committed to git.
 */
@Component
public class AdminSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminSeeder.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties props;

    public AdminSeeder(UserRepository users, PasswordEncoder passwordEncoder, AppProperties props) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.props = props;
    }

    @Override
    public void run(ApplicationArguments args) {
        String email = props.admin().email().toLowerCase();
        if (users.existsByEmail(email)) {
            return;
        }
        User admin = new User();
        admin.setEmail(email);
        admin.setFullName(props.admin().name());
        admin.setPasswordHash(passwordEncoder.encode(props.admin().password()));
        admin.setRole(Role.ADMIN);
        users.save(admin);
        log.info("Created admin user {}", email);
    }
}
