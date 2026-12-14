package com.bookease.backend.auth;

import com.bookease.backend.auth.AuthDtos.AuthResponse;
import com.bookease.backend.auth.AuthDtos.LoginRequest;
import com.bookease.backend.auth.AuthDtos.RegisterRequest;
import com.bookease.backend.auth.AuthDtos.UserResponse;
import com.bookease.backend.common.ConflictException;
import com.bookease.backend.common.NotFoundException;
import com.bookease.backend.security.JwtService;
import com.bookease.backend.user.Role;
import com.bookease.backend.user.User;
import com.bookease.backend.user.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmail(email)) {
            throw new ConflictException("An account with this email already exists");
        }
        User user = new User();
        user.setEmail(email);
        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone() == null || req.phone().isBlank() ? null : req.phone().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        // Public sign-up always creates customers. Admins are created by AdminSeeder.
        user.setRole(Role.CUSTOMER);
        users.save(user);
        return new AuthResponse(jwtService.issueToken(user), UserResponse.from(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        User user = users.findByEmail(req.email().trim().toLowerCase())
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                // Same message for "no such user" and "wrong password", so attackers can't probe which emails exist.
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));
        return new AuthResponse(jwtService.issueToken(user), UserResponse.from(user));
    }

    @Transactional(readOnly = true)
    public UserResponse me(Long userId) {
        return users.findById(userId)
                .map(UserResponse::from)
                .orElseThrow(() -> new NotFoundException("User not found"));
    }
}
