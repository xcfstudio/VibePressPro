declare module 'turndown-plugin-gfm' {
  import TurndownService = require('turndown');
  const gfm: TurndownService.Plugin;
  const tables: TurndownService.Plugin;
  const strikethrough: TurndownService.Plugin;
  const taskListItems: TurndownService.Plugin;
  export { gfm, tables, strikethrough, taskListItems };
}