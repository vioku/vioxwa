// Single source of truth untuk semua storage key.
// Prefix vioxwa: berlaku untuk semua key berikutnya.
export const STORE_PREFIX = 'vioxwa:';

export const BLACKLIST_KEY = `${STORE_PREFIX}blacklist`;
export const CONFIG_KEY = `${STORE_PREFIX}config`;
export const ACTIVITY_KEY = `${STORE_PREFIX}activity`;
export const RULES_KEY = `${STORE_PREFIX}rules`;
export const VARIABLES_KEY = `${STORE_PREFIX}variables`;
export const COOLDOWN_KEY = `${STORE_PREFIX}cooldowns`;
