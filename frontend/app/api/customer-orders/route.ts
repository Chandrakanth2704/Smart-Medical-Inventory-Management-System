
import { NextRequest, NextResponse } from "next/server";
import {
  RowDataPacket,
  ResultSetHeader,
} from "mysql2/promise";
import { pool } from "@/lib/mysql";
import { requireRole } from "@/lib/auth";

const ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PROCESSING",
  "READY",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
] as const;

type OrderStatus = (typeof ORDER_STATUSES)[number];

const FINAL_STATUSES: OrderStatus[] = [
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
];

interface OrderRow extends RowDataPacket {
  orderId: number;
  customerId: number;
  customerName: string;
  email: string;
  phone: string | null;
  orderDate: Date | string;
  orderStatus: OrderStatus;
  paymentStatus: string;
  paymentMode: string | null;
  deliveryAddress: string | null;
  customerNotes: string | null;
  pharmacistNotes: string | null;
  totalAmount: number;
}

interface LockedOrderRow extends RowDataPacket {
  OrderID: number;
  CustomerID: number;
  OrderStatus: OrderStatus;
  PaymentMode: string | null;
}

interface ExistingSaleRow extends RowDataPacket {
  SaleID: number;
}

interface OrderItemAllocationRow extends RowDataPacket {
  OrderItemID: number;
  MedicineID: number;
  Quantity: number;
  UnitPrice: number | string;
  Discount: number | string;
  StockID: number;
  AllocatedQuantity: number;
  StockMedicineID: number;
}

