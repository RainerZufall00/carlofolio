#!/bin/sh
# Xcode Cloud: runs right after cloning. The iOS project needs things that are
# not in Git: the web build (App/public), the Capacitor config and the Pods.
# `npm run sync` builds the web app and runs `cap sync`, which also runs
# `pod install`.
set -e

export LANG=en_US.UTF-8  # CocoaPods needs UTF-8
export HOMEBREW_NO_AUTO_UPDATE=1
export HOMEBREW_NO_INSTALL_CLEANUP=1
brew install node@22 cocoapods
export PATH="$(brew --prefix node@22)/bin:$PATH"

cd "$CI_PRIMARY_REPOSITORY_PATH/mobile"
npm ci
npm run sync -- ios
