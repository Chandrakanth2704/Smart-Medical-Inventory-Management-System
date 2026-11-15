
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShoppingCart,
  Search,
  RefreshCw,
  Clock3,
  CheckCircle2,
  PackageCheck,
  IndianRupee,
  CalendarDays,
  UserRound,
  CreditCard,
  AlertCircle,
  Filter,
} from "lucide-react";

type OrderStatus =
  | "PLACED"
  | "CONFIRMED"
  | "PROCESSING"
  | "READY"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED";

type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

interface CustomerOrder {
  orderId: number;
  customerId: number;
  customerName: string;
  email: string;
  phone: string | null;
  orderDate: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMode: string | null;
  deliveryAddress: string | null;
  customerNotes: string | null;
  pharmacistNotes: string | null;
  totalAmount: number;
}

const ORDER_STATUSES: OrderStatus[] = [
  "PLACED",
  "CONFIRMED",
  "PROCESSING",
  "READY",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
];

const STATUS_STYLES: Record<OrderStatus, string> = {
  PLACED: "bg-blue-100 text-blue-700",
  CONFIRMED: "bg-indigo-100 text-indigo-700",
  PROCESSING: "bg-amber-100 text-amber-700",
  READY: "bg-purple-100 text-purple-700",
  COMPLETED: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-700",
  REJECTED: "bg-rose-100 text-rose-700",
};

const PAYMENT_STYLES: Record<PaymentStatus, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  PAID: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
  REFUNDED: "bg-purple-100 text-purple-700",
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function formatDate(date: string) {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(parsedDate);
}

