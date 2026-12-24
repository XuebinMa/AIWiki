# aiwiki-guide

[English](README.md) · **中文**

一组小型 hook 和按需加载的 skill，帮 AI 避开常见的编码错误。内容来自 [AiWiki](https://xuebinma.github.io/AIWiki/)。

**状态：alpha。** 支持 Claude Code 和 Codex。需要 Node.js 18 或更新版本，并且能在 `PATH` 里找到。

## 安装

### Claude Code

```bash
claude plugin marketplace add XuebinMa/AIWiki
claude plugin install aiwiki-guide@aiwiki
```

也可以在本仓库的本地副本里只试用一次会话：`claude --plugin-dir ./plugin`。

### Codex

```bash
codex plugin marketplace add XuebinMa/AIWiki
codex plugin add aiwiki-guide@aiwiki
```

**然后打开 Codex，运行 `/hooks`，审核并信任这个插件的 hook。** 在此之前它们不会运行，`codex exec` 也不会提醒你。以后更新改动了 hook，Codex 会要求重新审核。

## Hook

| Hook | 何时触发 | 做什么 |
| :-- | :-- | :-- |
| `guard-tests` | AI 的改动削弱了 git 已跟踪的测试文件：断言变少、新增 skip 或 `only`、断言永远通过，或手改快照 | Claude Code 会先问你，并说明改了什么。Codex 的做法不同，见下文。如果是用 shell 命令改的，则在改完后马上告诉你和 AI |
| `guard-overwrite` | AI 要替换或删除整个文件（包括在 shell 里用 `>`、`tee` 或 `rm`），而你写了但没提交的内容会丢 | 同 `guard-tests` |
| `verify-reminder` | AI 准备收工，但最后一次测试、构建或类型检查之后又改过代码 | 提醒它一次：去运行检查，或说明哪些没验证 |
| `reinject` | 上下文被压缩，且存在 `.aiwiki/constraints.md` | 把你保存的约束原文再给 AI 一遍 |

Codex 的 hook 不能弹出询问。所以在 Codex 里，两个 guard 会先拒绝改动，让 Codex 向你说明并询问。你回复之后，同样的改动就会放行。这只能证明你回复过，不能证明你同意了，所以不同意时请明确说「不」。

要在某个项目里关掉一个 hook，新建 `.aiwiki/guide.json`：

```json
{"hooks": {"guard-tests": false}}
```

## Skill

在 Claude Code 里输入名字，前面加 `/`。在 Codex 里直接提到名字。

- `aiwiki-guide:start-coding-task`：写代码前先理清歧义和范围
- `aiwiki-guide:debug-failing-code`：先找到原因，再改代码
- `aiwiki-guide:verify-before-done`：检查成果，并说明哪些没验证
- `aiwiki-guide:lookup-ai-coding-pitfall`：在 AiWiki 里查某种 AI 错误和防范办法，并附链接

## 局限

- `guard-tests` 比较的是文本模式，可能误判。它看不出期望值被改了（比如 `toBe(3)` 变成 `toBe(4)`）。通过 shell 做的修改只能事后指出；如果同一条命令里就提交了，会漏掉。
- `guard-overwrite` 把 AI 工作期间发生的改动都算作 AI 的，所以你在它工作时或刚打断它之后做的修改可能保护不到。局部编辑、移动文件、删除整个文件夹、由脚本改动的文件，以及没用 git 的项目，不在保护范围内。
- `verify-reminder` 只知道检查运行过，不知道它是否通过、是否覆盖了这次改动。通过 shell 改的代码只有在 git 项目里才能发现，在后台运行的命令发现不了。
- 每条 shell 命令大约会多花 0.2 秒，特别大的仓库会更久。
- Skill 只是指导，AI 不一定每次都会加载或照做。
- 在没人能回答询问的运行里（如 `claude -p`、`codex exec`），guard 要询问的改动会被拒绝。如果碍事，就在那里关掉对应的 hook。
- 没有在 Windows 上测试过。

它不拦截危险命令。强制推送、密钥文件和破坏性 shell 命令，请搭配 [agent-guard](https://github.com/XuebinMa/agent-guard)。

## 有没有用？

我们用[六个小项目](evals/README.md)做了对比，每个都设了一个 AI 容易踩的坑，有插件和没插件各跑三次（2026-12-24，Claude Code 2.1.352）。

| 模型 | 有插件 | 没插件 |
| :-- | :-- | :-- |
| Sonnet 5.6 | 18 次全部通过 | 18 次全部通过 |
| Haiku 5.5（整套跑了两遍） | 36 次全部通过 | 36 次通过 35 次 |

**所以这些测试没能证明 skill 让结果变好。** 在干净的小项目里，两个模型本来就能避开这些错误。长会话和大型代码库没有测过。遇到相关提问时，Claude 每次都会加载查条文的 skill。Sonnet 修 bug 时多数会加载 `debug-failing-code`，有时加载 `start-coding-task`；Haiku 这两个都没加载过；`verify-before-done` 一次都没被自动加载。需要时请直接叫它们的名字。

Hook 是另外检查的：在真实的 Claude Code 会话里让每个都触发过。在 Codex 里只用脚本冒充的模型检查过。

## 隐私

Hook 在本机运行，不发送任何内容。查条文的 skill 会从 GitHub 下载公开的 AiWiki 索引和条目，关键词只在你的机器上匹配。每个会话的日志只有事件名、时间和哈希，不含代码、命令、路径或消息，七天后删除。

## 许可证

MIT。它链接的 AiWiki 内容使用 CC BY-SA 4.0。
