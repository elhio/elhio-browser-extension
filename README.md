<div align="center">
  <h1>
    <img src="./src/assets/sticker.svg" width="100" alt="Elhio logo"><br>
    Elhio Browser Extension
  </h1>
  <p><em>A browser extension that lets you detect deepfakes and filter unwanted media content right on the webpage with Elhio</em></p>
  <p>
    <a href="https://opensource.org/licenses/Apache-2.0"><img src="https://img.shields.io/badge/License-Apache%202.0-blue.svg" alt="License: Apache 2.0"></a>
    <a href="https://wxt.dev/"><img src="https://img.shields.io/badge/Built%20with-WXT-2b6cb0.svg" alt="Built with WXT"></a>
    <a href="https://github.com/elhio/elhio-browser-extension/fork"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome"></a>
  </p>
</div>

## Features

**🛡️ Multi-Layered Content Moderation:** Automatically checks web images as you browse to find AI-made, violent, or 
sexual content before you see them.

**⚡ Fast Local Inference:** Runs a lightweight AI classification model entirely on-device using ONNX Runtime 
and WebAssembly. To save system resources, choose the Quick check, which reads only the image's C2PA metadata.

**🌐 Closer Check:** Not sure about a local result? Click “Look closer” in the menu on the image, and Elhio 
checks that one image more thoroughly on our servers.

**⚙️ Granular Control:** Toggle specific detection targets (e.g., turn off violence detection but keep AI detection), 
choose how the extension reacts to flagged content (mark, blur, or hide), or skip specific websites.

## Installation

### From Extension Stores

* [Chrome Web Store](https://chrome.google.com/webstore/detail/nmdpakglbpnbdplejkhomkjofhbbafdp)
* [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/guard/)
* [App Store](https://apps.apple.com/app/id6796649912)

### Manual Installation (Unpacked)

If you want to install the latest version manually or test it locally:

1. Download the latest release from the [Releases page](https://github.com/elhio/elhio-browser-extension/releases) or build it from source (see below).
2. **Chrome/Edge/Brave:**
   * Go to `chrome://extensions/`
   * Enable **Developer mode** in the top right corner.
   * Click **Load unpacked** and select the generated `/.output/chrome-mv3` directory.
3. **Firefox:**
   * Go to `about:debugging#/setup`
   * Click **Load Temporary Add-on...**
   * Select the `manifest.json` file inside the `/.output/firefox-mv2` directory.

## Development

This project is built using [WXT](https://wxt.dev/), the Next-gen Web Extension Framework. 

### Prerequisites

* [Node.js](https://nodejs.org/) (v22 or higher recommended)
* `npm`, `yarn`, or `pnpm`

### Setup: Web Extension (Chrome, Firefox)

1. Clone the repository:
    ```bash
    git clone https://github.com/elhio/elhio-browser-extension.git
    cd elhio-browser-extension
    ```
   
2. Copy the example environment file:
    ```bash
    cp .env.example .env
    ```

3. Install dependencies:
    ```bash
    npm install # or yarn install / pnpm install
    ```

4. Start the development server (loads the extension in a fresh browser profile):
    ```bash
    npm run dev
    ```

5. Build for production:
    ```bash
    npm run build
    ```

### Setup: iOS & macOS (Safari)

The extension for Safari ships inside the Elhio app for iOS and macOS, which is developed in a separate repository and
pulls this one in as a submodule. On this side there is only the extension build:

```bash
npm run build:safari   # -> .output/safari-mv2, which the app's Xcode project embeds
```

In Safari the background talks to the app through native messaging (`src/lib/native/`). The settings,
the setup and the session are shared with the app, so the settings and setup pages open the app instead. The app
depends on the message payloads and on the links `elhio://store`, `elhio://extension/settings` and
`elhio://extension/setup`, so treat changes to those as breaking changes for the app.


## Contributing

We welcome contributions! Please note that all contributors must sign our automated CLA. Read more in our 
[Contributing Guide](CONTRIBUTING.md).

## License

This repository and its corresponding browser extension are licensed under the Apache v2.0 (Apache-2.0) - see the 
[LICENSE](https://github.com/elhio/elhio-browser-extension/blob/main/LICENSE) file for details.
