#!/usr/bin/env node
/* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
import { build as builder } from 'electron-builder'
import { execFileSync } from 'node:child_process'
import * as vars from './vars.mjs'

const isTag = (process.env.GITHUB_REF || '').startsWith('refs/tags/')

process.env.ARCH = process.env.ARCH || process.arch

if (process.env.GITHUB_HEAD_REF) {
    delete process.env.CSC_LINK
    delete process.env.CSC_KEY_PASSWORD
    process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'
}

process.env.APPLE_ID ??= process.env.APPSTORE_USERNAME
process.env.APPLE_APP_SPECIFIC_PASSWORD ??= process.env.APPSTORE_PASSWORD

const buildOptions = {
    mac: ['dmg', 'zip'],
    x64: process.env.ARCH === 'x86_64',
    arm64: process.env.ARCH === 'arm64',
    config: {
        extraMetadata: {
            version: vars.version,
            teamId: process.env.APPLE_TEAM_ID,
        },
        forceCodeSigning: !!process.env.CSC_LINK,
        mac: {
            // macOS 26 rejects the unsigned Electron Framework at launch with
            // "CODESIGNING / Invalid Page". Use a local ad-hoc signature when
            // no Developer ID certificate is available. CI/release builds
            // with CSC_LINK continue to use the configured Apple identity.
            identity: process.env.CSC_LINK ? undefined : null,
            hardenedRuntime: !!process.env.CSC_LINK,
            notarize: !!process.env.APPLE_TEAM_ID,
        },
        npmRebuild: process.env.ARCH !== 'arm64',
        publish: process.env.KEYGEN_TOKEN ? [
            vars.keygenConfig,
            {
                provider: 'github',
                channel: `latest-${process.env.ARCH}`,
            },
        ] : undefined,
    },
    publish: (process.env.KEYGEN_TOKEN && isTag) ? 'always' : 'never',
}

async function build () {
    if (process.env.CSC_LINK) {
        await builder(buildOptions)
        return
    }

    // Build the app directory first, then sign it before electron-builder
    // creates archives. macOS 26 can reject an unsigned Electron Framework
    // lazily at startup with "CODESIGNING / Invalid Page".
    const appPath = `dist/mac-${process.env.ARCH}/Tabby.app`
    await builder({ ...buildOptions, dir: true, mac: [] })
    execFileSync('/usr/bin/codesign', ['--force', '--deep', '--sign', '-', appPath], {
        stdio: 'inherit',
    })
    await builder({ ...buildOptions, prepackaged: appPath })
}

build().catch(e => {
    console.error(e)
    process.exit(1)
})
