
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

const batchSchema = z.object({
  medicineId: z.string().regex(/^[1-9]\d*$/, "Select a valid medicine."),
  batchNo: z.string().trim().min(1, "Batch number is required.").max(80),
  manufactureDate: z.string().nullable().optional(),
  expiryDate: z.string().min(1, "Expiry date is required."),
  quantity: z.number().int().min(1).max(2147483647),
});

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

function isDuplicateEntry(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "ER_DUP_ENTRY"
  );
}

export async function POST(request: NextRequest) {
  const session = await requireRole(["ADMIN"]);

  if (!session) {
    return NextResponse.json(
      { message: "Unauthorized. Admin access is required." },
      { status: 403 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON request body." },
      { status: 400 }
    );
  }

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

  if (!isValidDate(data.expiryDate)) {
    return NextResponse.json(
      { message: "Enter a valid expiry date." },
      { status: 400 }
    );
  }

  if (manufactureDate && !isValidDate(manufactureDate)) {
    return NextResponse.json(
      { message: "Enter a valid manufacture date." },
      { status: 400 }
    );
  }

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

  const userId = String(session.userId);

  if (!/^[1-9]\d*$/.test(userId)) {
    return NextResponse.json(
      { message: "Invalid authenticated user." },
      { status: 400 }
    );
  }

    let connection: PoolConnection | undefined;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // 1. Verify that the medicine exists and is active.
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

      return NextResponse.json(
        { message: "The selected medicine does not exist." },
        { status: 404 }
      );
    }

    const medicine = medicineRows[0];

    if (medicine.Status !== "ACTIVE") {
      await connection.rollback();

      return NextResponse.json(
        { message: "Cannot add stock to an inactive medicine." },
        { status: 400 }
      );
    }

    // 2. Check the current database date.
    const [dateRows] = await connection.execute<DateRow[]>(
      `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS Today`
    );

    if (data.expiryDate <= dateRows[0].Today) {
      await connection.rollback();

      return NextResponse.json(
        { message: "A new stock batch must have a future expiry date." },
        { status: 400 }
      );
    }

    // 3. Check for an existing batch number.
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

      return NextResponse.json(
        {
          message:
            "This batch number already exists for the selected medicine. Use Adjust Stock to increase its quantity.",
        },
        { status: 409 }
      );
    }

    // 4. Generate a unique six-digit inventory batch code.
    let stockId: number | null = null;
    let inventoryBatchCode = "";

    for (let attempt = 0; attempt < 10; attempt++) {
      inventoryBatchCode = String(randomInt(100000, 1000000));

      try {
        const [result] = await connection.execute<ResultSetHeader>(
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

        // A duplicate medicine/batch pair must not be treated
        // as a random inventory-code collision.
        const [duplicateRows] = await connection.execute<StockRow[]>(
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

          return NextResponse.json(
            {
              message:
                "This batch number already exists for the selected medicine.",
            },
            { status: 409 }
          );
        }
      }
    }

    if (stockId === null) {
      throw new Error(
        "Unable to generate a unique inventory batch code."
      );
    }

    // 5. Record the initial quantity in stock adjustment history.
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

    // 6. Commit the batch and its history together.
    await connection.commit();

    return NextResponse.json(
      {
        message: "New stock batch registered successfully.",
        stock: {
          id: String(stockId),
          medicineId: medicine.MedicineID,
          medicine: medicine.MedicineName,
          batch: data.batchNo,
          inventoryBatchCode,
          manufactureDate,
          expiryDate: data.expiryDate,
          quantity: data.quantity,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("New stock batch registration error:", error);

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
      { message: "Unable to register the new stock batch." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
