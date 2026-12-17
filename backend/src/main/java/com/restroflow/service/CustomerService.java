package com.restroflow.service;

import com.restroflow.dto.CustomerDtos;
import com.restroflow.entity.Customer;
import com.restroflow.entity.Invoice;
import com.restroflow.entity.RestaurantOrder;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.CustomerRepository;
import com.restroflow.repository.InvoiceRepository;
import com.restroflow.repository.RestaurantOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final RestaurantOrderRepository orderRepository;
    private final InvoiceRepository invoiceRepository;
    private final DtoMapper mapper;

    @Transactional(readOnly = true)
    public List<CustomerDtos.CustomerResponse> list(String search) {
        List<Customer> customers = (search == null || search.isBlank())
                ? customerRepository.findAllByOrderByNameAsc()
                : customerRepository.search(search.trim());
        Map<Long, Object[]> stats = new HashMap<>();
        orderRepository.customerStats().forEach(row -> stats.put((Long) row[0], row));
        Map<Long, LocalDateTime> lastVisits = new HashMap<>();
        orderRepository.customerLastVisits().forEach(row -> lastVisits.put((Long) row[0], (LocalDateTime) row[1]));

        return customers.stream().map(customer -> {
            Object[] stat = stats.get(customer.getId());
            long orders = stat == null ? 0 : ((Number) stat[1]).longValue();
            BigDecimal spend = stat == null ? BigDecimal.ZERO : (BigDecimal) stat[2];
            return mapper.toCustomer(customer, orders, spend, lastVisits.get(customer.getId()));
        }).toList();
    }

    @Transactional(readOnly = true)
    public CustomerDtos.CustomerDetailResponse get(Long id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Customer not found"));
        List<RestaurantOrder> orders = orderRepository.findByCustomerIdOrderByCreatedAtDesc(id);
        BigDecimal totalSpend = orders.stream()
                .filter(o -> o.getStatus() != com.restroflow.enums.OrderStatus.CANCELLED)
                .map(RestaurantOrder::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        LocalDateTime lastVisit = orders.isEmpty() ? null : orders.get(0).getCreatedAt();
        CustomerDtos.CustomerResponse response = mapper.toCustomer(customer, orders.size(), totalSpend, lastVisit);
        List<com.restroflow.dto.OrderDtos.OrderSummaryResponse> orderSummaries = orders.stream()
                .map(order -> mapper.toOrderSummary(order,
                        invoiceRepository.findByOrderId(order.getId()).orElse(null)))
                .toList();
        return new CustomerDtos.CustomerDetailResponse(response, orderSummaries);
    }

    @Transactional
    public CustomerDtos.CustomerResponse create(CustomerDtos.CustomerRequest request) {
        String phone = normalizePhone(request.phone());
        if (customerRepository.existsByPhone(phone)) {
            throw ApiException.conflict("A customer with this phone number already exists");
        }
        Customer customer = new Customer();
        apply(customer, request, phone);
        return mapper.toCustomer(customerRepository.save(customer), 0, BigDecimal.ZERO, null);
    }

    @Transactional
    public CustomerDtos.CustomerResponse update(Long id, CustomerDtos.CustomerRequest request) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Customer not found"));
        String phone = normalizePhone(request.phone());
        if (customerRepository.existsByPhoneAndIdNot(phone, id)) {
            throw ApiException.conflict("A customer with this phone number already exists");
        }
        apply(customer, request, phone);
        Customer saved = customerRepository.save(customer);

        List<RestaurantOrder> orders = orderRepository.findByCustomerIdOrderByCreatedAtDesc(id);
        BigDecimal totalSpend = orders.stream()
                .filter(o -> o.getStatus() != com.restroflow.enums.OrderStatus.CANCELLED)
                .map(RestaurantOrder::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return mapper.toCustomer(saved, orders.size(), totalSpend,
                orders.isEmpty() ? null : orders.get(0).getCreatedAt());
    }

    @Transactional
    public void delete(Long id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Customer not found"));
        if (orderRepository.existsByCustomerId(id)) {
            throw ApiException.conflict("This customer has order history and cannot be deleted");
        }
        customerRepository.delete(customer);
    }

    private void apply(Customer customer, CustomerDtos.CustomerRequest request, String phone) {
        customer.setName(request.name().trim());
        customer.setPhone(phone);
        customer.setEmail(trimToNull(request.email()));
        customer.setAddress(trimToNull(request.address()));
        customer.setNotes(trimToNull(request.notes()));
    }

    private String normalizePhone(String phone) {
        return phone.trim().replaceAll("\\s+", " ");
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
