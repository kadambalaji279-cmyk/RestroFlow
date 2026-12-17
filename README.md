# RestroFlow – Smart Restaurant Management & Billing System

A full-stack restaurant POS and management platform designed to simplify restaurant operations. Manage orders, tables, menu items, inventory, GST billing, invoices, payments, customers and sales reports through one centralized dashboard.

## 🚀 Live Demo

**Live Website:** https://restroflow-rho.vercel.app

**Backend:** https://restroflow-brlw.onrender.com

**GitHub Repository:** https://github.com/kadambalaji279-cmyk/RestroFlow

### Demo Login Credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@restroflow.com | Admin@123 |
| Staff | staff@restroflow.com | Staff@123 |

> These are demo credentials for assessment and testing purposes.

---

## 📌 Project Overview

RestroFlow is a full-stack restaurant management system that helps restaurant administrators and staff manage daily operations efficiently.

The platform provides a visual POS interface, real-time order management, GST-ready billing, invoice PDF generation, inventory tracking, customer management and business analytics.

The application uses a React frontend, Spring Boot REST API and MySQL database.

---

## ✨ Features

### 1. Dashboard
- Revenue and sales analytics.
- Total orders and payment statistics.
- Active table overview.
- Low-stock alerts.
- Top-selling menu items.
- Recent orders and business charts.

### 2. Point of Sale (POS)
- Create restaurant orders.
- Select available tables.
- Add menu items and adjust quantities.
- Apply discounts.
- Automatically calculate GST.
- Confirm orders and update table status.

### 3. Order Management
- View and manage restaurant orders.
- Track order status.
- Manage order lifecycle.
- View order details.

### 4. Table Management
- Manage restaurant tables.
- Track available and occupied tables.
- Update table status.
- Associate tables with active orders.

### 5. Menu Management
- Manage menu categories.
- Add, edit and delete menu items.
- Configure item prices.
- Manage item availability.
- Support vegetarian and non-vegetarian items.

### 6. GST Billing & Invoices
- Generate GST invoices.
- Calculate subtotal, discounts and taxes.
- Generate invoice PDFs.
- Preview and print invoices.
- Configure GST percentage and invoice prefix.

### 7. Payments
- Record cash payments.
- Record UPI payments.
- Record debit and credit card payments.
- Maintain payment references.
- Prevent duplicate payment recording.

### 8. Customer Management
- Add and manage customers.
- Maintain customer information.
- View customer order history.

### 9. Inventory Management
- Manage ingredients and stock.
- Track inventory transactions.
- Monitor low-stock items.
- Record purchases, wastage and adjustments.
- Automatically deduct recipe-linked ingredients when orders are confirmed.

### 10. Reports & Analytics
- Daily, weekly and monthly reports.
- Revenue and tax summaries.
- Best-selling products.
- Payment method analysis.
- CSV export and print support.

### 11. Employee Management
- Manage employee accounts.
- Support Admin and Staff roles.
- Role-based access control.

### 12. Restaurant Settings
- Restaurant profile configuration.
- Contact information.
- GST configuration.
- Currency settings.
- Invoice customization.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, JavaScript |
| Styling | Tailwind CSS |
| Backend | Java 21, Spring Boot 3.5 |
| API | Spring Boot REST APIs |
| Security | Spring Security, JWT, BCrypt |
| Database | MySQL |
| ORM | Spring Data JPA, Hibernate |
| Charts | Recharts |
| PDF Generation | OpenPDF |
| Build Tools | Maven, npm |
| Version Control | Git, GitHub |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Database Hosting | Railway |

---

## 🏗️ System Architecture

```text
             React Frontend
                  |
                  | HTTPS / REST API
                  |
             Spring Boot API
                  |
             Spring Security
                  |
             Service Layer
                  |
             Repository Layer
                  |
                MySQL
```

### Deployment Architecture

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | Railway |
| Source Code | GitHub |

---

## 🔐 Authentication & Security

- JWT-based authentication.
- BCrypt password hashing.
- Admin and Staff roles.
- Role-based authorization.
- Protected frontend routes.
- Backend API access restrictions.
- Environment-based configuration for sensitive credentials.

---

## 🧾 Billing Calculation

