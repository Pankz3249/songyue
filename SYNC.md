# 松月棋社 · 跨设备存档

## 玩家怎么用

1. 如果已经在玩，请在原设备、原浏览器和原网址打开游戏。若从本地 HTML 迁到网站，先在原页面的「存档与同步」中点「导出进度」，再去新站导入。本地文件有可能按文件隔离存储，这时请从两款棋各自的大厅分别导出，到新站逐份导入。
2. **还没开云端时**，游戏照常保存在本机。换设备可以用「导出进度」和「导入进度」搬运 JSON 文件。只导入自己导出的文件。导入会替换文件里包含的棋种，请先导出当前进度留底。文件里有暗牌，勿发给对手。
3. **开好云端后**，首次在有进度的设备上输入一个新昵称，点「建档或登录」。创建游戏档案时会复制本机游客进度，两款棋放在同一账号下。它不会创建 GitHub 账号。若昵称已占用，请另选昵称或使用原同步码。
4. 点「复制同步码」，保存到个人密码管理器。新设备在同一站点打开「存档与同步」，直接粘贴整串同步码，点「建档或登录」。同步码已包含昵称。已有云档会自动载入，新设备原来的游客进度分开保留。若另一台设备也有想带来的游客进度，先导出后再登录，按需导入。请在对应棋种大厅选择「继续」。登录状态保留在该浏览器，之后不用反复填。
5. 游戏会在落子、技能结算、选路、购物等存档点先写本机。在线时，首轮变更通常数秒后自动上传，连续行动约每 20 秒合并上传一次。返回大厅会及时尝试上传。切设备前点「立即同步」，看到「已同步」再换。断网、强关、请求限流或手机冻结网页时，最后几步可能只留在原设备。恢复网络后打开原站等它补传，或点「立即同步」。
6. 另一台设备打开页面、切回前台或定时检查时会拉取。不会在对局中途替换棋盘。若看到「云端有更新」，回大厅同步。两端分别修改不同棋种可以合并。同一棋种同时发生更改时，在大厅选择「保留本机并上传」或「使用云端进度」。选择会影响该棋种的所有模式、战绩与解锁。被替换的一份可以从「导出替换前备份」取回，只留最近一次。尽量一次只用一个设备和一个标签页玩。
7. 同步内容包括两款棋各七种本地玩法（含围棋按开局阵型或节奏分别保存的进度）、未完成棋局、抽到的技能、爬塔、生命、经验、解锁及战绩。房间、连接状态、音效和音乐设置只在本机保留。进行中的好友联机请回到原设备继续。

**同步码能读写整份云档。** 只在自己信任的站点输入。共用设备请在同步完成后退出并清除备份文件。若还在登录状态可查看同步码。所有设备都已退出且同步码遗失时，仅凭昵称无法恢复。退出账号会恢复本机游客数据，云档继续保留。

## 站长一次性配置

GitHub Pages 托管网页，Cloudflare Worker 负责验证存档请求并写入独立的 GitHub 私有仓库。不开通 Worker 时，音乐、对局、好友联机、本地自动保存和备份文件仍可使用。不要把密钥写进 HTML、config.js、wrangler.jsonc、公开仓库或 README。

1. 按 README 部署静态游戏。记下来源地址。比如站点是 https://alice.github.io/chess/ ，来源就填 https://alice.github.io ，不含仓库路径或末尾斜杠。若用自定义域名，填写实际 HTTPS 来源。
2. 在 GitHub 建立独立的 **Private** 仓库，例如 alice/songyue-private-saves。勾选初始化 README，确保有默认分支。保留私有状态，避免开启自动构建，允许令牌向默认分支直接提交。不要拿 Pages 源码仓库当存档库。
3. 创建 [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new)，仅选择该存档仓库，授予仓库 Contents 的 Read and write，其他权限保持最小默认范围。到期前在 Worker 更换密钥。
4. 登录 Cloudflare，进入 Workers & Pages，新建一个 Worker。将 sync/worker.mjs 的完整内容放入模块编辑器并部署。在 Worker 的 Settings → Variables and Secrets 添加下表三项并保存部署。首次使用的服务若无配置不会写入仓库。
   
   | 名称 | 类型 | 示例或说明 |
   | --- | --- | --- |
   | SITE_ORIGIN | Text | https://alice.github.io |
   | SAVE_REPO | Text | alice/songyue-private-saves |
   | GH_TOKEN | Secret | 第 3 步创建的令牌，只在此处填写 |

5. 将 Worker 的 HTTPS 根地址填入网页目录的 config.js，例如下面一行。请使用自己的地址，不加 /v1，也不要在此处放任何令牌。提交文件到 Pages 仓库并刷新站点。

   ~~~js
   window.SONGYUE_SYNC = "https://songyue-saves.your-subdomain.workers.dev";
   ~~~

6. 在设备 A 建测试昵称，下几步棋，回大厅点立即同步。在 GitHub 私有仓库默认分支检查 saves 目录有新文件。在设备 B 用同步码登录，核对手数和爬塔层数。再反向测试一次。好友联机功能不依赖这个服务。

### 用命令行部署 Worker

也可以编辑 sync/wrangler.jsonc 中的 SITE_ORIGIN 和 SAVE_REPO，在 sync 目录执行下面命令。此配置额外启用 LIMITER 绑定，限制同一来源 IP 在单个边缘位置每分钟 24 次请求。请使用账号中未与其他服务共用的限流命名空间编号。

~~~sh
npx wrangler login
npx wrangler deploy
npx wrangler secret put GH_TOKEN
~~~

## 使用范围和排查

- 适合个人或少量好友使用。站点允许新昵称注册。来源检查用于浏览器跨域控制，无法代替服务端防滥用措施。若向陌生人开放，请配置限流和注册管控。网页编辑器部署若没有绑定 LIMITER，代码会跳过该限流。GitHub 请求次数和提交频率有配额，自动同步会合并多步。云端单个档案的加密数据上限约 720 KB。超限可先导出文件。
- 浏览器生成随机同步码。游戏数据通过 Web Crypto 的 AES-GCM 在本机加密，服务器负责匹配验证值，GitHub 保存加密文件及版本历史。不要将第三方不可信脚本或网站部署在同一个浏览器来源。能访问浏览器本地数据的人可能读取登录信息。昵称和连接元数据会经过 Worker，注意只使用受信任的站点。
- 想删除云档时，需要由私有库管理员处理文件和历史记录。站点的退出按钮只清除本机账号会话。清理网站数据前请确认已保留同步码且上传成功。
- 配置好后仍显示未连接，请检查页面是否通过 HTTPS 打开，config.js 是否已更新，填的是 Worker 根地址。连接失败先核对 SITE_ORIGIN、域名、令牌权限与有效期、仓库是否私有且有默认分支。不要更换服务地址或清掉旧设备数据来排查，请先导出备份并另存同步码。
- 参考 [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)、[GitHub 仓库内容接口](https://docs.github.com/en/rest/repos/contents)、[请求限制](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)、[Worker 密钥](https://developers.cloudflare.com/workers/configuration/secrets/) 和 [限流配置](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)。
