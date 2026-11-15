
"use client";

import { useState } from "react";
import {
  Settings,
  Building2,
  Bell,
  ShieldCheck,
  Save,
  Mail,
  Phone,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  Package,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";

type TabType = "general" | "notifications" | "inventory" | "security";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500";

const readOnlyInputClass =
  "w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm text-slate-600 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400";

const labelClass =
  "mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabType>("general");

  const [businessName] = useState("HospilLogix");
  const [businessEmail] = useState("contact@hospillogix.com");
  const [businessPhone] = useState("+91 9876543210");
  const [businessAddress] = useState("Bengaluru, Karnataka, India");

  const [emailNotifications, setEmailNotifications] = useState(true);
  const [lowStockNotifications, setLowStockNotifications] = useState(true);
  const [expiryNotifications, setExpiryNotifications] = useState(true);
  const [orderNotifications, setOrderNotifications] = useState(true);

  const [lowStockThreshold, setLowStockThreshold] = useState("10");
  const [expiryAlertDays, setExpiryAlertDays] = useState("30");
  const [enableExpiryTracking, setEnableExpiryTracking] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [saveMessage, setSaveMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  const tabs = [
    { id: "general" as TabType, label: "General", icon: Building2 },
    { id: "notifications" as TabType, label: "Notifications", icon: Bell },
    { id: "inventory" as TabType, label: "Inventory", icon: Package },
    { id: "security" as TabType, label: "Security", icon: ShieldCheck },
  ];

  const handleSave = () => {
    setSaveMessage("Settings saved successfully.");
    setTimeout(() => setSaveMessage(""), 3000);
  };

  const handlePasswordUpdate = () => {
    setPasswordMessage("");
    setPasswordError(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError(true);
      setPasswordMessage("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(true);
      setPasswordMessage("New password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(true);
      setPasswordMessage("New password and confirmation do not match.");
      return;
    }

    setPasswordMessage(
      "Password validation successful. Connect this form to your authentication API to update your password."
    );

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 dark:bg-blue-500/10">
            <Settings className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Settings
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Manage your HospilLogix application preferences and settings.
            </p>
          </div>
        </div>
      </div>

      {/* Application Information */}
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-900/50 dark:bg-blue-950/20">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-blue-100 p-2 dark:bg-blue-900/40">
            <Info className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          </div>

          <div>
            <h2 className="font-semibold text-slate-900 dark:text-white">
              HospilLogix
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Smart Medical Inventory Management System
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Manage medicine inventory, batches, stock levels, purchases,
              sales, suppliers, and customer orders from one centralized
              application.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        <div className="flex min-w-max gap-6">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSaveMessage("");
                  setPasswordMessage("");
                }}
                className={`flex items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition ${
                  isActive
                    ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* General Settings - All Fields Read Only */}
      {activeTab === "general" && (
        <SectionCard
          title="General Information"
          description="View the registered application and business information."
          icon={<Building2 className="h-5 w-5" />}
        >
          <div className="mb-5 flex items-center gap-2 rounded-lg bg-slate-100 p-3 dark:bg-slate-900">
            <Lock className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              These details are read-only and cannot be modified.
            </p>
          </div>

          <div className="space-y-5">
            <FormField label="Application Name">
              <input
                type="text"
                className={readOnlyInputClass}
                value={businessName}
                readOnly
                aria-readonly="true"
              />
            </FormField>

            <FormField label="Business Email">
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  className={`${readOnlyInputClass} pl-9`}
                  value={businessEmail}
                  readOnly
                  aria-readonly="true"
                />
              </div>
            </FormField>

            <FormField label="Business Phone">
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="tel"
                  className={`${readOnlyInputClass} pl-9`}
                  value={businessPhone}
                  readOnly
                  aria-readonly="true"
                />
              </div>
            </FormField>

            <FormField label="Business Address">
              <div className="relative">
                <MapPin className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <textarea
                  className={`${readOnlyInputClass} min-h-[90px] resize-none pl-9`}
                  value={businessAddress}
                  readOnly
                  aria-readonly="true"
                />
              </div>
            </FormField>
          </div>
        </SectionCard>
      )}

      {/* Notification Settings */}
      {activeTab === "notifications" && (
        <SectionCard
          title="Notification Preferences"
          description="Choose which notifications you want to receive."
          icon={<Bell className="h-5 w-5" />}
        >
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            <ToggleRow
              title="Email Notifications"
              description="Receive application notifications through email."
              checked={emailNotifications}
              onChange={setEmailNotifications}
            />

            <ToggleRow
              title="Low Stock Alerts"
              description="Get notified when medicine stock reaches the configured threshold."
              checked={lowStockNotifications}
              onChange={setLowStockNotifications}
            />

            <ToggleRow
              title="Medicine Expiry Alerts"
              description="Receive alerts about medicines approaching their expiry dates."
              checked={expiryNotifications}
              onChange={setExpiryNotifications}
            />

            <ToggleRow
              title="Order Notifications"
              description="Receive notifications when customer orders are placed or updated."
              checked={orderNotifications}
              onChange={setOrderNotifications}
            />
          </div>

          <SaveButton onClick={handleSave} />
        </SectionCard>
      )}

      {/* Inventory Settings */}
      {activeTab === "inventory" && (
        <SectionCard
          title="Inventory Preferences"
          description="Configure inventory monitoring and stock alert preferences."
          icon={<Package className="h-5 w-5" />}
        >
          <div className="space-y-5">
            <FormField label="Low Stock Threshold">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                placeholder="Enter low stock threshold"
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Medicines with stock at or below this quantity will be
                considered low stock.
              </p>
            </FormField>

            <FormField label="Expiry Alert Period (Days)">
              <input
                type="number"
                min="1"
                className={inputClass}
                value={expiryAlertDays}
                onChange={(e) => setExpiryAlertDays(e.target.value)}
                placeholder="Enter number of days"
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Receive expiry alerts for medicines approaching their expiry
                date within this period.
              </p>
            </FormField>

            <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
              <ToggleRow
                title="Enable Expiry Tracking"
                description="Monitor medicine batches and their expiry dates."
                checked={enableExpiryTracking}
                onChange={setEnableExpiryTracking}
              />
            </div>

            <div className="flex items-start gap-3 rounded-lg bg-amber-50 p-4 dark:bg-amber-950/20">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-sm text-amber-800 dark:text-amber-300">
                These preferences currently update only the frontend state.
                They must be connected to your backend to enforce inventory
                rules across the application.
              </p>
            </div>

            <SaveButton onClick={handleSave} />
          </div>
        </SectionCard>
      )}

      {/* Security Settings */}
      {activeTab === "security" && (
        <div className="space-y-6">
          <SectionCard
            title="Account Information"
            description="Application account information."
            icon={<ShieldCheck className="h-5 w-5" />}
          >
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-blue-100 p-3 dark:bg-blue-900/30">
                  <ShieldCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Administrator Account
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Role: ADMIN
                  </p>
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Change Password"
            description="Enter your current password and choose a new password."
            icon={<Lock className="h-5 w-5" />}
          >
            <div className="space-y-5">
              <PasswordField
                label="Current Password"
                value={currentPassword}
                onChange={setCurrentPassword}
                visible={showCurrentPassword}
                onToggle={() =>
                  setShowCurrentPassword(!showCurrentPassword)
                }
                placeholder="Enter current password"
              />

              <PasswordField
                label="New Password"
                value={newPassword}
                onChange={setNewPassword}
                visible={showNewPassword}
                onToggle={() => setShowNewPassword(!showNewPassword)}
                placeholder="Enter new password"
              />

              <PasswordField
                label="Confirm New Password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                visible={showConfirmPassword}
                onToggle={() =>
                  setShowConfirmPassword(!showConfirmPassword)
                }
                placeholder="Confirm new password"
              />

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your new password must contain at least 8 characters.
              </p>

              {passwordMessage && (
                <div
                  className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
                    passwordError
                      ? "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400"
                      : "bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400"
                  }`}
                >
                  {passwordError ? (
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                  ) : (
                    <Info className="h-4 w-4 shrink-0" />
                  )}
                  <span>{passwordMessage}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handlePasswordUpdate}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                <Lock className="h-4 w-4" />
                Update Password
              </button>
            </div>
          </SectionCard>
        </div>
      )}

      {/* Save Status */}
      {saveMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-900/50 dark:bg-green-950/20 dark:text-green-400">
          <CheckCircle2 className="h-5 w-5" />
          {saveMessage}
        </div>
      )}
    </div>
  );
}

function SectionCard({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-6">
      <div className="mb-6 flex items-start gap-3">
        <div className="rounded-lg bg-slate-100 p-2 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {icon}
        </div>
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">
            {title}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div>
        <h3 className="text-sm font-medium text-slate-900 dark:text-white">
          {title}
        </h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          checked ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-700"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

function SaveButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="mt-6 flex justify-end border-t border-slate-200 pt-5 dark:border-slate-800">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
      >
        <Save className="h-4 w-4" />
        Save Changes
      </button>
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  visible,
  onToggle,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  placeholder: string;
}) {
  return (
    <FormField label={label}>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          className={`${inputClass} pr-11`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="new-password"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700 dark:hover:text-slate-200"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>
    </FormField>
  );
}
