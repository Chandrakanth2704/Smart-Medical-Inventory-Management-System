
import { NextRequest, NextResponse } from "next/server";
import type {
  ResultSetHeader,
  RowDataPacket,
  PoolConnection,
} from "mysql2/promise";
import { z } from "zod";

import { pool } from "@/lib/mysql";
import { requireRole } from "@/lib/auth";
import { tryLogActivity } from "@/lib/activity-logger";

const MAX_QUANTITY = 4294967295;

const adjustmentSchema = z.object({
  stockId: z
    .string()
    .regex(/^[1-9]\d*$/, "Invalid stock batch."),

  quantityChange: z
    .number()
    .int()
    .min(-MAX_QUANTITY)
    .max(MAX_QUANTITY)
    .refine(
      (value) => value !== 0,
      "Quantity change cannot be zero."
    ),

  reason: z.string().trim().min(1).max(180),

  remarks: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional(),
});

interface StockRow extends RowDataPacket {
  StockID: string;
  Quantity: number;
}

export async function POST(request: NextRequest) {
  // 1. Verify ADMIN authorization.
  const session = await requireRole(["ADMIN"]);

  if (!session) {
    return NextResponse.json(
      {
        message: "Unauthorized. Admin access is required.",
      },
      { status: 403 }
    );
  }

  // 2. Validate request body.
  const body: unknown = await request.json().catch(() => null);

  const validation = adjustmentSchema.safeParse(body);

  if (!validation.success) {
    return NextResponse.json(
      {
        message:
          validation.error.issues[0]?.message ||
          "Invalid stock adjustment.",
      },
      { status: 400 }
    );
  }

  const userId = session.userId;

  if (!/^[1-9]\d*$/.test(userId)) {
    return NextResponse.json(
      {
        message: "Invalid authenticated user.",
      },
      { status: 400 }
    );
  }

  const data = validation.data;

  let connection: PoolConnection;

  try {
    connection = await pool.getConnection();
  } catch (error) {
    console.error("MySQL connection error:", error);

    return NextResponse.json(
      {
        message: "Unable to connect to the inventory database.",
      },
      { status: 500 }
    );
  }

  let transactionStarted = false;
  let committed = false;

  let currentQuantity = 0;
  let newQuantity = 0;

  try {
    // 3. Start MySQL transaction.
    await connection.beginTransaction();
    transactionStarted = true;

    // 4. Lock the stock batch during adjustment.
    const [stockRows] = await connection.execute<StockRow[]>(
      `SELECT
         CAST(StockID AS CHAR) AS StockID,
         Quantity
       FROM stock
       WHERE StockID = ?
       FOR UPDATE`,
      [data.stockId]
    );

    if (stockRows.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        {
          message: "The selected stock batch was not found.",
        },
        { status: 404 }
      );
    }

    currentQuantity = Number(stockRows[0].Quantity);

    newQuantity = currentQuantity + data.quantityChange;

    // 5. Prevent negative stock.
    if (newQuantity < 0) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        {
          message: "Stock quantity cannot become negative.",
        },
        { status: 400 }
      );
    }

    // 6. Prevent quantity overflow.
    if (newQuantity > MAX_QUANTITY) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        {
          message: "Stock quantity exceeds the allowed limit.",
        },
        { status: 400 }
      );
    }

    // 7. Update the stock quantity.
    const [updateResult] =
      await connection.execute<ResultSetHeader>(
        `UPDATE stock
         SET Quantity = ?
         WHERE StockID = ?`,
        [newQuantity, data.stockId]
      );

    if (updateResult.affectedRows !== 1) {
      throw new Error(
        "Stock update did not affect exactly one row."
      );
    }

    // 8. Record adjustment in MySQL.
    await connection.execute<ResultSetHeader>(
      `INSERT INTO stock_adjustments (
         StockID,
         UserID,
         QuantityChange,
         Reason,
         Remarks
       )
       VALUES (?, ?, ?, ?, ?)`,
      [
        data.stockId,
        userId,
        data.quantityChange,
        data.reason,
        data.remarks?.trim() || null,
      ]
    );

    // 9. Commit the MySQL transaction.
    await connection.commit();

    committed = true;
    transactionStarted = false;

  } catch (error) {
    if (transactionStarted && !committed) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error(
          "Stock adjustment rollback error:",
          rollbackError
        );
      }
    }

    console.error("Stock adjustment error:", error);

    return NextResponse.json(
      {
        message: "Unable to save the stock adjustment.",
      },
      { status: 500 }
    );

  } finally {
    connection.release();
  }

  // 10. Log successful inventory adjustment in MongoDB.
  // This executes only after the MySQL transaction commits.
  const activityLogged = await tryLogActivity({
    userId: session.userId,
    role: session.role,
    action: "UPDATE_INVENTORY",
    entityType: "INVENTORY",
    entityId: data.stockId,

    changes: {
      before: {
        quantity: currentQuantity,
      },

      after: {
        quantity: newQuantity,
        quantityChange: data.quantityChange,
        reason: data.reason,
        remarks: data.remarks?.trim() || null,
      },
    },
  });

  // 11. Debug MongoDB activity logging.
  console.log("INVENTORY ACTIVITY DEBUG:", {
    stockId: data.stockId,
    userId: session.userId,
    action: "UPDATE_INVENTORY",
    previousQuantity: currentQuantity,
    newQuantity,
    activityLogged,
  });

  if (!activityLogged) {
    console.warn(
      "Stock adjustment committed in MySQL, but MongoDB activity logging failed.",
      {
        stockId: data.stockId,
      }
    );
  }

  // 12. Return successful response.
  return NextResponse.json({
    message: "Stock adjustment saved successfully.",
    stockId: data.stockId,
    previousQuantity: currentQuantity,
    newQuantity,
  });
}
