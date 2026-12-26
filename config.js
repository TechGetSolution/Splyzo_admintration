'use strict';
/* ============================================================
   Splyzo Admin Dashboard — Backend address config (ek hi jagah)
   ------------------------------------------------------------
   Backend ka default address yahan hai.
   Backend dusre computer / server par ho to sirf ye line badlo, e.g.:
     API_BASE_URL: 'http://192.168.1.10:4000/api/v1'   (same Wi-Fi wala computer)
     API_BASE_URL: 'https://api.splyzo.example/api/v1' (live server)
   Note: login screen aur Settings page par bhi API URL badal sakte ho —
   wahan badla hua address browser mein save ho jata hai aur is default
   se upar (priority) rehta hai. Wapas default par aana ho to browser
   ka site data / localStorage clear karo.
   ============================================================ */
window.SPLYZO_CONFIG = {
  API_BASE_URL: 'http://localhost:4000/api/v1',
};
