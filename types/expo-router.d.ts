/*
 * expo-router typed routes augmentation.
 *
 * This repo uses expo-router's generated route unions, but those are written under `.expo/types/`.
 * Since `.expo` is not always committed/consistent across environments, we augment here to ensure
 * new routes (like `/dialer`) are accepted by TypeScript.
 */

import type * as Router from 'expo-router';

declare module 'expo-router' {
  export namespace ExpoRouter {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    export interface __routes<T extends string | object = string> {
      hrefInputParams:
        | Router.ExpoRouter.__routes['hrefInputParams']
        | { pathname: `/dialer`; params?: Router.UnknownInputParams };
      hrefOutputParams:
        | Router.ExpoRouter.__routes['hrefOutputParams']
        | { pathname: `/dialer`; params?: Router.UnknownOutputParams };
      href:
        | Router.ExpoRouter.__routes['href']
        | `/dialer${`?${string}` | `#${string}` | ''}`;
    }
  }
}
