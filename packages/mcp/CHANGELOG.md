# Changelog

All notable changes to this package will be documented in this file.

## [0.3.0](https://github.com/judexlabs/inquest-mcp/compare/@judexlabs/inquest-mcp@0.2.0...@judexlabs/inquest-mcp@0.3.0) - 2026-12-24

### Features

- **protocol,mcp:** Add PRO_REQUIRED error contract and leak-guard tokens ([172f2f2](https://github.com/judexlabs/inquest-mcp/commit/172f2f2e207ba678fb32e415bee2c5db9667cefb))

### Dependencies

- Updated bundled @judexlabs/inquest-protocol to 0.3.0

## [0.2.0](https://github.com/judexlabs/inquest-mcp/compare/@judexlabs/inquest-mcp@0.1.0...@judexlabs/inquest-mcp@0.2.0) - 2026-12-23

### Features

- **mcp,plugin:** Add SEO/GEO tools, compat guidance, skill docs, and anti-leak guards ([a5d2d84](https://github.com/judexlabs/inquest-mcp/commit/a5d2d8409db443765e34a6c336a7b8896cfcc128))
- **protocol:** Add SEO/GEO audit contracts, public catalog, and formatters ([5fe1d0c](https://github.com/judexlabs/inquest-mcp/commit/5fe1d0c9f94e735505eba625dec3f8d9e8841930))

### Dependencies

- Updated bundled @judexlabs/inquest-protocol to 0.2.0

## [0.1.0] - 2026-12-22

### Bug Fixes

- **mcp:** Sanitize corrupt config warning path in stderr ([8481082](https://github.com/judexlabs/inquest-mcp/commit/8481082808646d957c4962d20489c042c8d8aad7))
- **mcp:** Align pairingLocked guidance and guard runtime configStore I/O ([58199ba](https://github.com/judexlabs/inquest-mcp/commit/58199bab06f27a9ad7cc7daf1b2d4382cd22e05b))
- **mcp:** Sanitize cli stderr errors and document first-pair lock in plugin README ([51de381](https://github.com/judexlabs/inquest-mcp/commit/51de38126814cb8ca0ee8114427d2440fb443419))
- **mcp:** Reject pair and unpair frames from authenticated client sockets ([a59aed4](https://github.com/judexlabs/inquest-mcp/commit/a59aed49208763dcd203e12802d1ce2ad21509e7))
- **mcp:** Share single-pass pairing update helper and avoid persisting ephemeral port ([c157242](https://github.com/judexlabs/inquest-mcp/commit/c1572428d1923d7b0d320efdb0d275f9bf93ed98))
- **packages:** Include MIT LICENSE in @judexlabs/protocol and @judexlabs/mcp tarballs ([3278e40](https://github.com/judexlabs/inquest-mcp/commit/3278e40a1f0f588384bc993a278abd54e1fcb6fc))

### Features

- **mcp,plugin:** Add capabilities, 4 design-spec/review-notes tools, and anti-leak guards ([39bcac5](https://github.com/judexlabs/inquest-mcp/commit/39bcac5356de88cd2937cb8ac8678b0342a92827))
- **mcp:** Auto-initialize bridge config, add --reset-pairing, and update pairing docs ([84e8418](https://github.com/judexlabs/inquest-mcp/commit/84e8418996798a8d07e23d9dec7e7aaf5760aead))
- **mcp:** Implement strict first-pair lock, unpair rotation, and live revocation ([b53aa76](https://github.com/judexlabs/inquest-mcp/commit/b53aa762f9799088b58741d2cdb5b2d0994ead53))
- **mcp:** Add atomic auto-initialized BridgeConfigStore and reset-pairing ([7500889](https://github.com/judexlabs/inquest-mcp/commit/750088938766562a375ed8e66cab9fc980a8466c))
- **mcp,plugin:** Migrate decoupled @judexlabs/mcp, judex skill, and harness manifests ([d03ac08](https://github.com/judexlabs/inquest-mcp/commit/d03ac0899c8395b7c16cfcb5de59d61196b3e06c))

### Refactoring

- **mcp,protocol:** Rename packages, 14 tools, CLI, and plugin to Inquest at 0.1.0 ([085ca24](https://github.com/judexlabs/inquest-mcp/commit/085ca24074fc54b22d8c6e30a685b634999ced52))
- **mcp:** Split bridge config file I/O from store API ([0db1b3d](https://github.com/judexlabs/inquest-mcp/commit/0db1b3d4a6626baccff0c5ca312bd86e3e401ca8))
- **packages:** Rename packages to @judexlabs/browser-extension-protocol and @judexlabs/browser-extension-mcp ([1ea57ed](https://github.com/judexlabs/inquest-mcp/commit/1ea57ed435c8e8676e573f92fa0eef3554610a17))

### Notes

- Renamed from @judexlabs/browser-extension-mcp.
