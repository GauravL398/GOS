// A tiny shared hub so feature files can ask for a re-render or navigation
// without importing main.js (avoids circular imports). main.js fills these in.
export const app = {
  tab: 'status',
  render() { },
  renderHeader() { },
  go(tab) { },
  checkAch() { },
  syncSoon() { },
  syncNow() { }
};
