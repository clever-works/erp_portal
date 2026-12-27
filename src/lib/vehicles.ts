import type { Vehicle, VehicleStatus } from "./types";
import { localDateKey } from "./utils";

/** Company vehicles (R, 2026-12-08): plate, model, who drives it, which project, and registration / insurance expiry. */
export const vehicleTypes = ["Pickup", "Van", "Bus", "Truck", "Crane truck", "Car"];
export const vehicleStatuses: VehicleStatus[] = ["In use", "Available", "Under maintenance"];

/** Days until a date (negative once it has passed). */
export const daysUntilDate = (iso: string) => Math.round((new Date(`${iso}T00:00:00`).getTime() - new Date(`${localDateKey(new Date())}T00:00:00`).getTime()) / 86400000);
/** "Expired", "Renew soon" (30 days or less) or "Valid". */
export const expiryStatus = (iso: string) => { const d = daysUntilDate(iso); return d < 0 ? "Expired" : d <= 30 ? "Renew soon" : "Valid"; };

export const nextVehicleId = (vehicles: Vehicle[]) => `VH-${String(vehicles.reduce((max, v) => Math.max(max, Number(v.id.replace(/\D/g, "")) || 0), 400) + 1)}`;
