<h1 align="center">ChequePrintPH</h1>
<p align="center"><b>Professional Cheque Printing Software for the Philippines</b><br>菲律宾专业支票套打软件</p>
<p align="center">
<img alt="Windows" src="https://img.shields.io/badge/Platform-Windows-0078D4?style=flat-square">
<img alt="Standard" src="https://img.shields.io/badge/Standard-V1.7.3-2563EB?style=flat-square">
<img alt="Pro" src="https://img.shields.io/badge/Pro-V2.7.3-9333EA?style=flat-square">
<img alt="Offline" src="https://img.shields.io/badge/Offline-Supported-16A34A?style=flat-square">
</p>
<p align="center">All Philippine Banks · Precision Printing · Offline Access · Bilingual Interface<br>全菲银行支持 · 精准套打 · 离线使用 · 中英双语</p>

[截图](#screens) · [软件下载](#downloads) · [功能对比](#features) · [文件校验](#verification) · [安装说明](#installation) · [全部版本](https://github.com/NinefiveLabs/ChequePrintPH/releases)

<a name="screens"></a>
## Screenshots ｜ 应用截图

**English ｜ 英文界面**

![ChequePrintPH in English](screenshots/en.png)

**简体中文 ｜ Chinese interface**

![支票套打简体中文界面](screenshots/zh-CN.png)

<a name="downloads"></a>
## 📦 Downloads ｜ 软件下载

### 🔵 ChequePrintPH Standard · 标准版 `V1.7.3`

Preview your cheque and fine-tune print alignment before printing.

适用于日常支票打印，支持精准套打、打印预览及位置校准。

| File information / 文件信息 | Details / 详情 |
|---|---|
| File name / 文件名称 | `ChequePrintPH-Setup-V1.7.3.exe` |
| File size / 文件大小 | 309.5 KiB |
| Platform / 运行平台 | Windows |
| Language / 界面语言 | English / 简体中文 |
| Operation / 运行方式 | Offline / 离线使用 |

<p align="center"><a href="https://github.com/NinefiveLabs/ChequePrintPH/releases/download/standard-v1.7.3/ChequePrintPH-Setup-V1.7.3.exe"><img alt="Download for Windows / 立即下载" src="https://img.shields.io/badge/Download_for_Windows-立即下载-2563EB?style=for-the-badge"></a></p>

[Release notes / 更新日志](https://github.com/NinefiveLabs/ChequePrintPH/releases/tag/standard-v1.7.3) · [SHA-256 / 下载校验文件](https://github.com/NinefiveLabs/ChequePrintPH/releases/download/standard-v1.7.3/SHA256.V1.7.3.txt)

**SHA-256 Checksum / 文件校验值**

```text
6cd4533373e68b00f13957d626cf67c368fa16fab66a0609d20f9d7c5385f661
```

### 🟣 ChequePrintPH Pro · 专业版 `V2.7.3`

Pro includes all Standard features, custom fonts, independent text sizes and prefixes and suffixes to help deter alterations.

包含标准版全部功能，可自定义字体、独立调整各字段字号，并设置防篡改前后缀。

| Edition information / 版本信息 | Details / 详情 |
|---|---|
| Edition / 版本 | Pro / 专业版 |
| Platform / 运行平台 | Windows |
| Language / 界面语言 | English / 简体中文 |
| Operation / 运行方式 | Offline / 离线使用 |
| Distribution / 获取方式 | Private download / 专属下载 |

> **Private download / 专属下载**
>
> Contact the publisher for the Pro installer and its SHA-256 checksum.
>
> 请联系发布者获取专业版安装包及对应的 SHA-256 校验值。

[Release notes / 更新日志 →](https://github.com/NinefiveLabs/ChequePrintPH/releases/tag/pro-v2.7.3)

<a name="features"></a>
## ✨ Features ｜ 功能对比

| Features / 功能 | Standard 标准版 | Pro 专业版 |
|---|:---:|:---:|
| All Philippine banks / 支持全菲银行 | ✅ | ✅ |
| Cheque printing / 支票套打 | ✅ | ✅ |
| Print preview / 打印预览 | ✅ | ✅ |
| Alignment calibration / 打印位置校准 | ✅ | ✅ |
| Adjustable layout / 版式调整 | ✅ | ✅ |
| Amount in words / 英文金额自动转换 | ✅ | ✅ |
| Payee management / 收款人管理 | ✅ | ✅ |
| Payee import and export / 收款人名单导入导出 | ✅ | ✅ |
| Crossing lines / 支票划线 | ✅ | ✅ |
| Selective printing / 指定字段打印 | ✅ | ✅ |
| Offline access / 离线使用 | ✅ | ✅ |
| Bilingual interface / 中英双语界面 | ✅ | ✅ |
| Custom fonts / 自定义字体 | — | ✅ |
| Font styles / 自定义字体样式 | — | ✅ |
| Individual font sizes / 独立字号设置 | — | ✅ |
| Security prefixes and suffixes / 防篡改前后缀 | — | ✅ |

## 🏦 Bank Compatibility ｜ 银行兼容性

ChequePrintPH supports cheques from all Philippine banks. Adjust the layout and calibrate each print position to match your cheque.

支持全菲律宾银行支票套打，可根据支票版式灵活调整打印位置并进行精准校准。

<a name="verification"></a>
## 🛡️ File Verification ｜ 文件校验

For Standard V1.7.3, open PowerShell in the download folder and run the following command.

标准版 V1.7.3 用户请在下载目录打开 PowerShell，运行以下命令。

```powershell
Get-FileHash .\ChequePrintPH-Setup-V1.7.3.exe -Algorithm SHA256
```

**Expected SHA-256 / 标准版预期校验值**

```text
6cd4533373e68b00f13957d626cf67c368fa16fab66a0609d20f9d7c5385f661
```

> [!IMPORTANT]
> For Pro, use the file name and checksum supplied by the publisher. If the hashes differ, do not run the installer.
>
> 专业版请使用发布者提供的文件名和校验值。如校验值不一致，请勿运行安装包。

<a name="installation"></a>
## 🔐 Windows Security Notice ｜ Windows 安全提示

### Microsoft Defender SmartScreen

Windows may show **Windows protected your PC** and list the publisher as unknown. Continue only if you trust the publisher, obtained the installer from the official source and verified its SHA-256.

Windows 可能显示 **“Windows 已保护你的电脑”** 和“发布者未知”。请先确认安装包来自官方渠道、校验值完全一致，并且你信任发布者。

| Step | English | 简体中文 |
|---|---|---|
| 01 | Select **More info** to check the file name. | 点击 **更多信息**，核对文件名。 |
| 02 | If you choose to proceed, select **Run anyway** if available. | 确认继续安装后，如有 **仍要运行** 选项，可点击该按钮。 |

### User Account Control (UAC) ｜ 用户账户控制

Windows may request administrator permission during installation.

安装过程中，Windows 可能弹出用户账户控制窗口，请求管理员权限。

> Do you want to allow this app to make changes to your device?
>
> 你要允许此应用对你的设备进行更改吗？

Select **Yes** only if the prompt is for the installer you verified and you intend to grant permission.

确认弹窗对应刚刚校验的安装程序，且同意授权后，点击 **是** 继续安装。

> [!CAUTION]
> A matching hash confirms file integrity. It cannot guarantee software safety.
>
> 校验一致可确认文件与发布版本相符，但不能单独保证软件安全。

## 🖨️ Getting Started ｜ 快速开始

| Step | English | 简体中文 |
|---|---|---|
| 01 | Download the installer | 下载安装包 |
| 02 | Verify the SHA-256 checksum | 校验文件完整性 |
| 03 | Install ChequePrintPH | 安装软件 |
| 04 | Configure the cheque layout | 设置支票版式 |
| 05 | Test on plain paper | 使用普通纸试打 |
| 06 | Calibrate and print your cheque | 校准位置并打印支票 |

> [!TIP]
> Check alignment on plain paper before printing on a cheque.
>
> 首次打印前，请先用普通纸试打，确认位置准确后再放入正式支票。

## 📋 Release History ｜ 版本记录

| Edition / 版本 | Version / 版本号 | Release notes / 更新日志 |
|---|:---:|:---:|
| 🔵 Standard 标准版 | V1.7.3 | [View / 查看](https://github.com/NinefiveLabs/ChequePrintPH/releases/tag/standard-v1.7.3) |
| 🟣 Pro 专业版 | V2.7.3 | [View / 查看](https://github.com/NinefiveLabs/ChequePrintPH/releases/tag/pro-v2.7.3) |

[All releases / 全部版本 →](https://github.com/NinefiveLabs/ChequePrintPH/releases)

---

<p align="center"><b>NinefiveLabs</b><br>Professional Cheque Printing Solutions for the Philippines<br>
<a href="https://github.com/NinefiveLabs">GitHub</a> · <a href="https://github.com/NinefiveLabs/ChequePrintPH">ChequePrintPH</a> · <a href="https://github.com/NinefiveLabs/ChequePrintPH/releases">All Releases</a></p>


