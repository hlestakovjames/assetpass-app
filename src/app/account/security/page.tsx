import { redirect } from "next/navigation";
import { ACCOUNT_CENTER_URL } from "@/config/account-center";

export default function LegacyAccountSecurityPage() {
  redirect(ACCOUNT_CENTER_URL);
}
