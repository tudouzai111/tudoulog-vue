---
title: 新版 JetBrains 编辑器配置内置 OpenCode
date: 2026-12-16
tags:
  - opencode
  - JetBrains
excerpt: 新版 JetBrains 编辑器可以连接 OpenCode、PI 等等 Harness 工具，但是目前功能还比较简陋等后续更新完善吧
coverImage: public/img/cover/pasted-image-1797392588406.png
updated: 2026-12-16
draft: false
ai: false
---

> 这里用 PyCharm 作为演示

虽然新版IDE内置了opencode、pi等智能体，但是用内置的其实就是在PyCharm的终端里打开了opencode，而不是PyCharm自己的图形化界面接入的，所以这里主要是手动配置智能体，实现用PyCharm的界面但是接入的是opencode，pi等harness同理

编辑 `acp.json` 

![](/public/img/20261216-114540.png)

![](/public/img/20261216-114616.png)

配置 `opencode` 

```json
{
  "agent_servers": {
    "MyOpenCode": {
      "command": "D:\\software\\nodejs\\opencode.cmd",
      "args": ["acp"]
    }
  }
}
```

效果：

![](/public/img/20261216-114750.png)

内置 opencode 的一个好处是可以直接勾选代码询问 ai，不用再在终端当前文件夹下手动打开 opencode 了：

![](/public/img/20261216-114905.png)

缺点是目前这些功能还不完善，也不支持删除会话，看后续会不会更新完善吧
