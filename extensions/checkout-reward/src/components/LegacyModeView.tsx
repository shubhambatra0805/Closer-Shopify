import '@shopify/ui-extensions/preact';

interface LegacyModeViewProps {
  settings: {
    popupTitle?: string;
    subtitleTop?: string;
    bannerUrl?: string;
    rulesTitle?: string;
    giveawayRules?: string[];
    formFieldLabel?: string;
    submitButtonText?: string;
    redirectUrl?: string;
    subtitleBottom?: string;
    socialProofSubtitle?: string;
    hideBanner?: boolean;
  };
  formValue: string;
  setFormValue: (value: string) => void;
  handleSubmit: () => void;
  submitting: boolean;
}

export function LegacyModeView({
  settings,
  formValue,
  setFormValue,
  handleSubmit,
  submitting,
}: LegacyModeViewProps) {
  return (
    <>
      <s-stack alignItems="center" gap="base">
        <s-stack alignItems="center" gap="none">
          {settings.popupTitle && <s-heading>{settings.popupTitle}</s-heading>}
          {settings.subtitleTop && (
            <s-box padding="small-200">
              <s-text type="small" color="subdued">
                {settings.subtitleTop}
              </s-text>
            </s-box>
          )}
        </s-stack>

        {settings.bannerUrl && !settings.hideBanner && (
          <s-box padding="small-200">
            <s-image
              src={settings.bannerUrl}
              alt="Banner"
              objectFit="cover"
            />
          </s-box>
        )}
      </s-stack>

      <s-divider />

      <s-stack alignItems="center" gap="small-200">
        {settings.rulesTitle && (
          <s-text type="strong">{settings.rulesTitle}</s-text>
        )}
        <s-stack gap="small-200">
          {(settings.giveawayRules || []).map((rule, index) => (
            <s-stack
              key={`rule-${index}`}
              direction="inline"
              gap="small-200"
              alignItems="start"
            >
              <s-box minInlineSize="28px">
                <s-text type="small" color="subdued">
                  {index + 1}.
                </s-text>
              </s-box>
              <s-text type="small">{rule}</s-text>
            </s-stack>
          ))}
        </s-stack>
      </s-stack>

      <s-divider />

      <s-stack alignItems="center" gap="large-200">
        {settings.formFieldLabel && (
          <s-text-field
            label={settings.formFieldLabel}
            value={formValue}
            onChange={(event) =>
              setFormValue(
                (event.currentTarget as EventTarget & { value: string }).value,
              )
            }
            prefix="@"
          />
        )}
        <s-button
          variant="primary"
          onClick={handleSubmit}
          loading={submitting}
          disabled={submitting}
          href={settings.redirectUrl}
          accessibilityLabel="Submit entry"
          inlineSize="fill"
        >
          {settings.submitButtonText || 'Submit'}
        </s-button>
        {settings.subtitleBottom && (
          <s-box padding="small-200">
            <s-text type="small" color="subdued">
              {settings.subtitleBottom}
            </s-text>
          </s-box>
        )}
        {settings.socialProofSubtitle && (
          <s-box padding="small-200">
            <s-text type="strong">{settings.socialProofSubtitle}</s-text>
          </s-box>
        )}
      </s-stack>
    </>
  );
}
