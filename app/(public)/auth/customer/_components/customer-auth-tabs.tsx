"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { CustomerLoginForm } from "./customer-login-form";
import { CustomerSignupForm } from "./customer-signup-form";

type AuthTab = "login" | "signup";
const VALID_TABS: ReadonlyArray<AuthTab> = ["login", "signup"];

/**
 * Tab shell for the customer auth page. Active tab is driven by the URL's
 * `?tab=` search param so the route is bookmarkable and refresh-safe.
 * Reading/writing the URL uses the Next.js 16 pattern (use-search-params.md
 * §"Updating searchParams") — `useSearchParams` to read, `router.push` with
 * a merged query string to write. The signup form's `onSignupSuccess`
 * callback flips the URL from `?tab=signup` back to `?tab=login` since
 * `autoSignIn: false` in lib/auth.ts requires the user to sign in separately.
 */
export function CustomerAuthTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawTab = searchParams.get("tab");
  const activeTab: AuthTab = (VALID_TABS as readonly string[]).includes(
    rawTab ?? "",
  )
    ? (rawTab as AuthTab)
    : "login";

  const setTab = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", value);
    router.push(`${pathname}?${params.toString()}`);
  };

  const onSignupSuccess = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", "login");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <Tabs
      value={activeTab}
      onValueChange={setTab}
      orientation="horizontal"
    >
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="login">Login</TabsTrigger>
        <TabsTrigger value="signup">Sign Up</TabsTrigger>
      </TabsList>
      <TabsContent value="login">
        <CustomerLoginForm />
      </TabsContent>
      <TabsContent value="signup">
        <CustomerSignupForm onSignupSuccess={onSignupSuccess} />
      </TabsContent>
    </Tabs>
  );
}
