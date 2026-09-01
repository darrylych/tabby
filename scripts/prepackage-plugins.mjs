#!/usr/bin/env node
import { rebuild } from '@electron/rebuild'
import sh from 'shelljs'
import path from 'node:path'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import * as vars from './vars.mjs'
import log from 'npmlog'

import * as url from 'url'
const __dirname = url.fileURLToPath(new URL('.', import.meta.url))

const localYarn = path.resolve(__dirname, '../node_modules/.bin/yarn')
const yarnCommand = fs.existsSync(localYarn)
    ? [localYarn]
    : spawnSync('yarn', ['--version'], { stdio: 'ignore' }).status === 0
        ? ['yarn']
        : ['npx', '--yes', 'yarn@1.22.22']

function runYarn (args) {
    const result = spawnSync(yarnCommand[0], [...yarnCommand.slice(1), ...args], {
        stdio: 'inherit',
    })
    if (result.error) {
        throw result.error
    }
    if (result.status !== 0) {
        throw new Error(`Yarn exited with status ${result.status}`)
    }
}

let target = path.resolve(__dirname, '../builtin-plugins')
sh.mkdir('-p', target)
fs.writeFileSync(path.join(target, 'package.json'), '{}')
sh.cd(target)
for (const plugin of vars.builtinPlugins) {
    if (plugin === 'tabby-web') {
        continue
    }
    log.info('install', plugin)
    sh.cp('-r', path.join('..', plugin), '.')
    sh.rm('-rf', path.join(plugin, 'node_modules'))
    sh.cd(plugin)
    runYarn(['install', '--force', '--production'])


    log.info('rebuild', 'native')
    if (fs.existsSync('node_modules')) {
        await rebuild({
            buildPath: path.resolve('.'),
            electronVersion: vars.electronVersion,
            arch: process.env.ARCH ?? process.arch,
            force: true,
            useCache: false,
        })
    }
    sh.cd('..')
}
fs.unlinkSync(path.join(target, 'package.json'), '{}')
