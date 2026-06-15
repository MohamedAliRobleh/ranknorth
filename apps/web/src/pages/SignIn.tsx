import { SignIn } from "@clerk/clerk-react";
import { CenteredLayout } from "@/components/layout/CenteredLayout";

export function SignInPage() {
  return (
    <CenteredLayout>
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" forceRedirectUrl="/" />
    </CenteredLayout>
  );
}