function formatStatus(status: string) {
  if (!status) return "—";

  return status.charAt(0) + status.slice(1).toLowerCase();
}

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<
    Record<number, OrderStatus>
  >({});
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const fetchOrders = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await fetch("/api/customer-orders", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch customer orders.");
      }

      const fetchedOrders: CustomerOrder[] = data.orders || [];

      setOrders(fetchedOrders);

      const statusMap: Record<number, OrderStatus> = {};

      fetchedOrders.forEach((order) => {
        statusMap[order.orderId] = order.orderStatus;
      });

      setSelectedStatuses(statusMap);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while fetching orders."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const updateOrderStatus = async (orderId: number) => {
    const newStatus = selectedStatuses[orderId];

    if (!newStatus) return;

    const currentOrder = orders.find(
      (order) => order.orderId === orderId
    );

    if (!currentOrder || currentOrder.orderStatus === newStatus) {
      return;
    }

    try {
      setUpdatingOrderId(orderId);
      setError("");
      setSuccessMessage("");

      const response = await fetch("/api/customer-orders", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId,
          status: newStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update order status.");
      }

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.orderId === orderId
            ? { ...order, orderStatus: newStatus }
            : order
        )
      );

      setSuccessMessage(
        `Order #${orderId} updated to ${formatStatus(newStatus)}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update order status."
      );

      setSelectedStatuses((previous) => ({
        ...previous,
        [orderId]: currentOrder.orderStatus,
      }));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const search = searchTerm.toLowerCase().trim();

      const matchesSearch =
        !search ||
        String(order.orderId).includes(search) ||
        order.customerName.toLowerCase().includes(search) ||
        order.email.toLowerCase().includes(search) ||
        (order.phone || "").toLowerCase().includes(search);

      const matchesStatus =
        statusFilter === "ALL" || order.orderStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, searchTerm, statusFilter]);

  const statistics = useMemo(() => {
    return {
      total: orders.length,
      placed: orders.filter((o) => o.orderStatus === "PLACED").length,
      processing: orders.filter(
        (o) => o.orderStatus === "PROCESSING"
      ).length,
      completed: orders.filter(
        (o) => o.orderStatus === "COMPLETED"
      ).length,
    };
  }, [orders]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <ShoppingCart size={24} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Customer Orders
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                View customer orders and manage their order status.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchOrders(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={refreshing ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {successMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle2 size={18} />
          {successMessage}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Orders"
          value={statistics.total}
          icon={<ShoppingCart size={21} />}
          iconStyle="bg-blue-100 text-blue-700"
        />

        <StatCard
          title="New Orders"
          value={statistics.placed}
          icon={<Clock3 size={21} />}
          iconStyle="bg-amber-100 text-amber-700"
        />

        <StatCard
          title="Processing"
          value={statistics.processing}
          icon={<PackageCheck size={21} />}
          iconStyle="bg-purple-100 text-purple-700"
        />

        <StatCard
          title="Completed"
          value={statistics.completed}
          icon={<CheckCircle2 size={21} />}
          iconStyle="bg-green-100 text-green-700"
        />
      </div>

      {/* Search and Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by order ID, customer name, email or phone..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="relative lg:w-56">
            <Filter
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="ALL">All Statuses</option>

              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatStatus(status)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-slate-900">
              Orders List
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Showing {filteredOrders.length} of {orders.length} orders
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-500">
            <RefreshCw size={26} className="animate-spin" />
            <p className="text-sm">Loading customer orders...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-4 text-center">
            <div className="rounded-full bg-slate-100 p-4 text-slate-400">
              <ShoppingCart size={28} />
            </div>

            <h3 className="font-semibold text-slate-800">
              No orders found
            </h3>

            <p className="max-w-md text-sm text-slate-500">
              {orders.length === 0
                ? "There are currently no customer orders in the database."
                : "Try changing your search term or status filter."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Order</th>
                  <th className="px-5 py-4 font-semibold">Customer</th>
                  <th className="px-5 py-4 font-semibold">Order Date</th>
                  <th className="px-5 py-4 font-semibold">Amount</th>
                  <th className="px-5 py-4 font-semibold">Payment</th>
                  <th className="px-5 py-4 font-semibold">Order Status</th>
                  <th className="px-5 py-4 font-semibold">Update Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => {
                  const selectedStatus =
                    selectedStatuses[order.orderId] || order.orderStatus;

                  const isChanged =
                    selectedStatus !== order.orderStatus;

                  return (
                    <tr
                      key={order.orderId}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          #{order.orderId}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Customer ID: {order.customerId}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-start gap-2.5">
                          <div className="rounded-full bg-slate-100 p-2 text-slate-500">
                            <UserRound size={17} />
                          </div>

                          <div>
                            <p className="font-medium text-slate-900">
                              {order.customerName}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {order.email}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {order.phone || "No phone number"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2 text-slate-600">
                          <CalendarDays
                            size={15}
                            className="text-slate-400"
                          />
                          <span suppressHydrationWarning>
                            {formatDate(order.orderDate)}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1 font-semibold text-slate-900">
                          <IndianRupee size={15} />
                          {Number(order.totalAmount || 0).toLocaleString(
                            "en-IN",
                            { maximumFractionDigits: 2 }
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <CreditCard
                            size={15}
                            className="text-slate-400"
                          />
                          <div>
                            <p className="text-xs font-medium text-slate-700">
                              {order.paymentMode || "Not specified"}
                            </p>

                            <span
                              className={`mt-1 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                                PAYMENT_STYLES[order.paymentStatus] ||
                                "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {formatStatus(order.paymentStatus)}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${
                            STATUS_STYLES[order.orderStatus]
                          }`}
                        >
                          {formatStatus(order.orderStatus)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <select
                            value={selectedStatus}
                            onChange={(e) =>
                              setSelectedStatuses((previous) => ({
                                ...previous,
                                [order.orderId]: e.target.value as OrderStatus,
                              }))
                            }
                            disabled={updatingOrderId === order.orderId}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-blue-500 disabled:opacity-60"
                          >
                            {ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {formatStatus(status)}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => updateOrderStatus(order.orderId)}
                            disabled={
                              !isChanged ||
                              updatingOrderId === order.orderId
                            }
                            className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                          >
                            {updatingOrderId === order.orderId
                              ? "Saving..."
                              : "Update"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  iconStyle: string;
}

function StatCard({
  title,
  value,
  icon,
  iconStyle,
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {value}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${iconStyle}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
