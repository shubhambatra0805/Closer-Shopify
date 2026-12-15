import '@shopify/ui-extensions/preact';

interface FreeGiftModeViewProps {
  settings: {
    popupTitle?: string;
    subtitleTop?: string;
    bannerUrl?: string;
    formFieldLabel?: string;
    submitButtonText?: string;
    redirectUrl?: string;
    subtitleBottom?: string;
    socialProofSubtitle?: string;
    freeGiftDescription?: string;
  };
  formValue: string;
  setFormValue: (value: string) => void;
  handleSubmit: () => void;
  submitting: boolean;
}

export function FreeGiftModeView({
  settings,
  formValue,
  setFormValue,
  handleSubmit,
  submitting,
}: FreeGiftModeViewProps) {
  return (
    <>
      <s-stack alignItems="center" gap="base">
        <s-stack alignItems="center" gap="none">
          {settings.popupTitle && <s-heading>{settings.popupTitle}</s-heading>}
          {settings.subtitleTop && (
            <s-text type="small" color="subdued">
              {settings.subtitleTop}
            </s-text>
          )}
        </s-stack>
      </s-stack>

      <s-divider />

      <s-box borderRadius="none" padding="none">
        <s-stack alignItems="center" gap="none">
          <s-image
            src={settings.bannerUrl || 'https://closer-qq8c.vercel.app/give-away-banner.jpg'}
            alt="Free Gift Banner"
            objectFit="cover"
          />
        </s-stack>
      </s-box>

      {settings.freeGiftDescription && (
        <s-stack alignItems="center" gap="small-200">
          <s-text>{settings.freeGiftDescription}</s-text>
        </s-stack>
      )}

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
          inlineSize="fill"
        >
          {settings.submitButtonText || 'Claim Free Gift'}
        </s-button>
        {settings.subtitleBottom && (
          <s-text type="small" color="subdued">
            {settings.subtitleBottom}
          </s-text>
        )}
      </s-stack>
    </>
  );
}
