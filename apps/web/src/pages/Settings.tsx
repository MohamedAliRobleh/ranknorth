import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";
import { useMe } from "@/hooks/useApi";
import { usePlans, useBillingAction, useGscStatus } from "@/hooks/useResources";
import { useApi } from "@/hooks/useApi";
import { Button, Badge, Card, PageHeader, Spinner } from "@/components/ui/primitives";
import { setLanguage } from "@/i18n";

export function Settings() {
  const { t, i18n } = useTranslation();
  const { data: me, isLoading } = useMe();
  const { data: plans } = usePlans();
  const billing = useBillingAction();
  const gsc = useGscStatus();
  const { request } = useApi();

  if (isLoading || !me) return <Spinner label={t("common.loading")} />;

  async function startCheckout(plan: string) {
    const { url } = await billing.checkout(plan);
    window.location.href = url;
  }
  async function openPortal() {
    const { url } = await billing.portal();
    window.location.href = url;
  }
  async function connectGsc() {
    const { url } = await request<{ url: string }>("/integrations/gsc/connect");
    window.location.href = url;
  }
  async function disconnectGsc() {
    await request("/integrations/gsc", { method: "DELETE" });
    void gsc.refetch();
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title={t("settings.title")} />

      <div className="space-y-6">
        {/* Organization + status */}
        <Card>
          <h2 className="text-sm font-medium text-text-2">
            {t("settings.organization")}
          </h2>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-lg font-medium">{me.organization.name}</span>
            <Badge
              tone={
                me.organization.subscriptionStatus === "ACTIVE" ? "success" : "warning"
              }
            >
              {t(`status.${me.organization.subscriptionStatus}`)}
            </Badge>
          </div>
          {me.organization.subscriptionStatus === "TRIALING" &&
            me.organization.trialEndsAt && (
              <p className="mt-2 text-sm text-text-2">
                {t("settings.trialEnds")}{" "}
                {new Date(me.organization.trialEndsAt).toLocaleDateString(i18n.language)}
              </p>
            )}
          <div className="mt-4 flex gap-2">
            <Button variant="ghost" onClick={openPortal}>
              {t("settings.manageBilling")}
            </Button>
          </div>
        </Card>

        {/* Language */}
        <Card>
          <h2 className="text-sm font-medium text-text-2">{t("settings.language")}</h2>
          <div className="mt-3 flex gap-2">
            <LangButton active={i18n.language === "fr"} onClick={() => setLanguage("fr")}>
              Français
            </LangButton>
            <LangButton active={i18n.language === "en"} onClick={() => setLanguage("en")}>
              English
            </LangButton>
          </div>
        </Card>

        {/* Google Search Console */}
        <Card>
          <h2 className="text-sm font-medium text-text-2">
            {t("settings.integrations")}
          </h2>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-text-1">Google Search Console</span>
            {gsc.data?.connected ? (
              <div className="flex items-center gap-3">
                <Badge tone="success">{t("settings.gscConnected")}</Badge>
                <Button variant="danger" onClick={disconnectGsc}>
                  {t("settings.gscDisconnect")}
                </Button>
              </div>
            ) : (
              <Button onClick={connectGsc}>{t("settings.gscConnect")}</Button>
            )}
          </div>
        </Card>

        {/* Plans */}
        <Card>
          <h2 className="text-sm font-medium text-text-2">{t("settings.plan")}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {plans?.map((p) => {
              const current = p.plan === me.organization.plan;
              return (
                <div
                  key={p.plan}
                  className={`rounded-xl border p-4 ${
                    current ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <p className="font-medium">{p.plan}</p>
                  <p className="mt-1 font-mono text-2xl">
                    {p.priceMonthly}$
                    <span className="text-sm text-text-2">{t("plans.perMonth")}</span>
                  </p>
                  <ul className="mt-3 space-y-1 text-xs text-text-2">
                    <li>
                      {p.maxProjects} {t("plans.sites")}
                    </li>
                    <li>
                      {p.maxKeywords} {t("plans.keywords")}
                    </li>
                    <li>
                      {p.maxUsers ?? t("plans.unlimited")} {t("plans.users")}
                    </li>
                    {p.pdfReports && (
                      <li className="flex items-center gap-1">
                        <Check size={12} />
                        {t("plans.pdfReports")}
                      </li>
                    )}
                    {p.whiteLabel && (
                      <li className="flex items-center gap-1">
                        <Check size={12} />
                        {t("plans.whiteLabel")}
                      </li>
                    )}
                  </ul>
                  <div className="mt-4">
                    {current ? (
                      <Badge tone="primary">{t("plans.current")}</Badge>
                    ) : (
                      <Button onClick={() => startCheckout(p.plan)} className="w-full">
                        {t("plans.choose")}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}

function LangButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg border px-4 py-2 text-sm ${
        active ? "border-primary bg-primary/10 text-text-1" : "border-border text-text-2"
      }`}
    >
      {children}
    </button>
  );
}