export async function GET() {
  try {
    const session = await requireRole(["ADMIN"]);

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized. Admin access required." },
        { status: 401 }
      );
    }

    const [orders] = await pool.execute<OrderRow[]>(`
      SELECT
        co.OrderID AS orderId,
        co.CustomerID AS customerId,
        c.CustomerName AS customerName,
        c.Email AS email,
        c.Phone AS phone,
        co.OrderDate AS orderDate,
        co.OrderStatus AS orderStatus,
        co.PaymentStatus AS paymentStatus,
        co.PaymentMode AS paymentMode,
        co.DeliveryAddress AS deliveryAddress,
        co.CustomerNotes AS customerNotes,
        co.PharmacistNotes AS pharmacistNotes,
        COALESCE(t.TotalAmount, 0) AS totalAmount
      FROM customer_orders co
      INNER JOIN customers c
        ON co.CustomerID = c.CustomerID
      LEFT JOIN v_customer_order_totals t
        ON co.OrderID = t.OrderID
      ORDER BY co.OrderDate DESC
    `);

    return NextResponse.json({ orders });
  } catch (error) {
    console.error("GET customer orders error:", error);

    return NextResponse.json(
      { message: "Failed to fetch customer orders." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await requireRole(["ADMIN"]);

  if (!session) {
    return NextResponse.json(
      { message: "Unauthorized. Admin access required." },
      { status: 401 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body." },
      { status: 400 }
    );
  }

  const requestBody = body as {
    orderId?: unknown;
    status?: unknown;
  };

  const orderId = Number(requestBody.orderId);
  const status = requestBody.status;

  if (!Number.isSafeInteger(orderId) || orderId <= 0) {
    return NextResponse.json(
      { message: "A valid order ID is required." },
      { status: 400 }
    );
  }

  if (
    typeof status !== "string" ||
    !ORDER_STATUSES.includes(status as OrderStatus)
  ) {
    return NextResponse.json(
      { message: "Invalid order status." },
      { status: 400 }
    );
  }

  const requestedStatus = status as OrderStatus;
  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    // 1. Lock the order so concurrent status updates
    // cannot create duplicate sales.

    const [orderRows] =
      await connection.execute<LockedOrderRow[]>(
        `SELECT
           OrderID,
           CustomerID,
           OrderStatus,
           PaymentMode
         FROM customer_orders
         WHERE OrderID = ?
         FOR UPDATE`,
        [orderId]
      );

    const order = orderRows[0];

    if (!order) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        { message: "Order not found." },
        { status: 404 }
      );
    }

    // 2. Do not allow changes after a final status.

    if (FINAL_STATUSES.includes(order.OrderStatus)) {
      if (order.OrderStatus === requestedStatus) {
        // An already completed order must have its sale record.

        if (requestedStatus === "COMPLETED") {
          const [existingSales] =
            await connection.execute<ExistingSaleRow[]>(
              `SELECT SaleID
               FROM sales
               WHERE OrderID = ?
               LIMIT 1`,
              [orderId]
            );

          if (existingSales.length === 0) {
            throw new Error(
              "This order is marked COMPLETED but its sales record is missing. Please contact the system administrator."
            );
          }
        }

        await connection.commit();
        transactionStarted = false;

        return NextResponse.json({
          message: "Order already has the requested status.",
          orderId,
          status: requestedStatus,
        });
      }

      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        {
          message: `This order is already ${order.OrderStatus} and its status cannot be changed.`,
        },
        { status: 409 }
      );
    }

    // 3. For non-completion statuses, update the order only.

    if (requestedStatus !== "COMPLETED") {
      await connection.execute<ResultSetHeader>(
        `UPDATE customer_orders
         SET
           OrderStatus = ?,
           UpdatedAt = CURRENT_TIMESTAMP
         WHERE OrderID = ?`,
        [requestedStatus, orderId]
      );

      await connection.commit();
      transactionStarted = false;

      return NextResponse.json({
        message: "Order status updated successfully.",
        orderId,
        status: requestedStatus,
      });
    }

    // 4. A sale requires a valid payment mode.

    if (
      !order.PaymentMode ||
      !["CASH", "CARD", "UPI", "BANK"].includes(order.PaymentMode)
    ) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        {
          message:
            "A valid payment mode is required before completing this order. Update the order payment mode first.",
        },
        { status: 400 }
      );
    }

    // 5. Check that a sale has not already been created.

    const [existingSales] =
      await connection.execute<ExistingSaleRow[]>(
        `SELECT SaleID
         FROM sales
         WHERE OrderID = ?
         LIMIT 1`,
        [orderId]
      );

    if (existingSales.length > 0) {
      throw new Error(
        "A sales record already exists for this order. The order status was not changed."
      );
    }

    // 6. Retrieve every order item and its saved stock allocations.
    // Stock is not deducted here.

    const [allocationRows] =
      await connection.execute<OrderItemAllocationRow[]>(
        `SELECT
           oi.OrderItemID,
           oi.MedicineID,
           oi.Quantity,
           oi.UnitPrice,
           oi.Discount,
           a.StockID,
           a.Quantity AS AllocatedQuantity,
           st.MedicineID AS StockMedicineID

         FROM customer_order_items oi

         LEFT JOIN customer_order_stock_allocations a
           ON a.OrderItemID = oi.OrderItemID

         LEFT JOIN stock st
           ON st.StockID = a.StockID

         WHERE oi.OrderID = ?

         ORDER BY oi.OrderItemID, a.StockID`,
        [orderId]
      );

    if (allocationRows.length === 0) {
      throw new Error(
        "This order has no items or stock allocation records. It cannot be completed automatically."
      );
    }

    // 7. Validate allocation quantities for every order item.

    const itemMap = new Map<
      number,
      {
        medicineId: number;
        quantity: number;
        unitPrice: number;
        discount: number;
        allocatedQuantity: number;
        allocations: {
          stockId: number;
          quantity: number;
        }[];
      }
    >();

    for (const row of allocationRows) {
      const orderItemId = Number(row.OrderItemID);

      if (!itemMap.has(orderItemId)) {
        itemMap.set(orderItemId, {
          medicineId: Number(row.MedicineID),
          quantity: Number(row.Quantity),
          unitPrice: Number(row.UnitPrice),
          discount: Number(row.Discount),
          allocatedQuantity: 0,
          allocations: [],
        });
      }

      // LEFT JOIN produces NULL allocation values
      // when an order item has no saved allocation.

      if (row.StockID === null || row.AllocatedQuantity === null) {
        continue;
      }

      const item = itemMap.get(orderItemId)!;

      const stockId = Number(row.StockID);
      const allocatedQuantity = Number(row.AllocatedQuantity);
      const stockMedicineId = Number(row.StockMedicineID);

      if (
        !Number.isInteger(allocatedQuantity) ||
        allocatedQuantity <= 0
      ) {
        throw new Error(
          `Invalid stock allocation for order item ${orderItemId}.`
        );
      }

      if (stockMedicineId !== item.medicineId) {
        throw new Error(
          `Stock batch ${stockId} does not belong to the medicine in order item ${orderItemId}.`
        );
      }

      item.allocatedQuantity += allocatedQuantity;

      item.allocations.push({
        stockId,
        quantity: allocatedQuantity,
      });
    }

    for (const [orderItemId, item] of itemMap) {
      if (item.allocatedQuantity !== item.quantity) {
        throw new Error(
          `Stock allocation mismatch for order item ${orderItemId}. Required: ${item.quantity}, allocated: ${item.allocatedQuantity}. This order cannot be completed automatically.`
        );
      }
    }

    // 8. Create one sales record linked to this customer order.

    const [saleResult] =
      await connection.execute<ResultSetHeader>(
        `INSERT INTO sales
          (
            CustomerID,
            UserID,
            PaymentMode,
            OrderID
          )
         VALUES (?, ?, ?, ?)`,
        [
          order.CustomerID,
          session.userId,
          order.PaymentMode,
          orderId,
        ]
      );

    const saleId = saleResult.insertId;

    // 9. Create sales_items using the original batch allocations.
    // No stock quantity is changed during this step.

    for (const item of itemMap.values()) {
      for (const allocation of item.allocations) {
        await connection.execute<ResultSetHeader>(
          `INSERT INTO sales_items
            (
              SaleID,
              StockID,
              Quantity,
              SaleRate,
              Discount
            )
           VALUES (?, ?, ?, ?, ?)`,
          [
            saleId,
            allocation.stockId,
            allocation.quantity,
            item.unitPrice,
            item.discount,
          ]
        );
      }
    }

    // 10. Mark the order completed.

    await connection.execute<ResultSetHeader>(
      `UPDATE customer_orders
       SET
         OrderStatus = 'COMPLETED',
         UpdatedAt = CURRENT_TIMESTAMP
       WHERE OrderID = ?`,
      [orderId]
    );

    // 11. Commit the sale and order status together.

    await connection.commit();
    transactionStarted = false;

    return NextResponse.json({
      message: "Order completed and sales record created successfully.",
      orderId,
      saleId,
      status: "COMPLETED",
    });
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error(
          "Customer order rollback error:",
          rollbackError
        );
      }
    }

    console.error("PATCH customer order error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Failed to update order status.";

    return NextResponse.json(
      {
        message:
          process.env.NODE_ENV === "development"
            ? message
            : "Failed to update order status.",
      },
      { status: 500 }
    );
  } finally {
    connection.release();
  }
}
