package com.restroflow.service;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfWriter;
import com.restroflow.entity.Invoice;
import com.restroflow.entity.OrderItem;
import com.restroflow.entity.Payment;
import com.restroflow.entity.RestaurantSettings;
import com.restroflow.enums.InvoiceStatus;
import com.restroflow.exception.ApiException;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
public class PdfService {

    private static final Color NAVY = new Color(15, 23, 42);
    private static final Color INDIGO = new Color(79, 70, 229);
    private static final Color EMERALD = new Color(5, 150, 105);
    private static final Color AMBER = new Color(217, 119, 6);
    private static final Color RED = new Color(220, 38, 38);
    private static final Color SLATE = new Color(71, 85, 105);
    private static final Color MUTED = new Color(100, 116, 139);
    private static final Color BORDER = new Color(226, 232, 240);
    private static final Color SOFT = new Color(248, 250, 252);
    private static final Color HEADER_SOFT = new Color(238, 242, 255);
    private static final Color WHITE = Color.WHITE;

    private static final DateTimeFormatter DATE_TIME =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH);

    private static final String[] ONES = {
            "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
            "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"
    };
    private static final String[] TENS = {
            "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
    };

    private final BaseFont regularFont;
    private final BaseFont boldFont;
    private final boolean unicodeFont;

    public PdfService() {
        BaseFont regular = null;
        BaseFont bold = null;
        try {
            byte[] regularBytes = readFont("fonts/NotoSans-Regular.ttf");
            byte[] boldBytes = readFont("fonts/NotoSans-Bold.ttf");
            regular = BaseFont.createFont("NotoSans-Regular.ttf", BaseFont.IDENTITY_H, BaseFont.EMBEDDED,
                    true, regularBytes, null);
            bold = BaseFont.createFont("NotoSans-Bold.ttf", BaseFont.IDENTITY_H, BaseFont.EMBEDDED,
                    true, boldBytes, null);
        } catch (Exception ex) {
            regular = null;
            bold = null;
        }
        if (regular == null || bold == null) {
            try {
                regular = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.WINANSI, BaseFont.NOT_EMBEDDED);
                bold = BaseFont.createFont(BaseFont.HELVETICA_BOLD, BaseFont.WINANSI, BaseFont.NOT_EMBEDDED);
                this.unicodeFont = false;
            } catch (Exception ex) {
                throw new IllegalStateException("Unable to initialise PDF fonts", ex);
            }
        } else {
            this.unicodeFont = true;
        }
        this.regularFont = regular;
        this.boldFont = bold;
    }

    public byte[] render(Invoice invoice, Payment payment, RestaurantSettings settings) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Document document = new Document(PageSize.A4);
            PdfWriter writer = PdfWriter.getInstance(document, out);
            document.open();
            PdfContentByte cb = writer.getDirectContent();
            float width = PageSize.A4.getWidth();
            float height = PageSize.A4.getHeight();
            float margin = 40f;
            float contentRight = width - margin;

            drawHeaderBand(cb, width, height, margin, invoice, settings);

            float y = height - 138f;
            text(cb, settings.getAddress() == null ? "" : truncate(settings.getAddress(), 110),
                    font(8.5f, SLATE, false), margin, y, Element.ALIGN_LEFT);
            if (settings.getPhone() != null || settings.getEmail() != null) {
                String contact = joinNonBlank("  •  ", settings.getPhone(), settings.getEmail(), settings.getWebsite());
                text(cb, truncate(contact, 110), font(8.5f, MUTED, false), contentRight, y, Element.ALIGN_RIGHT);
            }

            // Bill-to block
            float infoTop = height - 172f;
            text(cb, "BILL TO", font(8f, INDIGO, true), margin, infoTop, Element.ALIGN_LEFT);
            text(cb, truncate(invoice.getCustomerName(), 42), font(12f, NAVY, true), margin, infoTop - 19f,
                    Element.ALIGN_LEFT);
            float customerLine = infoTop - 34f;
            if (invoice.getOrder().getCustomer() != null) {
                String phone = invoice.getOrder().getCustomer().getPhone();
                String email = invoice.getOrder().getCustomer().getEmail();
                if (phone != null) {
                    text(cb, "Phone: " + phone, font(8.5f, SLATE, false), margin, customerLine, Element.ALIGN_LEFT);
                    customerLine -= 13f;
                }
                if (email != null) {
                    text(cb, truncate(email, 48), font(8.5f, SLATE, false), margin, customerLine, Element.ALIGN_LEFT);
                    customerLine -= 13f;
                }
            }

            // Invoice meta block (right column)
            float labelX = contentRight - 185f;
            float metaY = infoTop;
            metaY = metaRow(cb, "Invoice No.", invoice.getInvoiceNumber(), labelX, contentRight, metaY);
            metaY = metaRow(cb, "Order No.", invoice.getOrder().getOrderNumber(), labelX, contentRight, metaY);
            metaY = metaRow(cb, "Table", invoice.getTableNumber(), labelX, contentRight, metaY);
            metaY = metaRow(cb, "Issued On", formatDateTime(invoice.getIssuedAt()), labelX, contentRight, metaY);
            // status chip
            String statusText = invoice.getStatus().name();
            Color statusColor = invoice.getStatus() == InvoiceStatus.PAID ? EMERALD
                    : invoice.getStatus() == InvoiceStatus.CANCELLED ? RED : AMBER;
            text(cb, "Status", font(8.5f, MUTED, false), labelX, metaY, Element.ALIGN_LEFT);
            text(cb, statusText, font(9f, statusColor, true), contentRight, metaY, Element.ALIGN_RIGHT);

            // Items table
            float dividerY = Math.min(customerLine - 4f, metaY - 14f);
            cb.setColorStroke(BORDER);
            cb.setLineWidth(0.7f);
            cb.moveTo(margin, dividerY);
            cb.lineTo(contentRight, dividerY);
            cb.stroke();

            float tableHeaderTop = dividerY - 18f;
            drawTableHeader(cb, margin, contentRight, tableHeaderTop);
            float rowTop = tableHeaderTop - 26f;

            for (OrderItem item : invoice.getOrder().getItems()) {
                boolean hasNote = item.getSpecialInstructions() != null && !item.getSpecialInstructions().isBlank();
                float rowHeight = hasNote ? 34f : 24f;
                if (rowTop - rowHeight < 250f) {
                    drawContinuationHeader(cb, width, height, margin, contentRight, settings, invoice);
                    tableHeaderTop = height - 92f;
                    drawTableHeader(cb, margin, contentRight, tableHeaderTop);
                    rowTop = tableHeaderTop - 26f;
                }
                float baseline = rowTop - 15f;
                cb.setColorFill(item.isVegetarian() ? EMERALD : RED);
                cb.rectangle(margin + 12f, baseline + 0.5f, 6f, 6f);
                cb.fill();
                text(cb, truncate(item.getItemName(), 46), font(9.5f, NAVY, true), margin + 24f, baseline,
                        Element.ALIGN_LEFT);
                if (hasNote) {
                    text(cb, truncate("Note: " + item.getSpecialInstructions(), 64), font(7.8f, MUTED, false),
                            margin + 24f, baseline - 12f, Element.ALIGN_LEFT);
                }
                text(cb, String.valueOf(item.getQuantity()), font(9.5f, NAVY, false), margin + 352f, baseline,
                        Element.ALIGN_RIGHT);
                text(cb, money(item.getUnitPrice()), font(9.5f, SLATE, false), margin + 438f, baseline,
                        Element.ALIGN_RIGHT);
                text(cb, money(item.getLineTotal()), font(9.5f, NAVY, true), contentRight - 12f, baseline,
                        Element.ALIGN_RIGHT);

                cb.setColorStroke(BORDER);
                cb.setLineWidth(0.5f);
                cb.moveTo(margin, rowTop - rowHeight + 3f);
                cb.lineTo(contentRight, rowTop - rowHeight + 3f);
                cb.stroke();
                rowTop -= rowHeight;
            }

            // Totals (right)
            float totalsRight = contentRight;
            float totalsWidth = 214f;
            float totalsLeft = totalsRight - totalsWidth;
            float totalsTop = rowTop - 10f;
            float ty = totalsTop - 6f;

            ty = totalRow(cb, "Subtotal", money(invoice.getSubtotal()), totalsLeft, totalsRight, ty, false);
            if (invoice.getDiscountAmount() != null && invoice.getDiscountAmount().compareTo(BigDecimal.ZERO) > 0) {
                ty = totalRow(cb, "Discount", "- " + money(invoice.getDiscountAmount()), totalsLeft, totalsRight,
                        ty, false);
            }
            BigDecimal taxable = invoice.getSubtotal().subtract(invoice.getDiscountAmount());
            ty = totalRow(cb, "Taxable Amount", money(taxable), totalsLeft, totalsRight, ty, false);
            ty = totalRow(cb, "GST (" + plain(invoice.getTaxRate()) + "%)", money(invoice.getTaxAmount()),
                    totalsLeft, totalsRight, ty, false);

            float grandTop = ty - 6f;
            cb.setColorFill(NAVY);
            cb.roundRectangle(totalsLeft, grandTop - 30f, totalsWidth, 30f, 6f);
            cb.fill();
            text(cb, "Grand Total", font(10.5f, WHITE, true), totalsLeft + 12f, grandTop - 19f, Element.ALIGN_LEFT);
            text(cb, money(invoice.getTotalAmount()), font(12.5f, WHITE, true), totalsRight - 12f, grandTop - 20f,
                    Element.ALIGN_RIGHT);

            // Amount in words (left of totals)
            String words = "Rupees " + numberToWords(invoice.getTotalAmount().setScale(2, RoundingMode.HALF_UP)
                    .longValue()) + " Only";
            text(cb, "AMOUNT IN WORDS", font(8f, INDIGO, true), margin, totalsTop - 6f, Element.ALIGN_LEFT);
            float wordY = totalsTop - 21f;
            for (String line : wrapText(words, 52)) {
                text(cb, line, font(8.8f, NAVY, false), margin, wordY, Element.ALIGN_LEFT);
                wordY -= 12f;
            }

            // Payment details
            float paymentTop = Math.min(grandTop - 52f, wordY - 22f);
            if (paymentTop < 120f) {
                drawContinuationHeader(cb, width, height, margin, contentRight, settings, invoice);
                paymentTop = height - 90f;
            }
            text(cb, "PAYMENT DETAILS", font(8f, INDIGO, true), margin, paymentTop, Element.ALIGN_LEFT);
            float py = paymentTop - 17f;
            if (payment != null) {
                py = detailPair(cb, "Payment Status", "PAID", margin, py, EMERALD, true);
                py = detailPair(cb, "Payment Method", methodLabel(payment.getMethod().name()), margin, py, NAVY, false);
                py = detailPair(cb, "Reference", payment.getReference() == null ? "-" : payment.getReference(),
                        margin, py, NAVY, false);
                py = detailPair(cb, "Paid On", formatDateTime(payment.getPaidAt()), margin, py, NAVY, false);
            } else if (invoice.getStatus() == InvoiceStatus.CANCELLED) {
                detailPair(cb, "Payment Status", "CANCELLED", margin, py, RED, true);
            } else {
                py = detailPair(cb, "Payment Status", "PENDING", margin, py, AMBER, true);
                detailPair(cb, "Note", "Payment is due. Please settle this invoice at the counter.", margin, py,
                        SLATE, false);
            }

            // Footer
            float footerLine = 54f;
            cb.setColorStroke(BORDER);
            cb.setLineWidth(0.7f);
            cb.moveTo(margin, footerLine);
            cb.lineTo(contentRight, footerLine);
            cb.stroke();
            text(cb, settings.getFooterNote() == null ? "Thank you for dining with us!"
                            : truncate(settings.getFooterNote(), 110),
                    font(8.5f, SLATE, false), width / 2f, 40f, Element.ALIGN_CENTER);
            text(cb, "This is a computer-generated invoice  •  Powered by RestroFlow",
                    font(7.5f, MUTED, false), width / 2f, 27f, Element.ALIGN_CENTER);

            document.close();
            return out.toByteArray();
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not generate the invoice PDF");
        }
    }

    private void drawHeaderBand(PdfContentByte cb, float width, float height, float margin, Invoice invoice,
                                RestaurantSettings settings) {
        cb.setColorFill(NAVY);
        cb.rectangle(0, height - 112f, width, 112f);
        cb.fill();
        cb.setColorFill(INDIGO);
        cb.rectangle(0, height - 116f, width, 4f);
        cb.fill();

        float logoX = margin;
        float logoY = height - 82f;
        cb.setColorFill(new Color(55, 48, 163));
        cb.roundRectangle(logoX, logoY, 44f, 44f, 10f);
        cb.fill();
        text(cb, initials(settings.getRestaurantName()), font(17f, WHITE, true), logoX + 22f, logoY + 15f,
                Element.ALIGN_CENTER);

        float nameX = logoX + 58f;
        text(cb, truncate(settings.getRestaurantName(), 40), font(17f, WHITE, true), nameX, height - 55f,
                Element.ALIGN_LEFT);
        String contact = joinNonBlank("  •  ", settings.getPhone(), settings.getEmail());
        text(cb, truncate(contact, 64), font(8.5f, new Color(203, 213, 225), false), nameX, height - 72f,
                Element.ALIGN_LEFT);
        if (settings.getGstNumber() != null && !settings.getGstNumber().isBlank()) {
            text(cb, "GSTIN: " + settings.getGstNumber(), font(8.5f, new Color(203, 213, 225), false),
                    nameX, height - 86f, Element.ALIGN_LEFT);
        }

        float rightX = width - margin;
        text(cb, "TAX INVOICE", font(15f, WHITE, true), rightX, height - 55f, Element.ALIGN_RIGHT);
        text(cb, invoice.getInvoiceNumber(), font(10f, new Color(199, 210, 254), true), rightX, height - 73f,
                Element.ALIGN_RIGHT);
        text(cb, "Original for Recipient", font(8f, new Color(148, 163, 184), false), rightX, height - 87f,
                Element.ALIGN_RIGHT);
    }

    private void drawContinuationHeader(PdfContentByte cb, float width, float height, float margin,
                                        float contentRight, RestaurantSettings settings, Invoice invoice) {
        cb.setColorFill(NAVY);
        cb.rectangle(0, height - 50f, width, 50f);
        cb.fill();
        cb.setColorFill(INDIGO);
        cb.rectangle(0, height - 53f, width, 3f);
        cb.fill();
        text(cb, truncate(settings.getRestaurantName(), 40), font(11f, WHITE, true), margin, height - 31f,
                Element.ALIGN_LEFT);
        text(cb, "Tax Invoice " + invoice.getInvoiceNumber() + " (continued)", font(9f,
                new Color(203, 213, 225), false), contentRight, height - 31f, Element.ALIGN_RIGHT);
    }

    private void drawTableHeader(PdfContentByte cb, float margin, float contentRight, float top) {
        cb.setColorFill(HEADER_SOFT);
        cb.roundRectangle(margin, top - 24f, contentRight - margin, 24f, 4f);
        cb.fill();
        float baseline = top - 16f;
        text(cb, "ITEM", font(8f, SLATE, true), margin + 12f, baseline, Element.ALIGN_LEFT);
        text(cb, "QTY", font(8f, SLATE, true), margin + 352f, baseline, Element.ALIGN_RIGHT);
        text(cb, "RATE", font(8f, SLATE, true), margin + 438f, baseline, Element.ALIGN_RIGHT);
        text(cb, "AMOUNT", font(8f, SLATE, true), contentRight - 12f, baseline, Element.ALIGN_RIGHT);
    }

    private float metaRow(PdfContentByte cb, String label, String value, float labelX, float rightX, float y) {
        text(cb, label, font(8.5f, MUTED, false), labelX, y, Element.ALIGN_LEFT);
        text(cb, truncate(value == null ? "-" : value, 34), font(9f, NAVY, true), rightX, y, Element.ALIGN_RIGHT);
        return y - 16f;
    }

    private float totalRow(PdfContentByte cb, String label, String value, float leftX, float rightX, float y,
                           boolean bold) {
        text(cb, label, font(9.5f, bold ? NAVY : SLATE, bold), leftX + 12f, y - 12f, Element.ALIGN_LEFT);
        text(cb, value, font(9.5f, NAVY, bold), rightX - 12f, y - 12f, Element.ALIGN_RIGHT);
        return y - 18f;
    }

    private float detailPair(PdfContentByte cb, String label, String value, float x, float y, Color color,
                             boolean boldValue) {
        text(cb, label + ":", font(8.8f, MUTED, false), x, y, Element.ALIGN_LEFT);
        text(cb, truncate(value, 70), font(8.8f, color, boldValue), x + 92f, y, Element.ALIGN_LEFT);
        return y - 15f;
    }

    private void text(PdfContentByte cb, String value, Font font, float x, float y, int alignment) {
        ColumnText.showTextAligned(cb, alignment, new Phrase(value == null ? "" : value, font), x, y, 0);
    }

    private Font font(float size, Color color, boolean bold) {
        return new Font(bold ? boldFont : regularFont, size, Font.NORMAL, color);
    }

    private String money(BigDecimal value) {
        DecimalFormatSymbols symbols = DecimalFormatSymbols.getInstance(Locale.ENGLISH);
        DecimalFormat format = new DecimalFormat("#,##,##0.00", symbols);
        BigDecimal safe = value == null ? BigDecimal.ZERO : value;
        return (unicodeFont ? "₹" : "Rs. ") + format.format(safe);
    }

    private String plain(BigDecimal value) {
        if (value == null) {
            return "0";
        }
        return value.stripTrailingZeros().scale() <= 0
                ? value.stripTrailingZeros().toPlainString()
                : value.stripTrailingZeros().toPlainString();
    }

    private String formatDateTime(LocalDateTime value) {
        return value == null ? "-" : value.format(DATE_TIME);
    }

    private String methodLabel(String method) {
        return switch (method) {
            case "CASH" -> "Cash";
            case "UPI" -> "UPI";
            case "CREDIT_CARD" -> "Credit Card";
            case "DEBIT_CARD" -> "Debit Card";
            default -> method;
        };
    }

    private String initials(String name) {
        if (name == null || name.isBlank()) {
            return "R";
        }
        return Arrays.stream(name.trim().split("\\s+"))
                .filter(word -> !word.isBlank())
                .limit(2)
                .map(word -> word.substring(0, 1).toUpperCase(Locale.ROOT))
                .collect(Collectors.joining());
    }

    private String joinNonBlank(String separator, String... values) {
        return Arrays.stream(values)
                .filter(v -> v != null && !v.isBlank())
                .collect(Collectors.joining(separator));
    }

    private String truncate(String value, int max) {
        if (value == null) {
            return "";
        }
        return value.length() <= max ? value : value.substring(0, max - 1) + "…";
    }

    private java.util.List<String> wrapText(String value, int maxChars) {
        java.util.List<String> lines = new java.util.ArrayList<>();
        String remaining = value;
        while (remaining.length() > maxChars) {
            int breakAt = remaining.lastIndexOf(' ', maxChars);
            if (breakAt <= 0) {
                breakAt = maxChars;
            }
            lines.add(remaining.substring(0, breakAt));
            remaining = remaining.substring(breakAt).trim();
        }
        if (!remaining.isEmpty()) {
            lines.add(remaining);
        }
        return lines;
    }

    private String numberToWords(long number) {
        if (number == 0) {
            return "Zero";
        }
        StringBuilder words = new StringBuilder();
        long crore = number / 10_000_000L;
        number %= 10_000_000L;
        long lakh = number / 100_000L;
        number %= 100_000L;
        long thousand = number / 1_000L;
        number %= 1_000L;
        long hundred = number / 100L;
        number %= 100L;

        if (crore > 0) {
            words.append(crore >= 100 ? numberToWords(crore) : twoDigits((int) crore)).append(" Crore ");
        }
        if (lakh > 0) {
            words.append(twoDigits((int) lakh)).append(" Lakh ");
        }
        if (thousand > 0) {
            words.append(twoDigits((int) thousand)).append(" Thousand ");
        }
        if (hundred > 0) {
            words.append(ONES[(int) hundred]).append(" Hundred ");
        }
        if (number > 0) {
            words.append(twoDigits((int) number));
        }
        return words.toString().trim().replaceAll("\\s+", " ");
    }

    private String twoDigits(int number) {
        if (number < 20) {
            return ONES[number];
        }
        int tens = number / 10;
        int ones = number % 10;
        return TENS[tens] + (ones > 0 ? " " + ONES[ones] : "");
    }

    private byte[] readFont(String path) throws Exception {
        try (InputStream input = new ClassPathResource(path).getInputStream()) {
            return input.readAllBytes();
        }
    }
}
