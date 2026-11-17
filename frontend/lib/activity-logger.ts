import "server-only";

import { getMongoDb } from "@/lib/mongodb";

type UserRole = "ADMIN" | "CUSTOMER";

type ActivityAction =
  | "LOGIN"
  | "LOGOUT"
  | "CREATE_MEDICINE"
  | "UPDATE_MEDICINE"
  | "DELETE_MEDICINE"
  | "DEACTIVATE_MEDICINE"
  | "UPDATE_INVENTORY"
  | "CREATE_STOCK_BATCH"
  | "RECEIVE_STOCK"
  | "CREATE_PURCHASE"
  | "CREATE_ORDER"
  | "CANCEL_ORDER"
  | "UPDATE_PROFILE";

type ActivityEntity =
  | "USER"
  | "MEDICINE"
  | "INVENTORY"
  | "PURCHASE"
  | "ORDER";

interface ActivityLogInput {
  userId: string | number;
  role: UserRole;
  action: ActivityAction;
  entityType: ActivityEntity;
  entityId: string | number;
  changes?: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  };
}

export async function logActivity(
  activity: ActivityLogInput
): Promise<void> {
  const db = await getMongoDb();

  await db.collection("activity_logs").insertOne({
    userId: activity.userId,
    role: activity.role,
    action: activity.action,
    entityType: activity.entityType,
    entityId: activity.entityId,
    ...(activity.changes ? { changes: activity.changes } : {}),
    timestamp: new Date(),
  });
}

export async function tryLogActivity(
  activity: ActivityLogInput
): Promise<boolean> {
  try {
    await logActivity(activity);
    return true;
  } catch (error) {
    console.error("Activity logging failed:", {
      action: activity.action,
      entityType: activity.entityType,
      entityId: activity.entityId,
      error,
    });

    return false;
  }
}