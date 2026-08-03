"use client";

import { useState } from "react";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { CustomerLoginForm } from "./customer-login-form";
import { CustomerSignupForm } from "./customer-signup-form";

type AuthTab = "login" | "signup";

/**
 * Tab shell for the customer auth page. Owns the active tab so the signup
 * form can switch back to Login on a successful account creation (since
 * `autoSignIn: false` in lib/auth.ts requires the user to sign in separately).
 */
export function CustomerAuthTabs() {
  const [tab, setTab] = useState<AuthTab>("login");

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setTab(value as AuthTab)}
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
        <CustomerSignupForm onSignupSuccess={() => setTab("login")} />
      </TabsContent>
    </Tabs>
  );
}