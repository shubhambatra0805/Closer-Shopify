import '@shopify/ui-extensions/preact';

interface SubmittedViewProps {
  settings: {
    submittedTitle?: string;
    submittedSubtitle?: string;
    submittedCountdownText?: string;
    submittedFollowInstruction?: string;
    followButtonText?: string;
    redirectUrl?: string;
    couponCode?: string;
    couponCodeTitle?: string;
  };
  remainingMs: number;
  mode?: string;
}

export function SubmittedView({ settings, remainingMs, mode }: SubmittedViewProps) {
  return (
    <s-stack alignItems="center" gap="base">
      <s-heading>{settings.submittedTitle || '🎉 Entry Submitted!'}</s-heading>

      <s-text>
        {settings.submittedSubtitle || 'Thank you for entering! Good luck! 🍀'}
      </s-text>

      <s-divider />

      {mode === 'coupon-code' ? (
        settings.couponCode ? (
          <s-stack alignItems="center" gap="small-200">
            <s-text type="strong">
              {settings.couponCodeTitle || '🎁 Your Coupon Code'}
            </s-text>
            <s-box
              background="subdued"
              border="base base dashed"
              borderRadius="base"
              padding="base"
            >
              <s-text type="strong">{settings.couponCode}</s-text>
            </s-box>
            <s-text type="small" color="subdued">
              Copy this code and apply at checkout
            </s-text>
          </s-stack>
        ) : (
          <s-text type="small" color="subdued">
            No coupon code configured
          </s-text>
        )
      ) : (
        <s-stack alignItems="center" gap="small-200">
          <s-text>
            {settings.submittedCountdownText || 'Winner announced in'}
          </s-text>
          <s-text type="strong">
            {(() => {
              const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
              const hours = Math.floor(
                (remainingMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
              );
              return `${days}d : ${hours}h`;
            })()}
          </s-text>
        </s-stack>
      )}

      <s-divider />

      <s-stack alignItems="center" gap="small-200">
        <s-text type="small" color="subdued">
          {settings.submittedFollowInstruction ||
            'Follow us on Instagram for updates!'}
        </s-text>
        {settings.redirectUrl && (
          <s-button href={settings.redirectUrl} variant="secondary">
            {settings.followButtonText || 'Follow Us on Instagram'}
          </s-button>
        )}
      </s-stack>
    </s-stack>
  );
}
