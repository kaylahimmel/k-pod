// Jest resolver: decides which file each `import` loads in tests.
//
// Since SDK 58, Reanimated 4.7 and Worklets 0.13 load their native modules from
// `.native.ts` files, which crash in Jest (e.g. "`setCSSEventHandler` is not
// available in JSReanimated"). Reanimated's resolver (which wraps Worklets')
// skips those files and loads the plain JavaScript versions instead.
//
// jest-expo already sets React Native's resolver, and Jest only takes one, so
// this chains them: Reanimated's runs first, and wherever it would use Jest's
// default resolver, React Native's runs in its place.
// Plain JS because Jest loads this file before any TypeScript transform.
const reactNativeResolver = require('@react-native/jest-preset/jest/resolver');
const reanimatedResolver = require('react-native-reanimated/jest/resolver');

module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    defaultResolver: (nextRequest, nextOptions) =>
      reactNativeResolver(nextRequest, {
        ...nextOptions,
        defaultResolver: options.defaultResolver,
      }),
  });
