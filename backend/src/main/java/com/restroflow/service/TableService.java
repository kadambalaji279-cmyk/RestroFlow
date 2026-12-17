package com.restroflow.service;

import com.restroflow.dto.TableDtos;
import com.restroflow.entity.RestaurantOrder;
import com.restroflow.entity.RestaurantTable;
import com.restroflow.enums.OrderStatus;
import com.restroflow.enums.TableStatus;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.RestaurantOrderRepository;
import com.restroflow.repository.RestaurantTableRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TableService {

    private final RestaurantTableRepository tableRepository;
    private final RestaurantOrderRepository orderRepository;
    private final DtoMapper mapper;

    @Transactional(readOnly = true)
    public List<TableDtos.TableResponse> list(TableStatus status) {
        List<RestaurantTable> tables = status == null
                ? tableRepository.findAllByOrderByNumberAsc()
                : tableRepository.findByStatusOrderByNumberAsc(status);
        return tables.stream()
                .map(table -> mapper.toTable(table, findActiveOrder(table.getId())))
                .toList();
    }

    @Transactional
    public TableDtos.TableResponse create(TableDtos.TableRequest request) {
        String number = request.number().trim().toUpperCase();
        if (tableRepository.existsByNumber(number)) {
            throw ApiException.conflict("Table " + number + " already exists");
        }
        RestaurantTable table = new RestaurantTable();
        table.setNumber(number);
        table.setCapacity(request.capacity());
        table.setLocation(trimToNull(request.location()));
        table.setStatus(TableStatus.AVAILABLE);
        return mapper.toTable(tableRepository.save(table), null);
    }

    @Transactional
    public TableDtos.TableResponse update(Long id, TableDtos.TableRequest request) {
        RestaurantTable table = tableRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Table not found"));
        String number = request.number().trim().toUpperCase();
        if (tableRepository.existsByNumber(number) && !table.getNumber().equalsIgnoreCase(number)) {
            throw ApiException.conflict("Table " + number + " already exists");
        }
        table.setNumber(number);
        table.setCapacity(request.capacity());
        table.setLocation(trimToNull(request.location()));
        return mapper.toTable(tableRepository.save(table), findActiveOrder(id));
    }

    @Transactional
    public TableDtos.TableResponse updateStatus(Long id, TableStatus status) {
        RestaurantTable table = tableRepository.findForUpdateById(id)
                .orElseThrow(() -> ApiException.notFound("Table not found"));
        RestaurantOrder activeOrder = findActiveOrder(id);
        if (activeOrder != null && status != TableStatus.OCCUPIED) {
            throw ApiException.conflict("Table " + table.getNumber() + " has an active order ("
                    + activeOrder.getOrderNumber() + "). Complete or cancel it before changing the table status.");
        }
        table.setStatus(status);
        return mapper.toTable(tableRepository.save(table), activeOrder);
    }

    @Transactional
    public void delete(Long id) {
        RestaurantTable table = tableRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Table not found"));
        if (orderRepository.existsByTableId(id)) {
            throw ApiException.conflict("This table has order history and cannot be deleted. Rename it instead.");
        }
        tableRepository.delete(table);
    }

    public RestaurantOrder findActiveOrder(Long tableId) {
        List<RestaurantOrder> active = orderRepository.findActiveByTableId(tableId, OrderStatus.ACTIVE_STATUSES);
        return active.isEmpty() ? null : active.get(0);
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
