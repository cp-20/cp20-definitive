// Google Analytics 4, put in every built page by prerender.ts. gtag.js (about 130 kB) is fetched
// only once the page has loaded and the browser is idle, so it takes nothing from the first paint
// or from hydration; until then the calls wait in dataLayer. Page views are sent by hand: the first
// one at once, then one after each in-app navigation (navigation.ts dispatches cp20:navigation
// once the page and its title have changed). GA's own "page changes based on browser history
// events" is off in the property, or it would count them twice, with the previous page's title.
// Only on the site itself: not on localhost or a preview address.

/** The GA4 web stream's measurement ID. */
export const GA_MEASUREMENT_ID = 'G-XXXXXXXXXX';
/** The host the page views are counted on. */
export const GA_HOST = 'cp20.dev';

/** The inline script and nothing else: no <script src> in the head to wait for. */
export function analyticsHead(id = GA_MEASUREMENT_ID, host = GA_HOST) {
  const script = `(()=>{if(location.hostname!==${JSON.stringify(host)})return;const w=window;w.dataLayer=w.dataLayer||[];const g=w.gtag=function(){w.dataLayer.push(arguments)};g('js',new Date());g('config',${JSON.stringify(id)},{send_page_view:false});const v=()=>g('event','page_view',{page_location:location.href,page_title:document.title});v();document.addEventListener('cp20:navigation',v);const l=()=>{const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+${JSON.stringify(id)};document.head.append(s)};const i=()=>('requestIdleCallback'in w?requestIdleCallback(l,{timeout:4000}):setTimeout(l,1500));document.readyState==='complete'?i():addEventListener('load',i,{once:true})})();`;
  return `<script>${script}</script>`;
}
