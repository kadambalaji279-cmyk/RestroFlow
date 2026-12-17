package com.restroflow.config;

import com.restroflow.entity.*;
import com.restroflow.enums.*;
import com.restroflow.repository.*;
import com.restroflow.service.BillingCalculator;
import com.restroflow.service.SettingsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final UserRepository userRepository;
    private final RestaurantTableRepository tableRepository;
    private final CategoryRepository categoryRepository;
    private final MenuItemRepository menuItemRepository;
    private final CustomerRepository customerRepository;
    private final IngredientRepository ingredientRepository;
    private final InventoryTransactionRepository inventoryTransactionRepository;
    private final RecipeRepository recipeRepository;
    private final RestaurantOrderRepository orderRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final RestaurantSettingsRepository settingsRepository;
    private final SettingsService settingsService;
    private final BillingCalculator calculator;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.seed-demo-data:true}")
    private boolean demoData;

    @Value("${ADMIN_NAME:Aarav Mehta}")
    private String adminName;

    @Value("${ADMIN_EMAIL:admin@restroflow.com}")
    private String adminEmail;

    @Value("${ADMIN_PASSWORD:Admin@123}")
    private String adminPassword;

    // seeding context
    private Random rng;
    private RestaurantSettings settings;
    private List<MenuItem> menuItems;
    private List<Customer> customers;
    private User admin;
    private User staff;
    private final Map<LocalDate, Integer> orderSeq = new HashMap<>();
    private final Map<LocalDate, Integer> invoiceSeq = new HashMap<>();
    private LocalDateTime seedNow;

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            log.info("Database already initialised – skipping data seeding");
            return;
        }
        settings = settingsService.getSettings();
        admin = createUser(adminName, adminEmail.toLowerCase(), adminPassword, Role.ADMIN, "+91 98765 43210");

        if (!demoData) {
            log.info("Demo seeding disabled. Bootstrapped admin account {}", admin.getEmail());
            return;
        }

        log.info("Seeding RestroFlow demo data (tables, menu, customers, ingredients, orders)…");
        rng = new Random(20261217L);
        seedNow = LocalDateTime.now();

        staff = createUser("Priya Sharma", "staff@restroflow.com", "Staff@123", Role.STAFF, "+91 98765 43211");
        createUser("Rohan Verma", "rohan@restroflow.com", "Staff@123", Role.STAFF, "+91 98765 43212");

        List<RestaurantTable> tables = seedTables();
        seedCategoriesAndMenu();
        customers = seedCustomers();
        seedInventory();
        seedRecipes();

        int ordersSeeded = seedOrderHistory(tables);
        seedTodayOrders(tables);

        // Final table states reflect active orders and manual statuses
        setTableStatus(tables, "T03", TableStatus.OCCUPIED);
        setTableStatus(tables, "T06", TableStatus.OCCUPIED);
        setTableStatus(tables, "T08", TableStatus.OCCUPIED);
        setTableStatus(tables, "T11", TableStatus.RESERVED);
        setTableStatus(tables, "T12", TableStatus.CLEANING);

        log.info("Demo data ready: {} tables, {} categories, {} menu items, {} customers, {} orders",
                tables.size(), categoryRepository.count(), menuItemRepository.count(),
                customers.size(), ordersSeeded + 6);
    }

    private User createUser(String name, String email, String rawPassword, Role role, String phone) {
        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setRole(role);
        user.setPhone(phone);
        user.setActive(true);
        return userRepository.save(user);
    }

    private List<RestaurantTable> seedTables() {
        String[][] data = {
                {"T01", "2", "Window Side"}, {"T02", "2", "Window Side"}, {"T03", "4", "Indoor"},
                {"T04", "4", "Indoor"}, {"T05", "4", "Indoor"}, {"T06", "6", "Indoor"},
                {"T07", "6", "Terrace"}, {"T08", "4", "Terrace"}, {"T09", "8", "Family Room"},
                {"T10", "8", "Family Room"}, {"T11", "4", "Lounge"}, {"T12", "2", "Bar Counter"}
        };
        List<RestaurantTable> tables = new ArrayList<>();
        for (String[] row : data) {
            RestaurantTable table = new RestaurantTable();
            table.setNumber(row[0]);
            table.setCapacity(Integer.parseInt(row[1]));
            table.setLocation(row[2]);
            table.setStatus(TableStatus.AVAILABLE);
            tables.add(tableRepository.save(table));
        }
        return tables;
    }

    private void seedCategoriesAndMenu() {
        Object[][] categoryData = {
                {"Starters", "Crispy, smoky and spicy bites to begin the meal", "🥟", "#F97316", 1},
                {"Main Course", "Signature curries, biryanis and Indian breads", "🍛", "#4F46E5", 2},
                {"Fast Food", "Burgers, pizzas and quick favourites", "🍔", "#EF4444", 3},
                {"Beverages", "Refreshing coolers, coffee and chai", "🥤", "#0EA5E9", 4},
                {"Desserts", "Indian classics and indulgent sweet treats", "🍰", "#EC4899", 5},
                {"Special Offers", "Chef-curated combos and family feasts", "⭐", "#10B981", 6}
        };
        Map<String, Category> categories = new LinkedHashMap<>();
        for (Object[] row : categoryData) {
            Category category = new Category();
            category.setName((String) row[0]);
            category.setDescription((String) row[1]);
            category.setIcon((String) row[2]);
            category.setColor((String) row[3]);
            category.setSortOrder((Integer) row[4]);
            category.setActive(true);
            categories.put(category.getName(), categoryRepository.save(category));
        }

        Object[][] itemData = {
                {"Paneer Tikka", "Char-grilled cottage cheese cubes marinated in smoky spices, served with mint chutney.", "289.00", "Starters", "paneer-tikka", true, 18, "Cottage cheese (paneer) 200g • Onion 100g"},
                {"Chicken Tikka", "Tender chicken chunks marinated in yoghurt and spices, finished in the tandoor.", "329.00", "Starters", "chicken-tikka", false, 22, null},
                {"Veg Spring Rolls", "Crispy rolls stuffed with julienned vegetables and glass noodles.", "199.00", "Starters", "veg-spring-rolls", true, 12, null},
                {"Masala Papad", "Roasted papad topped with spiced onion, tomato and coriander.", "89.00", "Starters", "masala-papad", true, 5, null},
                {"Veg Biryani", "Aromatic basmati rice dum-cooked with garden vegetables and saffron.", "279.00", "Main Course", "veg-biryani", true, 25, "Basmati rice 200g • Tomato 100g • Onion 60g"},
                {"Chicken Biryani", "Hyderabadi-style biryani layered with spiced chicken and fragrant rice.", "329.00", "Main Course", "chicken-biryani", false, 28, "Chicken 250g • Basmati rice 200g • Onion 50g"},
                {"Dal Tadka", "Yellow lentils tempered with cumin, garlic and ghee.", "219.00", "Main Course", "dal-tadka", true, 15, null},
                {"Butter Chicken", "Tandoori chicken simmered in a creamy tomato and butter gravy.", "379.00", "Main Course", "butter-chicken", false, 25, "Chicken 300g • Tomato 150g • Milk 100ml"},
                {"Paneer Butter Masala", "Soft paneer cubes in a rich, velvety tomato-cashew gravy.", "319.00", "Main Course", "paneer-butter-masala", true, 20, null},
                {"Masala Dosa", "Crisp rice crepe filled with spiced potato masala, with sambar and chutney.", "179.00", "Main Course", "masala-dosa", true, 15, "Basmati rice 120g • Potato 150g • Onion 50g"},
                {"Butter Naan", "Soft tandoor-baked naan brushed with butter.", "59.00", "Main Course", "butter-naan", true, 8, null},
                {"Veg Burger", "Crunchy vegetable patty with lettuce, tomato and house sauce.", "159.00", "Fast Food", "veg-burger", true, 12, null},
                {"Chicken Burger", "Grilled chicken fillet, cheese and smoky mayo in a toasted bun.", "189.00", "Fast Food", "chicken-burger", false, 14, null},
                {"Margherita Pizza", "Wood-fired thin crust with San Marzano style sauce and mozzarella.", "299.00", "Fast Food", "margherita-pizza", true, 20, "Wheat flour 180g • Tomato 120g • Mozzarella 150g"},
                {"French Fries", "Golden shoestring fries seasoned with peri-peri salt.", "129.00", "Fast Food", "french-fries", true, 10, null},
                {"Veg Grilled Sandwich", "Triple-decker sandwich with grilled veggies and melted cheese.", "149.00", "Fast Food", "veg-grilled-sandwich", true, 10, null},
                {"Cold Coffee", "Creamy iced coffee blended with milk and a hint of chocolate.", "149.00", "Beverages", "cold-coffee", true, 7, "Milk 200ml • Coffee beans 20g"},
                {"Fresh Lime Soda", "Sparkling soda with fresh lime and a pinch of black salt.", "99.00", "Beverages", "fresh-lime-soda", true, 5, null},
                {"Masala Chai", "India's favourite cutting chai brewed with ginger and cardamom.", "49.00", "Beverages", "masala-chai", true, 5, null},
                {"Mango Lassi", "Chilled Alphonso mango yoghurt smoothie.", "129.00", "Beverages", "mango-lassi", true, 6, null},
                {"Gulab Jamun", "Warm milk-dough dumplings soaked in rose-scented syrup.", "99.00", "Desserts", "gulab-jamun", true, 5, null},
                {"Chocolate Brownie", "Fudgy chocolate brownie served warm with vanilla cream.", "179.00", "Desserts", "chocolate-brownie", true, 8, null},
                {"Rasmalai", "Soft chenna patties in chilled saffron and cardamom milk.", "129.00", "Desserts", "rasmalai", true, 5, null},
                {"Chef's Special Thali", "A grand platter of paneer, dal, jeera rice, raita, salad and two butter naans.", "399.00", "Special Offers", "chefs-special-thali", true, 25, "Paneer 100g • Basmati rice 150g • Wheat flour 120g • Milk 80ml"},
                {"Royal Feast Platter", "A shareable platter of tandoori chicken, seekh kebab, biryani, dal makhani and desserts for two.", "899.00", "Special Offers", "royal-feast-platter", false, 35, null}
        };

        this.menuItems = new ArrayList<>();
        for (Object[] row : itemData) {
            MenuItem item = new MenuItem();
            item.setName((String) row[0]);
            item.setDescription((String) row[1]);
            item.setPrice(new BigDecimal((String) row[2]));
            item.setCategory(categories.get((String) row[3]));
            item.setImageUrl("/food/" + row[4] + ".svg");
            item.setVegetarian((Boolean) row[5]);
            item.setPrepTimeMinutes((Integer) row[6]);
            item.setAvailable(true);
            menuItems.add(menuItemRepository.save(item));
        }
    }

    private List<Customer> seedCustomers() {
        String[][] data = {
                {"Ananya Iyer", "+91 98450 12345", "ananya.iyer@example.com", "12, 4th Block, Koramangala, Bengaluru"},
                {"Rahul Sharma", "+91 98200 11223", "rahul.sharma@example.com", "8, MG Road, Bengaluru"},
                {"Meera Nair", "+91 99001 12233", "meera.nair@example.com", "21, HSR Layout Sector 2, Bengaluru"},
                {"Arjun Reddy", "+91 97012 34567", "arjun.reddy@example.com", "5, Jubilee Hills, Hyderabad"},
                {"Sneha Kulkarni", "+91 97654 32109", "sneha.kulkarni@example.com", "14, Baner Road, Pune"},
                {"Vikram Singh", "+91 98123 45678", "vikram.singh@example.com", "9, Hauz Khas, New Delhi"},
                {"Kavya Menon", "+91 98470 98765", "kavya.menon@example.com", "33, Indiranagar, Bengaluru"},
                {"Aditya Rao", "+91 97319 87654", "aditya.rao@example.com", "18, Whitefield, Bengaluru"},
                {"Pooja Desai", "+91 98866 55443", "pooja.desai@example.com", "7, Bandra West, Mumbai"},
                {"Rohan Gupta", "+91 95912 34567", "rohan.gupta@example.com", "3, Salt Lake Sector 5, Kolkata"}
        };
        List<Customer> list = new ArrayList<>();
        for (String[] row : data) {
            Customer customer = new Customer();
            customer.setName(row[0]);
            customer.setPhone(row[1]);
            customer.setEmail(row[2]);
            customer.setAddress(row[3]);
            customer.setNotes("Prefers a quiet corner table");
            list.add(customerRepository.save(customer));
        }
        return list;
    }

    private void seedInventory() {
        Object[][] data = {
                {"Paneer", "kg", "8.000", "3.000", "380.00", "Nandini Dairy Fresh"},
                {"Chicken", "kg", "12.000", "4.000", "260.00", "FreshCut Meats"},
                {"Basmati Rice", "kg", "25.000", "8.000", "120.00", "India Gate Distributors"},
                {"Wheat Flour", "kg", "15.000", "5.000", "48.00", "Annapurna Mills"},
                {"Tomatoes", "kg", "18.000", "6.000", "32.00", "GreenLeaf Farms"},
                {"Onions", "kg", "22.000", "8.000", "28.00", "GreenLeaf Farms"},
                {"Milk", "l", "4.500", "6.000", "62.00", "Nandini Dairy Fresh"},
                {"Coffee Beans", "kg", "1.200", "1.500", "950.00", "Beanology Roasters"},
                {"Potatoes", "kg", "16.000", "6.000", "26.00", "GreenLeaf Farms"},
                {"Cooking Oil", "l", "10.000", "4.000", "140.00", "Fortune Wholesale"},
                {"Mozzarella Cheese", "kg", "3.500", "2.000", "460.00", "Nandini Dairy Fresh"}
        };
        int i = 0;
        for (Object[] row : data) {
            Ingredient ingredient = new Ingredient();
            ingredient.setName((String) row[0]);
            ingredient.setUnit((String) row[1]);
            ingredient.setQuantity(new BigDecimal((String) row[2]));
            ingredient.setMinimumStock(new BigDecimal((String) row[3]));
            ingredient.setPurchasePrice(new BigDecimal((String) row[4]));
            ingredient.setSupplier((String) row[5]);
            Ingredient saved = ingredientRepository.save(ingredient);

            InventoryTransaction tx = new InventoryTransaction();
            tx.setIngredient(saved);
            tx.setType(InventoryTransactionType.PURCHASE);
            tx.setQuantityChange(saved.getQuantity());
            tx.setBalanceAfter(saved.getQuantity());
            tx.setNote("Opening stock – supplier invoice #" + (1024 + i));
            tx.setCreatedBy(admin);
            tx.setCreatedAt(seedNow.minusDays(40).plusMinutes(i * 7L));
            inventoryTransactionRepository.save(tx);
            i++;
        }
    }

    private void seedRecipes() {
        Map<String, Ingredient> ingredients = new HashMap<>();
        ingredientRepository.findAll().forEach(ing -> ingredients.put(ing.getName(), ing));
        Map<String, MenuItem> items = new HashMap<>();
        menuItems.forEach(item -> items.put(item.getName(), item));

        addRecipe(items.get("Paneer Tikka"), "Tandoor marinade for one plate",
                Map.of("Paneer", "0.200", "Onions", "0.100"), ingredients);
        addRecipe(items.get("Veg Biryani"), "One portion dum biryani",
                Map.of("Basmati Rice", "0.200", "Tomatoes", "0.100", "Onions", "0.060"), ingredients);
        addRecipe(items.get("Chicken Biryani"), "One portion chicken biryani",
                Map.of("Chicken", "0.250", "Basmati Rice", "0.200", "Onions", "0.050"), ingredients);
        addRecipe(items.get("Butter Chicken"), "One portion gravy",
                Map.of("Chicken", "0.300", "Tomatoes", "0.150", "Milk", "0.100"), ingredients);
        addRecipe(items.get("Masala Dosa"), "Two dosas with potato masala",
                Map.of("Basmati Rice", "0.120", "Potatoes", "0.150", "Onions", "0.050"), ingredients);
        addRecipe(items.get("Margherita Pizza"), "One 10-inch thin crust pizza",
                Map.of("Wheat Flour", "0.180", "Tomatoes", "0.120", "Mozzarella Cheese", "0.150"), ingredients);
        addRecipe(items.get("Cold Coffee"), "One tall glass",
                Map.of("Milk", "0.200", "Coffee Beans", "0.020"), ingredients);
        addRecipe(items.get("Chef's Special Thali"), "One thali platter",
                Map.of("Paneer", "0.100", "Basmati Rice", "0.150", "Wheat Flour", "0.120", "Milk", "0.080"), ingredients);
    }

    private void addRecipe(MenuItem item, String notes, Map<String, String> links, Map<String, Ingredient> ingredients) {
        Recipe recipe = new Recipe();
        recipe.setMenuItem(item);
        recipe.setNotes(notes);
        links.forEach((name, qty) -> {
            RecipeIngredient ri = new RecipeIngredient();
            ri.setIngredient(ingredients.get(name));
            ri.setQuantity(new BigDecimal(qty));
            recipe.addIngredient(ri);
        });
        recipeRepository.save(recipe);
    }

    private int seedOrderHistory(List<RestaurantTable> tables) {
        LocalDate today = seedNow.toLocalDate();
        int total = 0;

        // Recent 60 days – varied day-of-week volumes
        for (int daysAgo = 60; daysAgo >= 1; daysAgo--) {
            LocalDate date = today.minusDays(daysAgo);
            boolean weekend = date.getDayOfWeek().getValue() >= 6;
            int count = weekend ? 4 + rng.nextInt(2) : 2 + rng.nextInt(2);
            for (int n = 0; n < count; n++) {
                LocalDateTime createdAt = date.atTime(LocalTime.of(11 + rng.nextInt(11), rng.nextInt(60)));
                RestaurantTable table = tables.get(rng.nextInt(tables.size()));
                Customer customer = rng.nextInt(100) < 72 ? customers.get(rng.nextInt(customers.size())) : null;
                boolean cancelled = rng.nextInt(100) < 5;
                if (cancelled) {
                    seedOrder(createdAt, table, customer, OrderStatus.CANCELLED, false, null, false, rng.nextBoolean() ? staff : admin);
                } else {
                    seedOrder(createdAt, table, customer, OrderStatus.COMPLETED, true, null, true, rng.nextBoolean() ? staff : admin);
                }
                total++;
            }
        }

        // Older months – sparse history so the monthly revenue chart has 6 months of data
        for (int monthsBack = 5; monthsBack >= 2; monthsBack--) {
            LocalDate monthDate = today.minusMonths(monthsBack);
            int[] days = {4, 10, 16, 22, 27};
            for (int day : days) {
                LocalDate date = monthDate.withDayOfMonth(Math.min(day, monthDate.lengthOfMonth()));
                if (date.isAfter(today.minusDays(61))) {
                    continue;
                }
                int count = 4 + rng.nextInt(2);
                for (int n = 0; n < count; n++) {
                    LocalDateTime createdAt = date.atTime(LocalTime.of(11 + rng.nextInt(11), rng.nextInt(60)));
                    RestaurantTable table = tables.get(rng.nextInt(tables.size()));
                    Customer customer = rng.nextInt(100) < 72 ? customers.get(rng.nextInt(customers.size())) : null;
                    seedOrder(createdAt, table, customer, OrderStatus.COMPLETED, true, null, true,
                            rng.nextBoolean() ? staff : admin);
                    total++;
                }
            }
        }
        return total;
    }

    private void seedTodayOrders(List<RestaurantTable> tables) {
        Map<String, RestaurantTable> byNumber = new HashMap<>();
        tables.forEach(t -> byNumber.put(t.getNumber(), t));
        LocalDateTime now = seedNow;

        seedOrder(minutesBefore(now, 260), byNumber.get("T01"), customers.get(0), OrderStatus.COMPLETED,
                true, PaymentMethod.UPI, true, staff);
        seedOrder(minutesBefore(now, 210), byNumber.get("T02"), customers.get(1), OrderStatus.COMPLETED,
                true, PaymentMethod.CASH, true, staff);
        seedOrder(minutesBefore(now, 150), byNumber.get("T04"), customers.get(2), OrderStatus.COMPLETED,
                true, PaymentMethod.CREDIT_CARD, true, staff);
        seedOrder(minutesBefore(now, 70), byNumber.get("T03"), customers.get(3), OrderStatus.READY,
                false, null, true, staff);
        seedOrder(minutesBefore(now, 40), byNumber.get("T06"), null, OrderStatus.PREPARING,
                false, null, false, staff);
        seedOrder(minutesBefore(now, 18), byNumber.get("T08"), customers.get(6), OrderStatus.CONFIRMED,
                false, null, false, staff);
    }

    /**
     * Creates one internally consistent order with optional invoice and payment.
     */
    private void seedOrder(LocalDateTime createdAt, RestaurantTable table, Customer customer,
                           OrderStatus status, boolean paid, PaymentMethod method, boolean createInvoice,
                           User actor) {
        LocalDate day = createdAt.toLocalDate();
        int orderSequence = orderSeq.merge(day, 1, Integer::sum);
        int historyIndex = rng.nextInt(100);
        int itemCount = 2 + rng.nextInt(4);

        List<MenuItem> shuffled = new ArrayList<>(menuItems);
        Collections.shuffle(shuffled, rng);

        RestaurantOrder order = new RestaurantOrder();
        order.setOrderNumber(String.format("ORD-%s-%04d", day.format(DAY), orderSequence));
        order.setTable(table);
        order.setCustomer(customer);
        order.setCustomerName(customer == null ? "Walk-in Customer" : customer.getName());
        order.setCreatedBy(actor);
        order.setStatus(status);
        order.setPaymentStatus(paid ? PaymentStatus.PAID : PaymentStatus.UNPAID);
        order.setNotes(historyIndex < 8 ? "Celebration – please bring dessert with a candle" : null);
        order.setCreatedAt(createdAt);
        order.setUpdatedAt(createdAt);

        BigDecimal subtotal = BigDecimal.ZERO;
        String[] instructions = {"Less spicy", "No onion", "Extra chutney", "Jain preparation", "Less oil"};
        for (int i = 0; i < itemCount; i++) {
            MenuItem menuItem = shuffled.get(i);
            int quantity = rng.nextInt(100) < 70 ? 1 : (rng.nextInt(100) < 85 ? 2 : 3);
            BigDecimal lineTotal = calculator.lineTotal(menuItem.getPrice(), quantity);
            OrderItem orderItem = new OrderItem();
            orderItem.setMenuItem(menuItem);
            orderItem.setItemName(menuItem.getName());
            orderItem.setUnitPrice(calculator.money(menuItem.getPrice()));
            orderItem.setQuantity(quantity);
            orderItem.setLineTotal(lineTotal);
            orderItem.setVegetarian(menuItem.isVegetarian());
            orderItem.setSpecialInstructions(rng.nextInt(100) < 18
                    ? instructions[rng.nextInt(instructions.length)] : null);
            orderItem.setCreatedAt(createdAt);
            orderItem.setUpdatedAt(createdAt);
            order.addItem(orderItem);
            subtotal = subtotal.add(lineTotal);
        }

        BigDecimal discount = BigDecimal.ZERO;
        int discountRoll = rng.nextInt(100);
        if (discountRoll < 10) {
            discount = calculator.money(subtotal.multiply(new BigDecimal("0.10")));
        } else if (discountRoll < 17) {
            discount = new BigDecimal("50.00");
        }
        BillingCalculator.Totals totals = calculator.calculate(subtotal, discount, settings.getGstPercentage());
        order.setSubtotal(totals.subtotal());
        order.setDiscountAmount(totals.discount());
        order.setTaxRate(totals.taxRate());
        order.setTaxAmount(totals.taxAmount());
        order.setTotalAmount(totals.total());

        LocalDateTime completedAt = paid ? earliest(createdAt.plusMinutes(32 + rng.nextInt(20)), seedNow) : null;
        order.setCompletedAt(completedAt);
        RestaurantOrder savedOrder = orderRepository.save(order);

        if (status == OrderStatus.CANCELLED) {
            return;
        }
        if (!createInvoice && !paid) {
            return;
        }

        int invoiceSequence = invoiceSeq.merge(day, 1, Integer::sum);
        LocalDateTime issuedAt = earliest(createdAt.plusMinutes(8 + rng.nextInt(8)), seedNow);
        Invoice invoice = new Invoice();
        invoice.setInvoiceNumber(String.format("%s-%s-%04d", settings.getInvoicePrefix(), day.format(DAY), invoiceSequence));
        invoice.setOrder(savedOrder);
        invoice.setCustomerName(savedOrder.getCustomerName());
        invoice.setTableNumber(table.getNumber());
        invoice.setSubtotal(savedOrder.getSubtotal());
        invoice.setDiscountAmount(savedOrder.getDiscountAmount());
        invoice.setTaxRate(savedOrder.getTaxRate());
        invoice.setTaxAmount(savedOrder.getTaxAmount());
        invoice.setTotalAmount(savedOrder.getTotalAmount());
        invoice.setStatus(paid ? InvoiceStatus.PAID : InvoiceStatus.UNPAID);
        invoice.setIssuedAt(issuedAt);
        invoice.setPaidAt(paid ? completedAt : null);
        invoice.setCreatedAt(issuedAt);
        invoice.setUpdatedAt(issuedAt);
        Invoice savedInvoice = invoiceRepository.save(invoice);

        if (paid) {
            PaymentMethod payMethod = method == null ? pickMethod() : method;
            LocalDateTime paidAt = earliest(completedAt, seedNow);
            Payment payment = new Payment();
            payment.setInvoice(savedInvoice);
            payment.setAmount(savedInvoice.getTotalAmount());
            payment.setMethod(payMethod);
            payment.setReference(reference(payMethod, day, orderSequence));
            payment.setPaidAt(paidAt);
            payment.setRecordedBy(actor);
            payment.setCreatedAt(paidAt);
            payment.setUpdatedAt(paidAt);
            paymentRepository.save(payment);
        }
    }

    private PaymentMethod pickMethod() {
        int roll = rng.nextInt(100);
        if (roll < 34) {
            return PaymentMethod.CASH;
        }
        if (roll < 74) {
            return PaymentMethod.UPI;
        }
        if (roll < 89) {
            return PaymentMethod.CREDIT_CARD;
        }
        return PaymentMethod.DEBIT_CARD;
    }

    private String reference(PaymentMethod method, LocalDate day, int sequence) {
        int digits = 100000 + rng.nextInt(900000);
        return switch (method) {
            case CASH -> "CASH-" + day.format(DAY) + "-" + digits;
            case UPI -> "UPI" + day.format(DAY) + digits;
            case CREDIT_CARD -> "CC-" + digits;
            case DEBIT_CARD -> "DC-" + digits;
        };
    }

    private void setTableStatus(List<RestaurantTable> tables, String number, TableStatus status) {
        tables.stream().filter(t -> t.getNumber().equals(number)).findFirst().ifPresent(table -> {
            table.setStatus(status);
            tableRepository.save(table);
        });
    }

    private LocalDateTime minutesBefore(LocalDateTime now, int minutes) {
        LocalDateTime dayStart = now.toLocalDate().atStartOfDay().plusMinutes(2);
        LocalDateTime candidate = now.minusMinutes(minutes);
        return candidate.isBefore(dayStart) ? dayStart : candidate;
    }

    private LocalDateTime earliest(LocalDateTime a, LocalDateTime b) {
        return a.isAfter(b) ? b : a;
    }
}
