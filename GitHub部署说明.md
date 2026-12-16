# GitHub Pages 部署说明

当前项目使用腾讯云开发 CloudBase 的 PostgreSQL、身份认证和云存储，只把网页文件发布到 GitHub Pages。

## 部署范围

公网站点只包含：

- `index.html`
- `css/`
- `js/`
- `vendor/`
- `oil-analysis/` 中页面运行所需的页面、样式、脚本和趋势数据

数据库 SQL、验收截图和本地启动脚本不会发布到网站。

## 一次性操作

1. 在 GitHub 创建一个空仓库，建议名称 `wind-om-cloud`。
2. 不要勾选自动创建 README、`.gitignore` 或 License。
3. 把仓库地址发给开发侧，例如：

```text
https://github.com/137332423a-art/wind-om-cloud.git
```

4. 推送代码后，在仓库 `Settings > Pages` 中把 Source 设为 `GitHub Actions`。
5. 等待 Actions 显示部署成功。

公网地址通常为：

```text
https://137332423a-art.github.io/wind-om-cloud/
```

免登录练习模式：

```text
https://137332423a-art.github.io/wind-om-cloud/?demo=1
```

## 已验证的数据架构

- 前端：GitHub Pages
- 登录、数据库和照片：腾讯云开发 CloudBase
- 本地电脑：部署后可以关机
- 数据继续由 RLS 和主账号/从账号权限控制

## 中国大陆访问提示

GitHub Pages 在中国大陆部分网络可能访问较慢或不稳定。正式生产使用更建议部署到腾讯云静态托管，但当前免费方案可以先使用 GitHub Pages。
