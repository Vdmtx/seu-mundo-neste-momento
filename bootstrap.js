/* Inicialização segura de medição e consentimento. */
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  window.smnmInstallPrompt=event;
  window.dispatchEvent(new Event('smnm-install-ready'));
});
let initialTheme = 'dark';
try { if (localStorage.getItem('site-theme') === 'light') initialTheme = 'light'; } catch { /* armazenamento pode estar desativado */ }
document.documentElement.dataset.theme = initialTheme;
document.documentElement.style.colorScheme = initialTheme;

window.dataLayer = window.dataLayer || [];
window.gtag = function gtag() { window.dataLayer.push(arguments); };
let analyticsLoaded = false;
const analyticsLandingURL=location.href;

gtag('consent', 'default', {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  wait_for_update: 500
});

// Explicit QA mode is scoped to this tab. No test traffic reaches GA4.
const smnmTestMode = (() => {
  const flag = new URLSearchParams(location.search).get('teste');
  try {
    if (flag === '1') sessionStorage.setItem('smnm-test', '1');
    if (flag === '0') sessionStorage.removeItem('smnm-test');
    return sessionStorage.getItem('smnm-test') === '1';
  } catch { return flag === '1'; }
})();
function smnmTrack(key) {
  if (analyticsLoaded && !smnmTestMode && /^[a-z_]{1,34}$/.test(key)) {
    try { gtag('event', 'smnm_' + key); } catch { /* Measurement is optional. */ }
  }
}
function smnmShareURL(id) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('event', id);
  url.searchParams.set('utm_source', 'smnm');
  url.searchParams.set('utm_medium', 'share');
  url.searchParams.set('utm_campaign', 'evento');
  return url.href;
}
function loadAnalytics() {
  if (analyticsLoaded || smnmTestMode) return;
  analyticsLoaded = true;
  gtag('consent', 'update', { analytics_storage: 'granted' });
  gtag('js', new Date());
  gtag('config', 'G-3BHTT4DGNX', { send_page_view: true, page_location: analyticsLandingURL });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=G-3BHTT4DGNX';
  document.head.append(script);
}

try { if (localStorage.getItem('analytics-consent') === 'granted') loadAnalytics(); } catch { /* armazenamento pode estar desativado */ }

window.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('analytics-consent');
  if (smnmTestMode) {
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.textContent = 'Teste sem Analytics · Sair';
    exit.style.cssText = 'position:fixed;top:4px;left:50%;transform:translateX(-50%);z-index:99999;padding:8px;background:#123;color:white;border-radius:8px';
    exit.onclick = () => {
      const url = new URL(location.href);
      url.searchParams.set('teste','0');
      location.replace(url.href);
    };
    document.body.append(exit);
    return;
  }
  if (!box) return;
  let choice = null;
  try { choice = localStorage.getItem('analytics-consent'); } catch { /* armazenamento pode estar desativado */ }
  if (!choice) box.hidden = false;

  document.getElementById('analytics-accept').onclick = () => {
    try { localStorage.setItem('analytics-consent', 'granted'); } catch { /* armazenamento pode estar desativado */ }
    loadAnalytics();
    box.hidden = true;
  };

  document.getElementById('analytics-reject').onclick = () => {
    try { localStorage.setItem('analytics-consent', 'denied'); } catch { /* armazenamento pode estar desativado */ }
    gtag('consent', 'update', { analytics_storage: 'denied' });
    box.hidden = true;
  };
});
