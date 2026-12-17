package com.restroflow.service;

import com.restroflow.dto.AuthDtos;
import com.restroflow.entity.User;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.UserRepository;
import com.restroflow.security.JwtService;
import com.restroflow.security.SecurityUtils;
import com.restroflow.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final DtoMapper mapper;

    public AuthDtos.LoginResponse login(AuthDtos.LoginRequest request) {
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.email().trim().toLowerCase(), request.password()));
        } catch (BadCredentialsException ex) {
            throw ApiException.unauthorized("Invalid email or password");
        } catch (DisabledException ex) {
            throw ApiException.forbidden("This account has been deactivated. Contact your administrator.");
        }

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        User user = userRepository.findByEmailIgnoreCase(principal.getEmail())
                .orElseThrow(() -> ApiException.unauthorized("User account no longer exists"));
        String token = jwtService.generateToken(principal);
        log.info("User {} logged in as {}", user.getEmail(), user.getRole());
        return new AuthDtos.LoginResponse(token, "Bearer", jwtService.getExpirationSeconds(),
                mapper.toUserInfo(user));
    }

    public AuthDtos.UserInfo me() {
        UserPrincipal principal = SecurityUtils.currentUser();
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.unauthorized("User account no longer exists"));
        return mapper.toUserInfo(user);
    }
}
