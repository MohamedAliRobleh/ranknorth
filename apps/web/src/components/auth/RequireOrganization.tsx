// Onboarding gate. A signed-in user with no active organization is prompted to
// create one (Clerk handles creation; our webhook provisions the tenant + the
// 14-day trial in the database). Once an org is active, children render.

import type { ReactNode } from "react";
import { useOrganization } from "@clerk/clerk-react";
import { CreateOrganization } from "@clerk/clerk-react";
import { CenteredLayout } from "@/components/layout/CenteredLayout";

export function RequireOrganization({ children }: { children: ReactNode }) {
  const { organization, isLoaded } = useOrganization();

  if (!isLoaded) {
    return (
      <CenteredLayout>
        <p className="text-text-2">Chargement…</p>
      </CenteredLayout>
    );
  }

  if (!organization) {
    return (
      <CenteredLayout>
        <div className="text-center">
          <h2 className="text-xl font-medium">Créez votre espace de travail</h2>
          <p className="mt-2 max-w-sm text-sm text-text-2">
            Commencez votre essai gratuit de 14 jours. Vous pourrez inviter votre équipe
            ensuite.
          </p>
        </div>
        <CreateOrganization
          routing="hash"
          afterCreateOrganizationUrl="/"
          skipInvitationScreen
        />
      </CenteredLayout>
    );
  }

  return <>{children}</>;
}
