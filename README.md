# Claude mods

Mods for [Claude Code](https://code.claude.com). Each one lives in its own folder under `mods/`, and you can install just the ones you want.

## Agent office

![The office at sunrise, midday, sunset and night](images/agent-office.png)

See your agents at work in a hand-drawn startup office.

- Each agent walks in when it starts, gets its task from Claude and works at a desk that poofs in.
- Thought bubbles say what each agent is doing.
- Agents that message each other meet at a whiteboard to talk.
- Agents that are waiting rest in the lounge.
- The sky outside follows your computer's clock, from sunrise to a starry night.

### Install

Type this in a Claude Code terminal session:

```
/plugin install agent-office --marketplace crazzeex/claude-mods
```

Answer `y` to add the marketplace, then choose where to install it.

### Use

The office opens by itself in the Claude desktop app. The terminal shows a text list instead of the drawing.

- `/office` opens the office.
- `/office demo` plays a sample day with pretend agents, which use no tokens.

## Licence

[MIT](LICENSE), except the lettering credited below, which keeps its own licence.

## Credits

The lettering is drawn from [Patrick Hand](https://fonts.google.com/specimen/Patrick+Hand) by Patrick Wagesreiter, under the SIL Open Font License 1.1. The licence is in `mods/agent-office/assets/`.
