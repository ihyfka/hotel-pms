import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const cookieStore = await cookies();
  const hasSession =
    Boolean(cookieStore.get("pms_token")?.value) ||
    Boolean(cookieStore.get("pms_refresh")?.value);

  redirect(hasSession ? "/staff/dashboard" : "/staff/login");
}
