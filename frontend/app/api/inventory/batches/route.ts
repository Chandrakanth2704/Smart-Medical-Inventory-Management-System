
import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "crypto";
import type {
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";
import { z } from "zod";

import { pool } from "@/lib/mysql";
import { requireRole } from "@/lib/auth";
import { tryLogActivity } from "@/lib/activity-logger";

// -----------------------------------------------------
// Validation schema
// -----------------------------------------------------

const batchSchema = z.object({
  medicineId: z
    .string()
    .regex(/^[1-9]\d*$/, "Select a valid medicine."),

  batchNo: z
    .string()
    .trim()
    .min(1, "Batch number is required.")
    .max(80),

  manufactureDate: z.string().nullable().optional(),

  expiryDate: z
    .string()
    .min(1, "Expiry date is required."),

  quantity: z.number().int().min(1).max(2147483647),
});

// -----------------------------------------------------
// MySQL row interfaces
// -----------------------------------------------------

interface MedicineRow extends RowDataPacket {
  MedicineID: string;
  MedicineName: string;
  Status: "ACTIVE" | "INACTIVE";
}

interface DateRow extends RowDataPacket {
  Today: string;
}

interface StockRow extends RowDataPacket {
  StockID: string;
  InventoryBatchCode: string;
}

// -----------------------------------------------------
// Date validation
// -----------------------------------------------------

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

// -----------------------------------------------------
// MySQL duplicate-entry detection
// -----------------------------------------------------

function isDuplicateEntry(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "ER_DUP_ENTRY"
  );
}

