// Google Analytics for this site's own property. The Measurement ID comes from the Worker
// (GA_MEASUREMENT_ID, set at deploy), so previews and local copies are never tracked.
try{
 const r=await fetch('/api/analytics');
 const {id}=r.ok?await r.json():{};
 if(/^G-[A-Z0-9]+$/.test(id||'')){
  // Cloudflare's tag gateway may already have added gtag for the main 30 Products 30 Days property.
  window.dataLayer=window.dataLayer||[];
  window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
  window.gtag('js',new Date());
  window.gtag('config',id);
  const s=document.createElement('script');
  s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;
  document.head.append(s);
 }
}catch{}
