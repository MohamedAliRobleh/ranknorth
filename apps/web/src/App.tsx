// Top-level routing + auth gating.
//   /sign-in, /sign-up  -> public Clerk auth pages
//   everything else      -> requires a signed-in user AND an active organization
//
// The full dashboard pages land in Phase 6; for now the shell proves the
// auth + tenant + onboarding flow end-to-end.

import { Routes, Route, Navigate } from "react-router-dom";
import { SignedIn, SignedOut, RedirectToSignIn } from "@clerk/clerk-react";
import { SignInPage } from "@/pages/SignIn";
import { SignUpPage } from "@/pages/SignUp";
import { RequireOrganization } from "@/components/auth/RequireOrganization";
import { AppShell } from "@/components/layout/AppShell";
import { Dashboard } from "@/pages/Dashboard";
import { Keywords } from "@/pages/Keywords";
import { Audit } from "@/pages/Audit";
import { Reports } from "@/pages/Reports";
import { Settings } from "@/pages/Settings";

export default function App() {
  return (
    <Routes>
      <Route path="/sign-in/*" element={<SignInPage />} />
      <Route path="/sign-up/*" element={<SignUpPage />} />

      <Route
        path="/*"
        element={
          <>
            <SignedIn>
              <RequireOrganization>
                <AppShell>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/keywords" element={<Keywords />} />
                    <Route path="/audit" element={<Audit />} />
                    <Route path="/reports" element={<Reports />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </AppShell>
              </RequireOrganization>
            </SignedIn>
            <SignedOut>
              <RedirectToSignIn />
            </SignedOut>
          </>
        }
      />
    </Routes>
  );
}
