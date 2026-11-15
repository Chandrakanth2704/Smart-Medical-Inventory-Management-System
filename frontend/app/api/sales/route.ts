
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type {
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";
import { requireRole } from "@/lib/auth";
import { pool } from "@/lib/mysql";

const saleSchema = z.object({
  customerName: z.string().trim().min(1, "Enter the customer name.").max(150),
  customerPhone: z.string().trim().max(20).optional().default(""),
  saleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMode: z.enum(["CASH", "CARD", "UPI"]),
  items: z
    .array(
      z.object({
        stockId: z.number().int().positive(),
        quantity: z.number().int().positive(),
        discount: z.number().min(0),
      })
    )
    .min(1, "Add at least one medicine."),
});

interface StockRow extends RowDataPacket {
  StockID: number;
  MedicineID: number;
  MedicineName: string;
  BatchNo: string;
  ExpiryDate: string;
  Quantity: number;
  SellingPrice: number;
  Status: string;
}

interface SaleRow extends RowDataPacket {
  SaleID: number;
  invoice: string;
  customer: string;
  customerPhone: string | null;
  date: string;
  items: number;
  quantity: number;
  amount: number;
  paymentMode: string;
}

interface CustomerLookupRow extends RowDataPacket {
  CustomerID: number;
  CustomerName: string;
  Phone: string;
}

function getInvoiceNumber(id: number) {
  return `SAL-${new Date().getFullYear()}-${String(id).padStart(3, "0")}`;
}

function normalizePhone(phone: string) {
  return phone.replace(/[\s()-]/g, "");
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireRole(["ADMIN"]);

    if (!session) {
      return NextResponse.json(
        { message: "You are not authorized to access sales." },
        { status: 403 }
      );
    }

    // Customer lookup by phone number.
    const phone = request.nextUrl.searchParams.get("phone");

    if (phone !== null) {
      const normalizedPhone = normalizePhone(phone);

      if (!normalizedPhone || normalizedPhone.length > 20) {
        return NextResponse.json(
          { message: "Enter a valid customer phone number." },
          { status: 400 }
        );
      }

      const [customerRows] = await pool.execute<CustomerLookupRow[]>(
        `SELECT CustomerID, CustomerName, Phone
         FROM customers
         WHERE Phone = ?
           AND Type = 'REGULAR'
           AND Status = 'ACTIVE'
         LIMIT 1`,
        [normalizedPhone]
      );

      const customer = customerRows[0];

      return NextResponse.json({
        found: Boolean(customer),
        customer: customer
          ? {
              name: customer.CustomerName,
              phone: customer.Phone,
            }
          : null,
      });
    }

    // Existing sales register.
    const [sales] = await pool.execute<SaleRow[]>(
      `SELECT
         s.SaleID,
         CONCAT(
           'SAL-',
           YEAR(s.SaleDate),
           '-',
           LPAD(s.SaleID, 3, '0')
         ) AS invoice,
         COALESCE(s.CustomerName, c.CustomerName, 'Walk-in Customer') AS customer,
         COALESCE(s.CustomerPhone, c.Phone) AS customerPhone,
         DATE_FORMAT(s.SaleDate, '%Y-%m-%d') AS date,
         COUNT(si.SaleItemID) AS items,
         COALESCE(SUM(si.Quantity), 0) AS quantity,
         COALESCE(SUM(si.TotalPrice), 0) AS amount,
         s.PaymentMode AS paymentMode
       FROM sales s
       LEFT JOIN customers c
         ON c.CustomerID = s.CustomerID
       LEFT JOIN sales_items si
         ON si.SaleID = s.SaleID
       GROUP BY
         s.SaleID,
         s.SaleDate,
         s.CustomerName,
         s.CustomerPhone,
         c.CustomerName,
         c.Phone,
         s.PaymentMode
       ORDER BY s.SaleDate DESC, s.SaleID DESC`
    );

    // Available stock.
    const [stock] = await pool.execute<RowDataPacket[]>(
      `SELECT
         CAST(st.StockID AS CHAR) AS stockId,
         CAST(m.MedicineID AS CHAR) AS medicineId,
         m.MedicineName AS name,
         m.Strength AS strength,
         st.BatchNo AS batch,
         DATE_FORMAT(st.ExpiryDate, '%Y-%m-%d') AS expiryDate,
         st.Quantity AS stock,
         m.SellingPrice AS price
       FROM stock st
       INNER JOIN medicines m
         ON m.MedicineID = st.MedicineID
       WHERE
         st.Quantity > 0
         AND st.ExpiryDate >= CURDATE()
         AND m.Status = 'ACTIVE'
       ORDER BY st.ExpiryDate ASC, m.MedicineName ASC`
    );

    const formattedSales = sales.map((sale) => ({
      id: Number(sale.SaleID),
      invoice: sale.invoice,
      customer: sale.customer,
      customerPhone: sale.customerPhone,
      date: sale.date,
      items: Number(sale.items),
      quantity: Number(sale.quantity),
      amount: Number(sale.amount),
      paymentMode: sale.paymentMode,
    }));

    return NextResponse.json({
      sales: formattedSales,
      stock,
    });
  } catch (error) {
    console.error("GET sales error:", error);

    return NextResponse.json(
      { message: "Unable to load sales records." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let connection: PoolConnection | undefined;
  let transactionStarted = false;

  try {
    const session = await requireRole(["ADMIN"]);

    if (!session) {
      return NextResponse.json(
        { message: "You are not authorized to create sales." },
        { status: 403 }
      );
    }

    const body: unknown = await request.json();
    const validation = saleSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message:
            validation.error.issues[0]?.message ||
            "Invalid sale details.",
        },
        { status: 400 }
      );
    }

    const sale = validation.data;
    const normalizedPhone = normalizePhone(sale.customerPhone);

    if (normalizedPhone.length > 20) {
      return NextResponse.json(
        { message: "Enter a valid customer phone number." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();

    await connection.beginTransaction();
    transactionStarted = true;

    // Validate sale date.
    const [dateRows] = await connection.execute<RowDataPacket[]>(
      `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS currentDate`
    );

    if (sale.saleDate > dateRows[0].currentDate) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        { message: "Sale date cannot be in the future." },
        { status: 400 }
      );
    }

    // Find an existing customer or create a new customer.
    let customerId: number | null = null;
    let customerName = sale.customerName;

    if (normalizedPhone) {
      const [customerRows] = await connection.execute<CustomerLookupRow[]>(
        `SELECT CustomerID, CustomerName, Phone
         FROM customers
         WHERE Phone = ?
           AND Type = 'REGULAR'
           AND Status = 'ACTIVE'
         LIMIT 1
         FOR UPDATE`,
        [normalizedPhone]
      );

      const existingCustomer = customerRows[0];

      if (existingCustomer) {
        // Reuse the existing customer.
        customerId = Number(existingCustomer.CustomerID);
        customerName = existingCustomer.CustomerName;
      } else {
        // Save the new customer permanently.
        const [customerResult] =
          await connection.execute<ResultSetHeader>(
            `INSERT INTO customers
              (CustomerName, Phone, Type, Status)
             VALUES (?, ?, 'REGULAR', 'ACTIVE')`,
            [sale.customerName, normalizedPhone]
          );

        customerId = customerResult.insertId;
      }
    }

    // Combine duplicate stock entries.
    const itemMap = new Map<
      number,
      { quantity: number; discount: number }
    >();

    for (const item of sale.items) {
      const existing = itemMap.get(item.stockId);

      if (existing) {
        existing.quantity += item.quantity;
        existing.discount += item.discount;
      } else {
        itemMap.set(item.stockId, {
          quantity: item.quantity,
          discount: item.discount,
        });
      }
    }

    const stockIds = Array.from(itemMap.keys());
    const placeholders = stockIds.map(() => "?").join(", ");

    // Lock selected stock rows.
    const [stockRows] = await connection.execute<StockRow[]>(
      `SELECT
         st.StockID,
         st.MedicineID,
         m.MedicineName,
         st.BatchNo,
         st.ExpiryDate,
         st.Quantity,
         m.SellingPrice,
         m.Status
       FROM stock st
       INNER JOIN medicines m
         ON m.MedicineID = st.MedicineID
       WHERE st.StockID IN (${placeholders})
       FOR UPDATE`,
      stockIds
    );

    if (stockRows.length !== stockIds.length) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        { message: "One or more selected stock batches do not exist." },
        { status: 400 }
      );
    }

    const stockById = new Map(
      stockRows.map((row) => [Number(row.StockID), row])
    );

    // Validate stock, expiry and discount.
    for (const [stockId, item] of itemMap) {
      const stockItem = stockById.get(stockId);

      if (!stockItem || stockItem.Status !== "ACTIVE") {
        await connection.rollback();
        transactionStarted = false;

        return NextResponse.json(
          { message: "A selected medicine is no longer available." },
          { status: 400 }
        );
      }

      const expiryDate = String(stockItem.ExpiryDate).slice(0, 10);

      if (expiryDate < sale.saleDate) {
        await connection.rollback();
        transactionStarted = false;

        return NextResponse.json(
          {
            message: `${stockItem.MedicineName} batch ${stockItem.BatchNo} is expired for the selected sale date.`,
          },
          { status: 400 }
        );
      }

      if (Number(stockItem.Quantity) < item.quantity) {
        await connection.rollback();
        transactionStarted = false;

        return NextResponse.json(
          {
            message: `Insufficient stock for ${stockItem.MedicineName}. Available: ${stockItem.Quantity}.`,
          },
          { status: 400 }
        );
      }

      const itemValue =
        Number(stockItem.SellingPrice) * item.quantity;

      if (
        !Number.isFinite(item.discount) ||
        item.discount > itemValue
      ) {
        await connection.rollback();
        transactionStarted = false;

        return NextResponse.json(
          {
            message: `Invalid discount for ${stockItem.MedicineName}.`,
          },
          { status: 400 }
        );
      }
    }

    // Create sale linked to the customer.
    const [saleResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO sales
        (CustomerID, CustomerName, CustomerPhone, UserID, SaleDate, PaymentMode)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        customerId,
        customerName,
        normalizedPhone || null,
        session.userId,
        `${sale.saleDate} 12:00:00`,
        sale.paymentMode,
      ]
    );

    const saleId = saleResult.insertId;

    // Insert sale items and update stock.
    for (const [stockId, item] of itemMap) {
      const stockItem = stockById.get(stockId)!;

      await connection.execute<ResultSetHeader>(
        `INSERT INTO sales_items
          (SaleID, StockID, Quantity, SaleRate, Discount)
         VALUES (?, ?, ?, ?, ?)`,
        [
          saleId,
          stockId,
          item.quantity,
          stockItem.SellingPrice,
          item.discount,
        ]
      );

      const [updateResult] =
        await connection.execute<ResultSetHeader>(
          `UPDATE stock
           SET Quantity = Quantity - ?
           WHERE StockID = ?
             AND Quantity >= ?`,
          [item.quantity, stockId, item.quantity]
        );

      if (updateResult.affectedRows !== 1) {
        throw new Error(
          `Stock update failed for batch ${stockItem.BatchNo}.`
        );
      }
    }

    // Commit customer, sale and stock changes together.
    await connection.commit();
    transactionStarted = false;

    return NextResponse.json(
      {
        message: "Sale completed successfully.",
        sale: {
          id: saleId,
          invoice: getInvoiceNumber(saleId),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Sale rollback error:", rollbackError);
      }
    }

    console.error("POST sales error:", error);

    return NextResponse.json(
      { message: "Unable to complete the sale. Please try again." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}