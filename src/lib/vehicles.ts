import type { Vehicle, VehicleStatus } from "./types";
import { localDateKey } from "./utils";

/** Company vehicles (R, 2026-12-08): plate, model, who drives it, which project, and registration / insurance expiry. */
export const vehicleTypes = ["Pickup", "Van", "Bus", "Truck", "Crane truck", "Car"];
export const vehicleStatuses: VehicleStatus[] = ["In use", "Available", "Under maintenance"];

const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return localDateKey(d); };

/** Days until a date (negative once it has passed). */
export const daysUntilDate = (iso: string) => Math.round((new Date(`${iso}T00:00:00`).getTime() - new Date(`${localDateKey(new Date())}T00:00:00`).getTime()) / 86400000);
/** "Expired", "Renew soon" (30 days or less) or "Valid". */
export const expiryStatus = (iso: string) => { const d = daysUntilDate(iso); return d < 0 ? "Expired" : d <= 30 ? "Renew soon" : "Valid"; };

export const nextVehicleId = (vehicles: Vehicle[]) => `VH-${String(vehicles.reduce((max, v) => Math.max(max, Number(v.id.replace(/\D/g, "")) || 0), 400) + 1)}`;

export const seedVehicles: Vehicle[] = [
  { id: "VH-401", plate: "RUA 4821", make: "Toyota", model: "Hilux", year: 2022, type: "Pickup", status: "In use", driverId: "EMP-1061", projectId: "PRJ-201", registrationExpiry: day(210), insuranceExpiry: day(18), odometerKm: 64200 },
  { id: "VH-402", plate: "KSA 7390", make: "Toyota", model: "Hiace", year: 2021, type: "Van", status: "In use", driverId: "EMP-1062", projectId: "PRJ-202", registrationExpiry: day(95), insuranceExpiry: day(140), odometerKm: 88150 },
  { id: "VH-403", plate: "RJD 1157", make: "Isuzu", model: "NPR", year: 2020, type: "Truck", status: "Under maintenance", registrationExpiry: day(-6), insuranceExpiry: day(60), odometerKm: 132900, notes: "Brake service at Al Jomaih workshop." },
  { id: "VH-404", plate: "BHR 6604", make: "Nissan", model: "Urvan", year: 2023, type: "Bus", status: "Available", registrationExpiry: day(330), insuranceExpiry: day(300), odometerKm: 21400 },
];
