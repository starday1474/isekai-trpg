// state/hooks.js — the only channel from engine/state back to the UI.
// engine/ and state/ never touch the DOM; they call hooks.render() / hooks.toast() / hooks.isGM() / hooks.saved().
// The UI layer installs the real implementations once at startup (see app.js).
export const hooks={
  render(){},            // redraw the screen
  toast(){},             // short notice to the table
  isGM(){return false},  // is the current viewer the GM?
  saved(){}              // autosave finished (ok: boolean)
};
export function installHooks(impl){Object.assign(hooks,impl)}