RestroFlow uses the following billing calculation:

```text
Subtotal = Sum of item price × quantity

Taxable Amount = Subtotal - Discount

GST = Taxable Amount × GST Rate / 100

Grand Total = Taxable Amount + GST
```

GST is calculated once on the discounted amount. The backend is responsible for validating and calculating final order totals.

---

## 🗄️ Database

The application uses MySQL for persistent storage.

Major database entities include:

- User
- RestaurantTable
- Category
- MenuItem
- Customer
- RestaurantOrder
- OrderItem
- Invoice
- Payment
- Ingredient
- InventoryTransaction
- Recipe
- RecipeIngredient
- RestaurantSettings

---

## 📂 Project Structure

```text
RestroFlow/
│
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/
│   │   │   │   └── com/restroflow/
│   │   │   │       ├── config/
│   │   │   │       ├── controller/
│   │   │   │       ├── dto/
│   │   │   │       ├── entity/
│   │   │   │       ├── enums/
│   │   │   │       ├── exception/
│   │   │   │       ├── mapper/
│   │   │   │       ├── repository/
│   │   │   │       ├── security/
│   │   │   │       ├── service/
│   │   │   │       └── utils/
│   │   │   └── resources/
│   │   └── test/
│   ├── Dockerfile
│   └── pom.xml
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   └── utils/
│   ├── public/
│   └── package.json
│
├── screenshots/
├── qa/
├── README.md
└── .gitignore
```

---

## 💻 Run Locally

### Prerequisites

- Java 21 or later
- Maven
- Node.js and npm
- MySQL

### 1. Clone Repository

```bash
git clone https://github.com/kadambalaji279-cmyk/RestroFlow.git

cd RestroFlow
```

### 2. Configure Database

Create a MySQL database and configure the database connection in the backend environment or application configuration.

Do not commit database passwords or other secrets to GitHub.

### 3. Start Backend

```bash
cd backend

mvn spring-boot:run
```

Backend runs on:

```text
http://localhost:8080
```

### 4. Start Frontend

Open another terminal:

```bash
cd frontend

npm install

npm run dev
```

Frontend runs on:

```text
http://localhost:5173
```

---

## 🧪 Testing & Quality Assurance

The project includes backend unit tests and browser-based end-to-end testing.

Reported development test results:

| Test Suite | Result |
|---|---|
| Backend JUnit Tests | 14 passed |
| POS End-to-End Tests | 66 assertions passed |
| Admin End-to-End Tests | 95 assertions passed |
| Staff & Mobile Tests | 47 assertions passed |
| Route Smoke Tests | Passed |
| Frontend Production Build | Passed |

---

## ☁️ Deployment

RestroFlow is publicly deployed using the following services:

### Frontend – Vercel

The React frontend is deployed on Vercel.

Live URL:

https://restroflow-rho.vercel.app

### Backend – Render

The Spring Boot REST API is deployed on Render.

Backend URL:

https://restroflow-brlw.onrender.com

### Database – Railway

MySQL is hosted on Railway and connected to the deployed backend.

### Source Code – GitHub

The complete project source code is maintained in the public GitHub repository.

Repository:

https://github.com/kadambalaji279-cmyk/RestroFlow

---

## ⚠️ Known Limitations

- Payments are simulated for demonstration; no real payment gateway is integrated.
- Uploaded images are stored on local disk and require persistent storage or object storage for production use.
- Free hosting services may experience cold starts after inactivity.
- Demo credentials are provided for assessment and should be changed before production use.

---

## 🔮 Future Enhancements

- Integration with real payment gateways.
- Persistent cloud storage for uploaded images.
- Advanced restaurant analytics.
- Multi-branch restaurant support.
- Kitchen display system enhancements.
- Customer loyalty and reward programs.

---

## 👨‍💻 Project Information

**Project Name:** RestroFlow – Smart Restaurant Management & Billing System

**Project Type:** Full-Stack Web Application

**Purpose:** Restaurant operations, POS billing and management.

**Built for:** GURU AI TECHNOLOGIES Technical Assessment.

---

## 📜 License

This project is developed for educational, demonstration and technical assessment purposes.

---

**RestroFlow – Serve Faster. Bill Smarter.**
