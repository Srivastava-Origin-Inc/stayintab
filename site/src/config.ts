// Ads stay off (and take no space) until PUBLIC_ADS=true is set at build time,
// which should happen only after ad approval and with a consent tool in place.
export const ADS_ENABLED = import.meta.env.PUBLIC_ADS === 'true';
