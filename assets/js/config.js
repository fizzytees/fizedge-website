/*
  FizEdge site settings — the only file you normally need to edit.

  COOLPREZ STATUS
    'in-development'  → "In development" badges, buttons go to the Coolprez page
    'launch-list'     → "Coming soon" badges + email sign-up form on the Coolprez page
    'live'            → "Now open" badges, buttons go to the Coolprez store (set storeUrl)
*/
window.FIZEDGE_CONFIG = {
  coolprez: {
    status: 'live',
    storeUrl: 'https://coolprez.com'   // the Coolprez store (1 Dec 2026)
  },
  // Formspree form that receives contact + launch-list messages (from the old site)
  formEndpoint: 'https://formspree.io/f/mgollpej',
  // Live chat bubble (2 Dec 2026). Messages go to the team's inbox at staff.coolprez.com.
  // enabled: false hides the bubble everywhere.
  chat: {
    enabled: true,
    api: 'https://coolprez.com/api/chat-widget'
  },
  // Monthly design plans (9 Dec 2026): requests join the one queue in the Coolprez admin,
  // tagged fizedge.com, and are answered from afeez@fizedge.com.
  designPlans: {
    api: 'https://coolprez.com/api/design-plans'
  }
};
