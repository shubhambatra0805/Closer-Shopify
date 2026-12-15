import '@shopify/ui-extensions/preact';

interface BasicModeViewProps {
  settings: {
    popupTitle?: string;
    subtitleTop?: string;
    bannerUrl?: string;
  };
}

export function BasicModeView({ settings }: BasicModeViewProps) {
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
            alt="Banner"
            objectFit="cover"
          />
        </s-stack>
      </s-box>
    </>
  );
}
