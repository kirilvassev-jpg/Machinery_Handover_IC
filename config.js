/**
 * Публична конфигурация на приложението (видима в браузъра — без тайни).
 * Тайните (Power Automate URL, service role) са само в Supabase → Edge Functions → Secrets.
 */
const APP_CONFIG = {
  proxyUrl: 'https://wcsdjfsohqanxcppcvvk.supabase.co/functions/v1/ic-proxy',
  appUrl:   'https://kirilvassev-jpg.github.io/Machinery_Handover_IC/',
  msal: {
    clientId: '62029787-9853-404f-9a43-eff6e9762d13',
    tenantId: '0b822811-c53c-4f5e-9444-350c2fb3f935',
  },
};
