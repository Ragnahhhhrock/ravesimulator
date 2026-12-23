// Reports something a visitor did. dist/analytics.js sends it to Google Analytics; without
// that (previews, local copies) it goes nowhere. Never pass names or comment text.
export const track=(name,params={})=>dispatchEvent(new CustomEvent('ravesim:track',{detail:{name,params}}));