// -----------------------------------------------------
// POST: Register a new inventory stock batch
// -----------------------------------------------------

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

  // 2. Parse request body.
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  // 3. Validate incoming batch information.
  const validation = batchSchema.safeParse(body);

  if (!validation.success) {
    return NextResponse.json(
      {
        message:
          validation.error.issues[0]?.message ||
          "Invalid batch information.",
      },
      { status: 400 }
    );
  }

  const data = validation.data;

  const manufactureDate = data.manufactureDate || null;

  // 4. Validate expiry date.
  if (!isValidDate(data.expiryDate)) {
    return NextResponse.json(
      { message: "Enter a valid expiry date." },
      { status: 400 }
    );
  }

  // 5. Validate manufacture date.
  if (manufactureDate && !isValidDate(manufactureDate)) {
    return NextResponse.json(
      { message: "Enter a valid manufacture date." },
      { status: 400 }
    );
  }

  // 6. Manufacture date cannot exceed expiry date.
  if (
    manufactureDate &&
    manufactureDate > data.expiryDate
  ) {
    return NextResponse.json(
      {
        message:
          "Manufacture date cannot be later than the expiry date.",
      },
      { status: 400 }
    );
  }

  // 7. Validate authenticated user.
  const userId = String(session.userId);

  if (!/^[1-9]\d*$/.test(userId)) {
    return NextResponse.json(
      { message: "Invalid authenticated user." },
      { status: 400 }
    );
  }

  let connection: PoolConnection | undefined;
  let transactionStarted = false;
  let committed = false;

  let stockId: number | null = null;
  let inventoryBatchCode = "";

  let medicineId = "";
  let medicineName = "";

  try {
    // 8. Acquire MySQL connection.
    connection = await pool.getConnection();

    // 9. Begin transaction.
    await connection.beginTransaction();
    transactionStarted = true;

    // 10. Verify that the medicine exists and is active.
    const [medicineRows] = await connection.execute<MedicineRow[]>(
      `SELECT
         CAST(MedicineID AS CHAR) AS MedicineID,
         MedicineName,
         Status
       FROM medicines
       WHERE MedicineID = ?
       FOR UPDATE`,
      [data.medicineId]
    );

    if (medicineRows.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        { message: "The selected medicine does not exist." },
        { status: 404 }
      );
    }

    const medicine = medicineRows[0];

    if (medicine.Status !== "ACTIVE") {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        { message: "Cannot add stock to an inactive medicine." },
        { status: 400 }
      );
    }

    medicineId = medicine.MedicineID;
    medicineName = medicine.MedicineName;

    // 11. Check current MySQL database date.
    const [dateRows] = await connection.execute<DateRow[]>(
      `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS Today`
    );

    if (data.expiryDate <= dateRows[0].Today) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        {
          message:
            "A new stock batch must have a future expiry date.",
        },
        { status: 400 }
      );
    }

    // 12. Check for duplicate medicine/batch combinations.
    const [existingRows] = await connection.execute<StockRow[]>(
      `SELECT
         CAST(StockID AS CHAR) AS StockID,
         InventoryBatchCode
       FROM stock
       WHERE MedicineID = ?
         AND BatchNo = ?
       FOR UPDATE`,
      [data.medicineId, data.batchNo]
    );

    if (existingRows.length > 0) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        {
          message:
            "This batch number already exists for the selected medicine. Use Adjust Stock to increase its quantity.",
        },
        { status: 409 }
      );
    }

    // 13. Generate a unique six-digit inventory batch code.
    for (let attempt = 0; attempt < 10; attempt++) {
      inventoryBatchCode = String(
        randomInt(100000, 1000000)
      );

      try {
        const [result] =
          await connection.execute<ResultSetHeader>(
            `INSERT INTO stock (
               MedicineID,
               BatchNo,
               InventoryBatchCode,
               ManufactureDate,
               ExpiryDate,
               Quantity
             )
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              data.medicineId,
              data.batchNo,
              inventoryBatchCode,
              manufactureDate,
              data.expiryDate,
              data.quantity,
            ]
          );

        stockId = result.insertId;
        break;
      } catch (error) {
        if (!isDuplicateEntry(error)) {
          throw error;
        }

        // Check whether the duplicate is a batch number
        // rather than a generated inventory code.
        const [duplicateRows] =
          await connection.execute<StockRow[]>(
            `SELECT
               CAST(StockID AS CHAR) AS StockID,
               InventoryBatchCode
             FROM stock
             WHERE MedicineID = ?
               AND BatchNo = ?
             FOR UPDATE`,
            [data.medicineId, data.batchNo]
          );

        if (duplicateRows.length > 0) {
          await connection.rollback();
          transactionStarted = false;

          return NextResponse.json(
            {
              message:
                "This batch number already exists for the selected medicine.",
            },
            { status: 409 }
          );
        }

        // Otherwise retry with another generated code.
      }
    }

    if (stockId === null) {
      throw new Error(
        "Unable to generate a unique inventory batch code."
      );
    }

    // 14. Record initial stock in MySQL adjustment history.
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
        stockId,
        userId,
        data.quantity,
        "New batch received",
        "Initial quantity recorded during new batch registration.",
      ]
    );

    // 15. Commit stock batch and adjustment history together.
    await connection.commit();

    committed = true;
    transactionStarted = false;

  } catch (error) {
    // Roll back only if the transaction has not committed.
    if (connection && transactionStarted && !committed) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error(
          "Stock batch rollback error:",
          rollbackError
        );
      }
    }

    console.error(
      "New stock batch registration error:",
      error
    );

    if (isDuplicateEntry(error)) {
      return NextResponse.json(
        {
          message:
            "A duplicate batch or inventory code was detected. Please retry.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        message: "Unable to register the new stock batch.",
      },
      { status: 500 }
    );
  } finally {
    // Always release the MySQL connection.
    connection?.release();
  }

  // ---------------------------------------------------
  // MongoDB activity logging
  // Runs only after successful MySQL commit.
  // ---------------------------------------------------

  if (stockId === null) {
    console.error(
      "Stock batch committed without a valid stock ID."
    );

    return NextResponse.json(
      {
        message:
          "Stock batch was committed, but its identifier is unavailable.",
      },
      { status: 500 }
    );
  }

  // 16. Record stock batch creation in MongoDB.
  const activityLogged = await tryLogActivity({
    userId: session.userId,
    role: session.role,
    action: "CREATE_STOCK_BATCH",
    entityType: "INVENTORY",
    entityId: String(stockId),

    changes: {
      after: {
        medicineId,
        medicineName,
        batchNo: data.batchNo,
        inventoryBatchCode,
        manufactureDate,
        expiryDate: data.expiryDate,
        quantity: data.quantity,
      },
    },
  });

  // 17. Debug activity logging.
  console.log("STOCK BATCH ACTIVITY DEBUG:", {
    stockId,
    medicineId,
    inventoryBatchCode,
    activityLogged,
  });

  if (!activityLogged) {
    console.warn(
      "Stock batch was committed in MySQL, but MongoDB activity logging failed.",
      { stockId }
    );
  }

  // 18. Return successful response.
  return NextResponse.json(
    {
      message: "New stock batch registered successfully.",
      stock: {
        id: String(stockId),
        medicineId,
        medicine: medicineName,
        batch: data.batchNo,
        inventoryBatchCode,
        manufactureDate,
        expiryDate: data.expiryDate,
        quantity: data.quantity,
      },
    },
    { status: 201 }
  );
}