// What an agent is doing, in a few plain words.
const base = (path: unknown): string => String(path ?? '').split('/').filter(Boolean).pop() ?? 'a file'
const host = (url: unknown): string => String(url ?? '').replace(/^https?:\/\/(www\.)?/, '').split('/')[0] || 'the web'

/** One clean line of at most `max` characters. */
export const clip = (text: unknown, max: number): string => {
  const line = String(text ?? '').replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim()
  const chars = [...line]
  return chars.length > max ? `${chars.slice(0, max - 1).join('').trimEnd()}…` : line
}

/** A report's or message's first line of prose, without its Markdown marks. */
export const gist = (text: string): string => {
  const lines = text.split('\n').map(l => l.replace(/^[\s#>*\-|]+/, '').replace(/[*`]/g, '').trim())
  return clip(lines.find(l => /[\p{L}\p{N}]/u.test(l)) ?? '', 110)
}

export const describe = (tool: string, input: Record<string, unknown>): string => {
  switch (tool) {
    case 'Read': return `📖 Reading ${base(input.file_path)}`
    case 'Write': return `✍️ Writing ${base(input.file_path)}`
    case 'Edit': return `✏️ Editing ${base(input.file_path)}`
    case 'NotebookEdit': return `✏️ Editing ${base(input.notebook_path)}`
    case 'Bash': return `💻 ${clip(input.description || input.command, 60)}`
    case 'Grep': return `🔍 Searching for "${clip(input.pattern, 34)}"`
    case 'Glob': return `🗂️ Finding ${clip(input.pattern, 40)}`
    case 'WebSearch': return `🌐 Looking up "${clip(input.query, 40)}"`
    case 'WebFetch': return `🌐 Reading ${host(input.url)}`
    case 'Agent': return `🤝 Delegating: ${clip(input.description, 42)}`
    case 'SendMessage': return `💬 Messaging ${clip(input.to, 30)}`
    case 'Skill': return `🎓 Using the ${clip(input.skill, 34)} skill`
    case 'AskUserQuestion': return '🙋 Asking you a question'
    case 'ToolSearch': return '🧰 Looking for the right tool'
  }
  const short = tool.startsWith('mcp__') ? (tool.split('__').pop() ?? tool) : tool
  return `🔧 ${clip(short.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'), 50)}`
}
