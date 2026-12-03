import React, { useEffect, useRef } from 'react';

declare global {
  interface Window {
    hcaptcha?: {
      render: (container: HTMLElement, params: Record<string, any>) => string | number;
      reset: (widgetId?: string | number) => void;
    };
  }
}

export const hcaptchaSiteKey = (
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_HCAPTCHA_SITE_KEY) ||
  ''
).trim();

interface HCaptchaWidgetProps {
  onVerify: (token: string) => void;
  onExpire?: () => void;
  resetTrigger?: number;
}

export const HCaptchaWidget: React.FC<HCaptchaWidgetProps> = ({
  onVerify,
  onExpire,
  resetTrigger = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | number | null>(null);

  useEffect(() => {
    if (!hcaptchaSiteKey || !containerRef.current) return;

    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.hcaptcha) return;
      if (widgetIdRef.current !== null) return;
      widgetIdRef.current = window.hcaptcha.render(containerRef.current, {
        sitekey: hcaptchaSiteKey,
        callback: (token: string) => onVerify(token),
        'expired-callback': () => {
          onVerify('');
          onExpire?.();
        },
        'error-callback': () => {
          onVerify('');
        },
      });
    };

    if (window.hcaptcha) {
      renderWidget();
    } else {
      const existingScript = document.querySelector('script[src*="js.hcaptcha.com"]');
      if (!existingScript) {
        const script = document.createElement('script');
        script.src = 'https://js.hcaptcha.com/1/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else {
        existingScript.addEventListener('load', renderWidget);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [onVerify, onExpire]);

  useEffect(() => {
    if (resetTrigger > 0 && widgetIdRef.current !== null && window.hcaptcha) {
      window.hcaptcha.reset(widgetIdRef.current);
    }
  }, [resetTrigger]);

  if (!hcaptchaSiteKey) return null;

  return (
    <div className="flex justify-center py-1">
      <div ref={containerRef} />
    </div>
  );
};
