# V6 水果/软物拟音补充素材

五条均来自 **真实物品录音**，未使用人体受击录音、性相关素材、音乐或生成振荡器。素材页逐项核对为 Creative Commons 0，可改编、商用、随源码分发：[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)。下载原作者公开的 HQ MP3 试听副本，不须登录取得原始 WAV。原始公开副本与网页快照保存在 `source/`（项目集成仅需下方 5 个 MP3 与授权信息）。

| 成品文件 | 实际素材及作者 | 剪切及说明 |
|---|---|---|
| `slap-1.mp3` | lolamadeus [Watermelon_Splat1](https://freesound.org/people/lolamadeus/sounds/159655/), OwlStorm [Fruit Impact 2](https://freesound.org/people/OwlStorm/sounds/209015/) | 真西瓜捏压拍击录音 0.14596s 起 + 苹果撞厨房台面 0.03741s 起；0.295s，脆湿果肉+干净软实的撞击 |
| `slap-2.mp3` | lolamadeus [Watermelon_Splat3](https://freesound.org/people/lolamadeus/sounds/159663/), Koime Matsuchiya [Soft Impact – Pillow Hit](https://freesound.org/people/KoimeMatsuchiya/sounds/872227/) | 真西瓜 0.12594s 起 + 枕头拟音 0.08803s 起；0.310s，轻微果肉声+较柔的本体响 |
| `slap-3.mp3` | lolamadeus [Watermelon_Splat5](https://freesound.org/people/lolamadeus/sounds/159661/), saturdaysoundguy [Medium Pillow Hit](https://freesound.org/people/saturdaysoundguy/sounds/388031/) | 真西瓜 0.24669s 起 + 木棒击枕头 0.38868s 起；0.330s，较重的软物拍击 |
| `swish.mp3` | qubodup [Swosh / Whoosh / Air Cut](https://freesound.org/people/qubodup/sounds/60030/) | Zoom H2 录竹棒挥过空气，0.02955s 起、保留挥舞和瞬态，0.280s，建议接触前播放 |
| `soft-thud.mp3` | Koime Matsuchiya [Soft Impact – Pillow Hit](https://freesound.org/people/KoimeMatsuchiya/sounds/872227/), OwlStorm [Fruit Impact 2](https://freesound.org/people/OwlStorm/sounds/209015/) | 实录枕头 0.088s 起 + 苹果 0.03744s 起，0.280s；未叠加湿果肉，适合轻拍 |

所有音效 44.1kHz 立体声 MP3 128kbps；短渐入/渐出、温和高低通和峰值压缩、按 RMS 匹配三种 slap 的相对音量。可随机择一变体，仅在碰撞帧触发，防止连续打击显得重复。swish 不作为命中声音播放。单独使用时适度增益，避免多音轨叠加削波。

验证：实际文件均通过 FFmpeg 解码，得到 0.280–0.330s 的单次短音效，未削波。原始来源网页及未修改公开音频副本均保留。此环境仍没有音频监听输入，无法承诺主观听感，需实机或耳机确认。

## V2 新增 CC0 音效
逐个核对 Freesound 原始页面的 Creative Commons 0 标记；取公开 HQ MP3 监听副本并做短截取、轻微渐入渐出及电平限制，未生成替代音效。来源：
- sip.mp3: morganjbryan [Slurp - 22x07x27.mp3](https://freesound.org/people/morganjbryan/sounds/676379/)（饮茶吸汤声，5.80s起 .54s）
- sip2.mp3: florianreichelt [slurp and swallow](https://freesound.org/people/florianreichelt/sounds/447384/)（实录吸汤/吞咽，3.32s起 .59s）
- drip.mp3: Elfman-Rox [Water drop](https://freesound.org/people/Elfman-Rox/sounds/156907/)（0.14s起 .20s）
- bubble.mp3: xUMR [bubbles.loop.ogg](https://freesound.org/people/xUMR/sounds/478652/)（真实水中吹泡声，0.15s起 .75s）
- pop.mp3: GeorgeDiamond [Small Bottle Pop.wav](https://freesound.org/people/-GeorgeDiamond-/sounds/578640/)（瓶盖弹开录音，用作破皮/气泡破裂，0.05s起 .27s）
均通过FFmpeg解码检查。音色为公开实录源截取，非AI合成，需用户实机试听主观效果。

## 抖音小站推荐流版

- `press.mp3` 现采用 Sound 单独生成的蒸面皮按压与松开拟音，裁掉前后的空白，并做轻微滤波与淡化。
- `sip-air.mp3` 取自上述 CC0 `sip.mp3`，截取起音并做滤波、淡出，用于尚未对准破口时的吸气声。喝到汤使用原有两条吸汤音效。
