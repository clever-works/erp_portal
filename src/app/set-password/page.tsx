import type { Metadata } from "next";
import SetPassword from "@/components/auth/SetPassword";

export const metadata: Metadata = { title: "Choose your password | Bcore", robots: { index: false }, referrer: "no-referrer" };

export default function SetPasswordPage() { return <SetPassword />; }
