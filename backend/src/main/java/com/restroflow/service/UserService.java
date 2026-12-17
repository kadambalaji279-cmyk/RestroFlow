package com.restroflow.service;

import com.restroflow.dto.UserDtos;
import com.restroflow.entity.User;
import com.restroflow.enums.Role;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.UserRepository;
import com.restroflow.security.SecurityUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final DtoMapper mapper;

    @Transactional(readOnly = true)
    public List<UserDtos.UserResponse> list() {
        return userRepository.findAllByOrderByNameAsc().stream().map(mapper::toUser).toList();
    }

    @Transactional
    public UserDtos.UserResponse create(UserDtos.CreateUserRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        user.setPhone(trimToNull(request.phone()));
        user.setActive(true);
        return mapper.toUser(userRepository.save(user));
    }

    @Transactional
    public UserDtos.UserResponse update(Long id, UserDtos.UpdateUserRequest request) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Employee not found"));
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email) && !user.getEmail().equalsIgnoreCase(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }

        if (!request.active() && user.getId().equals(SecurityUtils.currentUserId())) {
            throw ApiException.badRequest("You cannot deactivate your own account");
        }
        boolean removingAdmin = user.getRole() == Role.ADMIN && request.role() != Role.ADMIN;
        boolean deactivating = !request.active();
        boolean lastAdmin = userRepository.countByRoleAndActiveTrue(Role.ADMIN) <= 1;
        if ((removingAdmin || deactivating) && user.getRole() == Role.ADMIN && lastAdmin) {
            throw ApiException.badRequest("At least one active administrator is required");
        }

        user.setName(request.name().trim());
        user.setEmail(email);
        user.setRole(request.role());
        user.setPhone(trimToNull(request.phone()));
        user.setActive(request.active());
        if (request.password() != null && !request.password().isBlank()) {
            user.setPassword(passwordEncoder.encode(request.password()));
        }
        return mapper.toUser(userRepository.save(user));
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
