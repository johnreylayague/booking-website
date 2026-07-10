"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { CreditCardIcon, LogOutIcon } from "lucide-react";

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [isSaving, setIsSaving] = useState(false);

  // Mock payment methods for demo
  const paymentMethods = [
    { id: "pm1", type: "gcash", last4: "1234", isDefault: true },
    { id: "pm2", type: "card", last4: "5678", brand: "Visa", isDefault: false },
  ];

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateProfile({ name, email, phone });
      toast.success("Profile updated successfully");
    } catch {
      toast.error("Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">Profile</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <div className="rounded-lg border bg-card p-6">
            <h2 className="font-heading text-lg font-semibold">Personal Information</h2>
            <div className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">
                  Phone Number <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  We will use this to contact you about your booking.
                </p>
              </div>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>

          <div className="rounded-lg border bg-card p-6">
            <h2 className="font-heading text-lg font-semibold">Payment Methods</h2>
            <div className="mt-4 space-y-3">
              {paymentMethods.map((method) => (
                <div
                  key={method.id}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div className="flex items-center gap-3">
                    <CreditCardIcon className="size-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium">
                        {method.type === "gcash" ? "GCash" : method.brand}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        **** {method.last4}
                      </p>
                    </div>
                  </div>
                  {method.isDefault && (
                    <span className="text-xs text-muted-foreground">Default</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="rounded-lg border bg-card p-6">
            <h2 className="font-heading text-lg font-semibold">Account</h2>
            <Separator className="my-4" />
            <Button variant="outline" className="w-full" onClick={handleLogout}>
              <LogOutIcon className="mr-2 size-4" />
              Logout
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
