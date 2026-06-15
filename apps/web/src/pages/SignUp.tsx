import { SignUp } from "@clerk/clerk-react";
import { CenteredLayout } from "@/components/layout/CenteredLayout";

export function SignUpPage() {
  return (
    <CenteredLayout>
      <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" forceRedirectUrl="/" />
    </CenteredLayout>
  );
}
